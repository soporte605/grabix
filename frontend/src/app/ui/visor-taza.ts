import { AfterViewInit, Component, effect, ElementRef, inject, input, NgZone, OnDestroy, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Taza } from '../core/tazas';

export type VistaTaza = 'frente' | 'detras' | 'asa';

/** Vista 3D de una taza con el diseño ya puesto. El asa queda hacia +x. */
@Component({
  selector: 'app-visor-taza',
  host: { class: 'relative block' },
  template: `
    <div #lienzo class="absolute inset-0 touch-none" role="img" aria-label="Vista 3D de la taza con tu diseño. Arrastra para girarla."></div>
    @if (sinWebgl()) { <div class="absolute inset-0 grid place-items-center p-6 text-center text-sm text-tenue">Tu navegador no puede mostrar la vista 3D. La revisión de medidas y la plantilla funcionan igual.</div> }
  `,
})
export class VisorTaza implements AfterViewInit, OnDestroy {
  taza = input.required<Taza>();
  /** Plantilla ya dibujada (fondo transparente). */
  plantilla = input<HTMLCanvasElement | null>(null);
  /** Cambia cada vez que se vuelve a dibujar la plantilla. */
  version = input(0);
  /** Taza mágica: con calor se ve el diseño; en frío se ve negra. */
  caliente = input(true);

  private zona = inject(NgZone);
  private lienzo = viewChild.required<ElementRef<HTMLDivElement>>('lienzo');
  sinWebgl = signal(false);

  private renderer?: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(30, 1, 1, 3000);
  private controles?: OrbitControls;
  private grupo = new THREE.Group();
  private textura?: THREE.CanvasTexture;
  private banda?: THREE.Mesh;
  private cuerpo?: THREE.Mesh;
  private cuadro = 0;
  private obs?: ResizeObserver;
  private io?: IntersectionObserver;
  private visible = true;
  private ultimaTaza?: Taza;
  /** Ángulo (rad) de cada cara, medido como lo usa three.js: x = r·sen θ, z = r·cos θ. */
  private angulos = { frente: 0, detras: Math.PI, asa: Math.PI / 2 };

  constructor() {
    effect(() => {
      const t = this.taza();
      if (this.renderer && t !== this.ultimaTaza) this.construir(t);
    });
    effect(() => {
      this.version();
      const c = this.plantilla();
      if (this.renderer) this.ponerTextura(c);
    });
    effect(() => {
      const h = this.caliente();
      if (this.renderer) this.aplicarCalor(h);
    });
  }

  ngAfterViewInit() {
    const el = this.lienzo().nativeElement;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      this.sinWebgl.set(true);
      return;
    }
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.7));
    const sol = new THREE.DirectionalLight(0xffffff, 1.7);
    sol.position.set(120, 260, 320);
    this.escena.add(sol);
    const rel = new THREE.DirectionalLight(0xffffff, 0.55);
    rel.position.set(-200, 40, -240);
    this.escena.add(rel);
    this.escena.add(this.grupo);

    this.controles = new OrbitControls(this.camara, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.enablePan = false;
    this.controles.minPolarAngle = 0.35;
    this.controles.maxPolarAngle = 1.75;

    this.obs = new ResizeObserver(() => this.ajustar());
    this.obs.observe(el);
    this.io = new IntersectionObserver(([x]) => (this.visible = x.isIntersecting));
    this.io.observe(el);
    this.ajustar();
    this.construir(this.taza());
    this.ponerTextura(this.plantilla());
    this.zona.runOutsideAngular(() => this.animar());
  }

  /** Gira la cámara hacia el frente, el reverso o el asa. */
  mirar(v: VistaTaza) {
    if (!this.controles) return;
    const t = this.taza(), d = Math.max(t.alto * 3.1, 300);
    const a = this.angulos[v];
    this.camara.position.set(Math.sin(a) * d, t.alto * 0.62, Math.cos(a) * d);
    this.controles.target.set(0, t.alto * 0.48, 0);
    this.controles.update();
  }

  /** Foto de la vista actual. */
  foto(): string | null {
    if (!this.renderer) return null;
    this.renderer.render(this.escena, this.camara);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private ajustar() {
    const el = this.lienzo().nativeElement;
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    this.renderer?.setSize(w, h, false);
    if (this.renderer) { this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%'; }
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
  }

  private limpiar() {
    this.grupo.traverse((o) => {
      const x = o as THREE.Mesh;
      x.geometry?.dispose();
      const m = x.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((y) => y.dispose()); else m?.dispose?.();
    });
    this.grupo.clear();
    this.textura = undefined;
  }

  private construir(t: Taza) {
    this.ultimaTaza = t;
    this.limpiar();
    const rt = t.diamArriba / 2, rb = t.diamAbajo / 2, h = t.alto;
    const radio = (y: number) => rb + ((rt - rb) * y) / h;

    // Cuerpo hueco de cerámica: pared exterior, borde y pared interior.
    const perfil: THREE.Vector2[] = [
      new THREE.Vector2(0, 0), new THREE.Vector2(rb - 2.5, 0), new THREE.Vector2(rb, 2.5),
      new THREE.Vector2(rt, h - 1.5), new THREE.Vector2(rt - 0.4, h), new THREE.Vector2(rt - 3.2, h), new THREE.Vector2(rt - 3.6, h - 1.5),
      new THREE.Vector2(rb - 3.6, 6), new THREE.Vector2(0, 6),
    ];
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
    this.cuerpo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 96), mat);
    this.grupo.add(this.cuerpo);

    // Asa: tubo en forma de C hacia +x.
    const y1 = h * 0.82, y2 = h * 0.2;
    const curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(radio(y1) - 3, y1, 0),
      new THREE.Vector3(radio(y1) + 16, y1 + 4, 0),
      new THREE.Vector3(radio(h * 0.5) + 36, h * 0.6, 0),
      new THREE.Vector3(radio(h * 0.5) + 36, h * 0.38, 0),
      new THREE.Vector3(radio(y2) + 16, y2 - 2, 0),
      new THREE.Vector3(radio(y2) - 3, y2, 0),
    ]);
    const asa = new THREE.Mesh(new THREE.TubeGeometry(curva, 48, Math.max(5, h * 0.058), 14), mat);
    asa.scale.set(1, 1, 0.8);
    this.grupo.add(asa);

    // Banda con el diseño: cubre solo el arco que abarca la plantilla; el resto es el asa.
    const mitad = (h - t.altoImp) / 2;
    const yA = mitad, yB = mitad + t.altoImp; // de abajo hacia arriba
    const rMedio = radio((yA + yB) / 2);
    const arco = Math.min(Math.PI * 2 - 0.2, (t.ancho / (Math.PI * 2 * rMedio)) * Math.PI * 2);
    const inicio = (Math.PI * 3) / 2 - arco / 2;
    const geo = new THREE.CylinderGeometry(radio(yB) + 0.12, radio(yA) + 0.12, t.altoImp, 128, 1, true, inicio, arco);
    geo.translate(0, (yA + yB) / 2, 0);
    this.banda = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.FrontSide }));
    this.grupo.add(this.banda);

    // Ángulos de las caras: el diseño de "una cara" va a 3/4 de la plantilla.
    const centroCara = inicio + arco * 0.75;
    this.angulos = { frente: centroCara, detras: inicio + arco * 0.25, asa: Math.PI / 2 };
    // En esta vista el asa queda a la derecha, como se enseña una taza.
    this.aplicarCalor(this.caliente());
    this.ponerTextura(this.plantilla());
    this.mirar('frente');
  }

  private ponerTextura(c: HTMLCanvasElement | null) {
    if (!this.banda || !this.renderer) return;
    const m = this.banda.material as THREE.MeshPhysicalMaterial;
    if (!c || !c.width) { m.map = null; m.visible = false; m.needsUpdate = true; return; }
    m.visible = true;
    if (!this.textura || this.textura.image !== c) {
      this.textura?.dispose();
      this.textura = new THREE.CanvasTexture(c);
      this.textura.colorSpace = THREE.SRGBColorSpace;
      this.textura.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      m.map = this.textura;
    }
    this.textura.needsUpdate = true;
    m.needsUpdate = true;
  }

  private aplicarCalor(caliente: boolean) {
    if (!this.cuerpo || !this.banda) return;
    const magica = this.ultimaTaza?.tipo === 'magica';
    const mc = this.cuerpo.material as THREE.MeshPhysicalMaterial;
    mc.color.set(magica && !caliente ? 0x16181d : 0xffffff);
    this.banda.visible = !(magica && !caliente);
  }

  private animar = () => {
    this.cuadro = requestAnimationFrame(this.animar);
    if (!this.renderer || !this.visible) return;
    this.controles?.update();
    this.renderer.render(this.escena, this.camara);
  };

  ngOnDestroy() {
    cancelAnimationFrame(this.cuadro);
    this.obs?.disconnect();
    this.io?.disconnect();
    this.controles?.dispose();
    this.limpiar();
    this.renderer?.dispose();
  }
}
