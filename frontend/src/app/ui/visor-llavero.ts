import { AfterViewInit, Component, effect, ElementRef, inject, input, NgZone, OnDestroy, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Forma, Llavero, MATERIALES_LLAVERO } from '../core/llaveros';

/** Vista 3D de un llavero con su argolla metálica. */
@Component({
  selector: 'app-visor-llavero',
  host: { class: 'relative block' },
  template: `
    <div #lienzo class="absolute inset-0 touch-none" role="img" aria-label="Vista 3D del llavero. Arrastra para girarlo."></div>
    @if (sinWebgl()) { <div class="absolute inset-0 grid place-items-center p-6 text-center text-sm text-tenue">Tu navegador no puede mostrar la vista 3D, pero el archivo de corte se genera igual.</div> }
  `,
})
export class VisorLlavero implements AfterViewInit, OnDestroy {
  llavero = input<Llavero | null>(null);
  material = input('mdf');
  grosor = input(3);
  estilo = input<'capas' | 'embutido' | 'grabado'>('capas');
  grosorLetras = input(3);
  colorLetras = input('#f4f1ea');

  private zona = inject(NgZone);
  private lienzo = viewChild.required<ElementRef<HTMLDivElement>>('lienzo');
  sinWebgl = signal(false);

  private renderer?: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(32, 1, 1, 5000);
  private controles?: OrbitControls;
  private grupo = new THREE.Group();
  private cuadro = 0;
  private obs?: ResizeObserver;
  private io?: IntersectionObserver;
  private visible = true;
  private tamano = 0;

  constructor() {
    effect(() => {
      const l = this.llavero();
      const datos = [this.material(), this.grosor(), this.estilo(), this.grosorLetras(), this.colorLetras()] as const;
      if (this.renderer) this.construir(l, ...datos);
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
    el.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.escena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.5));
    const sol = new THREE.DirectionalLight(0xffffff, 1.6);
    sol.position.set(0.8, 1.4, 2.2);
    this.escena.add(sol);
    const rel = new THREE.DirectionalLight(0xffffff, 0.5);
    rel.position.set(-1.5, -0.6, -1);
    this.escena.add(rel);
    this.escena.add(this.grupo);

    this.controles = new OrbitControls(this.camara, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.enablePan = false;
    this.controles.autoRotate = true;
    this.controles.autoRotateSpeed = 1.6;
    this.controles.addEventListener('start', () => (this.controles!.autoRotate = false));

    this.obs = new ResizeObserver(() => this.ajustar());
    this.obs.observe(el);
    this.io = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
    this.io.observe(el);
    this.ajustar();
    this.construir(this.llavero(), this.material(), this.grosor(), this.estilo(), this.grosorLetras(), this.colorLetras());
    this.zona.runOutsideAngular(() => this.animar());
  }

  centrar() {
    if (!this.controles) return;
    const d = this.tamano * 2.5 + 25;
    this.camara.position.set(d * 0.35, d * 0.28, d * 0.9);
    this.controles.target.set(0, 0, 0);
    this.controles.autoRotate = true;
  }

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
      const m = x.material as THREE.Material | undefined;
      m?.dispose?.();
    });
    this.grupo.clear();
  }

  private extruir(fs: Forma[], depth: number, z: number, cx: number, cy: number) {
    const shapes = fs.map((f) => {
      const s = new THREE.Shape(f.contorno.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)));
      for (const h of f.agujeros) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x - cx, y - cy))));
      return s;
    });
    const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: depth > 0.5, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, z);
    g.computeVertexNormals();
    return g;
  }

  private construir(l: Llavero | null, material: string, t: number, estilo: string, tl: number, color: string) {
    this.limpiar();
    if (!l) return;
    const def = MATERIALES_LLAVERO.find((m) => m.id === material) ?? MATERIALES_LLAVERO[0];
    const cx = l.ancho / 2, cy = l.alto / 2;
    const matBase = new THREE.MeshStandardMaterial({ color: def.color, roughness: def.transparente ? 0.15 : 0.85, transparent: !!def.transparente, opacity: def.transparente ? 0.6 : 1 });
    const base = new THREE.Mesh(this.extruir(l.base, t, 0, cx, cy), matBase);
    this.grupo.add(base);
    // Orilla quemada por el láser.
    this.grupo.add(new THREE.LineSegments(new THREE.EdgesGeometry(base.geometry, 30), new THREE.LineBasicMaterial({ color: def.transparente ? 0x2a6f99 : 0x4a3220, transparent: true, opacity: 0.5 })));

    if (estilo === 'capas' || estilo === 'embutido') {
      const metal = color === '#e0b54a';
      const m = new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.35 : 0.7, metalness: metal ? 0.3 : 0 });
      // Embutido: marco calado encima del fondo y las letras al ras dentro del marco.
      if (estilo === 'embutido') {
        const marco = new THREE.Mesh(this.extruir(l.marco, t, t, cx, cy), matBase.clone());
        this.grupo.add(marco, new THREE.LineSegments(new THREE.EdgesGeometry(marco.geometry, 30), new THREE.LineBasicMaterial({ color: 0x4a3220, transparent: true, opacity: 0.5 })));
      }
      this.grupo.add(new THREE.Mesh(this.extruir(l.letras, estilo === 'embutido' ? t : tl, t, cx, cy), m));
    } else {
      const m = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 });
      this.grupo.add(new THREE.Mesh(this.extruir(l.letras, 0.05, t + 0.01, cx, cy), m));
    }

    if (l.argolla) {
      // Argolla metálica que pasa por el agujero.
      const R = Math.max(9, l.argolla.r * 3.2), tubo = Math.min(0.9, l.argolla.r * 0.38);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(R, tubo, 12, 64), new THREE.MeshStandardMaterial({ color: 0xd9dce1, metalness: 0.35, roughness: 0.3 }));
      const hx = l.argolla.x - cx, hy = l.argolla.y - cy;
      // El tubo pasa por el centro del agujero; el aro queda de canto respecto al llavero.
      if (l.argolla.arriba) { aro.rotation.set(0, Math.PI / 2, 0); aro.position.set(hx, hy + R, t / 2); }
      else { aro.rotation.set(Math.PI / 2, 0, 0); aro.position.set(hx - R, hy, t / 2); }
      this.grupo.add(aro);
    }
    const nuevo = Math.max(l.ancho, l.alto);
    const cambio = !this.tamano || Math.abs(nuevo - this.tamano) / this.tamano > 0.3;
    this.tamano = nuevo;
    if (cambio || !this.controles?.autoRotate) this.centrar();
  }

  private animar = () => {
    this.cuadro = requestAnimationFrame(this.animar);
    if (!this.visible || !this.renderer) return;
    this.controles?.update();
    this.renderer.render(this.escena, this.camara);
  };

  ngOnDestroy() {
    cancelAnimationFrame(this.cuadro);
    this.obs?.disconnect();
    this.io?.disconnect();
    this.limpiar();
    this.controles?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
