import { AfterViewInit, Component, effect, ElementRef, input, NgZone, OnDestroy, inject, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MATERIALES, ResultadoCaja } from '../core/cajas';

interface Malla { obj: THREE.Object3D; dir: THREE.Vector3; base: number }

/** Vista 3D de la caja armada: se gira con el dedo o el mouse y se puede separar en piezas. */
@Component({
  selector: 'app-visor-caja',
  host: { class: 'relative block' },
  template: `
    <div #lienzo class="absolute inset-0 touch-none" role="img" [attr.aria-label]="'Vista 3D de la caja. Arrastra para girarla.'"></div>
    @if (!listo()) { <div class="absolute inset-0 grid place-items-center text-sm text-tenue">Preparando la vista 3D…</div> }
    @if (sinWebgl()) { <div class="absolute inset-0 grid place-items-center p-6 text-center text-sm text-tenue">Tu navegador no puede mostrar la vista 3D, pero el archivo de corte se genera igual.</div> }
  `,
})
export class VisorCaja implements AfterViewInit, OnDestroy {
  resultado = input.required<ResultadoCaja>();
  material = input('mdf');
  grosor = input(3);
  /** 0 = armada, 1 = separada. */
  separar = input(0);

  private zona = inject(NgZone);
  private lienzo = viewChild.required<ElementRef<HTMLDivElement>>('lienzo');
  listo = signal(false);
  sinWebgl = signal(false);

  private renderer?: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(35, 1, 1, 20000);
  private controles?: OrbitControls;
  private grupo = new THREE.Group();
  private mallas: Malla[] = [];
  private s = 0;
  private cuadro = 0;
  private obs?: ResizeObserver;
  private visible = true;
  private io?: IntersectionObserver;
  private tamano = 100;

  constructor() {
    effect(() => {
      const r = this.resultado(), m = this.material(), t = this.grosor();
      if (this.renderer) this.construir(r, m, t);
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

    this.escena.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 1.5);
    sol.position.set(1, 2.2, 1.6);
    this.escena.add(sol);
    const relleno = new THREE.DirectionalLight(0xffffff, 0.5);
    relleno.position.set(-1.5, 0.6, -1);
    this.escena.add(relleno);
    // La caja se dibuja con Z hacia arriba; three usa Y hacia arriba.
    this.grupo.rotation.x = -Math.PI / 2;
    this.escena.add(this.grupo);

    this.controles = new OrbitControls(this.camara, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.enablePan = false;
    this.controles.autoRotate = true;
    this.controles.autoRotateSpeed = 1.2;
    this.controles.addEventListener('start', () => (this.controles!.autoRotate = false));

    this.obs = new ResizeObserver(() => this.ajustar());
    this.obs.observe(el);
    this.io = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
    this.io.observe(el);
    this.ajustar();
    this.construir(this.resultado(), this.material(), this.grosor());
    this.listo.set(true);
    this.zona.runOutsideAngular(() => this.animar());
  }

  /** Vuelve a la vista inicial. */
  centrar() {
    if (!this.controles) return;
    const d = this.tamano * 2.3;
    this.camara.position.set(d * 0.75, d * 0.62, d * 0.95);
    this.controles.target.set(0, 0, 0);
    this.controles.autoRotate = true;
  }

  /** Imagen PNG de la vista actual (para adjuntarla a una cotización). */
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
    for (const m of this.mallas) {
      m.obj.traverse((o) => {
        const x = o as THREE.Mesh;
        x.geometry?.dispose();
        const mat = x.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((y) => y.dispose()); else mat?.dispose();
      });
      this.grupo.remove(m.obj);
    }
    this.mallas = [];
  }

  private construir(r: ResultadoCaja, material: string, t: number) {
    this.limpiar();
    if (!r.piezas.length) return;
    const def = MATERIALES.find((m) => m.id === material) ?? MATERIALES[0];
    const oscuro = document.documentElement.dataset['tema'] === 'oscuro' || (!document.documentElement.dataset['tema'] && matchMedia('(prefers-color-scheme: dark)').matches);
    const colorLinea = def.transparente ? 0x2a6f99 : oscuro ? 0x2a1d10 : 0x5b4126;

    // Centro de la caja principal.
    const { x: X, y: Y, z: Z } = r.exterior;
    const centro = new THREE.Vector3(X / 2, Y / 2, Z / 2);

    for (const p of r.piezas) {
      const forma = new THREE.Shape(p.contorno.map(([x, y]) => new THREE.Vector2(x, y)));
      for (const a of p.agujeros) {
        const h = new THREE.Path();
        h.absarc(a.x, a.y, a.r, 0, Math.PI * 2, true);
        forma.holes.push(h);
      }
      const geo = new THREE.ExtrudeGeometry(forma, { depth: t, bevelEnabled: false, curveSegments: 24 });
      const { o, u, v, n } = p.pos;
      const m4 = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(...v), new THREE.Vector3(...n));
      m4.setPosition(o[0] - centro.x, o[1] - centro.y, o[2] - centro.z);
      geo.applyMatrix4(m4);
      geo.computeVertexNormals();
      const tono = new THREE.Color(def.color);
      if (p.pos.grupo === 'tapa' || p.pos.grupo === 'cajon') tono.offsetHSL(0, 0, -0.04);
      if (p.pos.grupo === 'division') tono.offsetHSL(0, 0, 0.05);
      const mat = new THREE.MeshStandardMaterial({
        color: tono, roughness: def.transparente ? 0.15 : 0.85, metalness: 0, side: THREE.DoubleSide,
        transparent: !!def.transparente, opacity: def.transparente ? 0.55 : 1, depthWrite: !def.transparente,
      });
      const malla = new THREE.Mesh(geo, mat);
      const lineas = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: colorLinea, transparent: true, opacity: 0.55 }));
      const obj = new THREE.Group();
      obj.add(malla, lineas);
      this.grupo.add(obj);

      // Hacia dónde se mueve cada pieza al separar la caja.
      const dir = new THREE.Vector3();
      const sep = Math.max(X, Y, Z) * 0.22;
      if (p.pos.grupo === 'tapa') dir.set(0, 0, Z * 0.55 + sep);
      else if (p.pos.grupo === 'cajon') dir.set(0, -Y * 0.5, 0);
      else if (p.pos.grupo === 'division') dir.set(0, 0, Z * 0.9);
      else dir.set(-n[0], -n[1], -n[2]).multiplyScalar(sep);
      // La tapa se ve un poco levantada y el cajón un poco afuera para que se entiendan.
      const base = p.pos.grupo === 'tapa' ? 0.3 : p.pos.grupo === 'cajon' ? 0.6 : 0;
      this.mallas.push({ obj, dir, base });
    }
    const nuevo = Math.max(X, Y, Z * 1.6);
    const cambio = Math.abs(nuevo - this.tamano) / this.tamano > 0.35;
    this.tamano = nuevo;
    if (cambio || !this.controles?.autoRotate || this.camara.position.lengthSq() === 0) this.centrar();
    this.aplicar();
  }

  private aplicar() {
    for (const m of this.mallas) m.obj.position.copy(m.dir).multiplyScalar(m.base + (1 - m.base) * this.s);
  }

  private animar = () => {
    this.cuadro = requestAnimationFrame(this.animar);
    if (!this.visible || !this.renderer) return;
    const meta = this.separar();
    if (Math.abs(this.s - meta) > 0.002) { this.s += (meta - this.s) * 0.12; this.aplicar(); }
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
