import { Component, computed, effect, ElementRef, inject, input, OnDestroy, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AvisoService } from '../core/aviso.service';
import {
  ajustarASegura, anchoCara, centrar, centros, Colocacion, Disposicion, DISPOSICIONES, disenoEjemplo, dibujarPlantilla, Entrada, METODOS, Metodo,
  pngConPpp, revisar, rectosTinta, Taza, TAZAS, Tinta, TINTA_COMPLETA, zonasPapel, zonasSeguras,
} from '../core/tazas';
import { Icono } from './icono';
import { VisorTaza, VistaTaza } from './visor-taza';

const CLAVE = 'grabix.tazas';
const MAX_ARCHIVO = 20 * 1024 * 1024;
const PPP = 300;

interface Ajustes { taza: string; metodo: Metodo; disposicion: Disposicion; personal: { ancho: number; altoImp: number; diam: number; alto: number } }
const AJUSTES: Ajustes = { taza: '11', metodo: 'plancha', disposicion: 'una', personal: { ancho: 210, altoImp: 90, diam: 82, alto: 95 } };

function leer(): Ajustes {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    return x && typeof x === 'object' ? { ...AJUSTES, ...x, personal: { ...AJUSTES.personal, ...(x.personal ?? {}) } } : AJUSTES;
  } catch { return AJUSTES; }
}

interface Imagen { el: HTMLImageElement; nombre: string; vectorial: boolean; pixeles: number; alto: number; url: string }

const f1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');

/**
 * Simulador de tazas sublimadas: se sube el diseño, se elige la taza y el método (plancha u horno),
 * se ve puesto en 3D y se revisa que no quede pegado a las orillas ni al asa.
 * Se usa en la landing (descargas limitadas) y dentro de Grabix (sin límite).
 */
@Component({
  selector: 'app-generador-tazas',
  imports: [FormsModule, Icono, VisorTaza],
  template: `
    <div class="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start lg:gap-5">
      <!-- Columna de pasos -->
      <div class="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        <section class="tarjeta flex flex-col gap-3 p-4 sm:p-5 max-lg:order-1" aria-label="Tu diseño">
          <h3>1. Sube tu diseño</h3>
          <label class="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-4 text-center transition-colors"
            [class]="arrastrando() ? 'border-marca bg-marca-suave' : 'border-linea bg-superficie-2 hover:border-marca'"
            [class.py-7]="!img()" [class.py-3]="img()"
            (dragover)="$event.preventDefault(); arrastrando.set(true)" (dragleave)="arrastrando.set(false)" (drop)="soltar($event)">
            <input type="file" class="sr-only" accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml" (change)="elegir($event)">
            <span class="flex size-11 items-center justify-center rounded-xl bg-marca-suave text-[1.3rem] text-marca"><app-icono nombre="descargar" class="rotate-180" /></span>
            <span class="font-semibold">{{ img() ? 'Cambiar de diseño' : 'Sube tu diseño PNG, JPG o SVG' }}</span>
            <span class="text-xs text-tenue">Arrastra el archivo aquí o toca para elegirlo. Se queda en tu equipo.</span>
          </label>
          @if (!img()) {
            <button type="button" class="btn" (click)="ejemplo()"><app-icono nombre="chispa" />Probar con un diseño de ejemplo</button>
          } @else {
            <div class="flex items-center gap-3 rounded-xl bg-superficie-2 p-2.5">
              <img [src]="img()!.url" alt="" class="size-14 flex-none rounded-lg border border-linea bg-superficie object-contain">
              <div class="min-w-0 text-sm">
                <p class="truncate font-semibold">{{ img()!.nombre }}</p>
                <p class="text-xs text-tenue">{{ img()!.vectorial ? 'Imagen vectorial (nítida a cualquier tamaño)' : img()!.pixeles + ' × ' + img()!.alto + ' px' }}</p>
              </div>
            </div>
          }
          @if (error()) { <p class="flex items-start gap-2 rounded-xl bg-bad-suave px-3.5 py-2.5 text-sm text-bad"><app-icono class="mt-0.5" nombre="alerta" />{{ error() }}</p> }
        </section>

        <section class="tarjeta flex flex-col gap-3 p-4 sm:p-5 max-lg:order-4" aria-label="La taza">
          <h3>2. Elige tu taza</h3>
          <div class="grid gap-2">
            @for (t of tazas; track t.id) {
              <button type="button" class="flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors"
                [class]="aj().taza === t.id ? 'border-marca bg-marca-suave' : 'border-linea bg-superficie hover:border-marca'"
                (click)="cambiar('taza', t.id)" [attr.aria-pressed]="aj().taza === t.id">
                <svg viewBox="0 0 40 40" class="size-9 flex-none" [class]="aj().taza === t.id ? 'text-marca' : 'text-tenue'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
                  @if (t.tipo === 'conica') { <path d="M8 9h20l-3 24H11z"/><path d="M28 14c6 0 6 11 0 11"/> }
                  @else { <path d="M8 9h20v21a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"/><path d="M28 14c6 0 6 11 0 11"/> }
                  @if (t.tipo === 'magica') { <path d="M18 16l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/> }
                </svg>
                <span class="min-w-0">
                  <span class="block font-semibold">{{ t.nombre }}</span>
                  <span class="block text-xs text-tenue">Plantilla de {{ t.ancho / 10 }} × {{ t.altoImp / 10 }} cm</span>
                </span>
              </button>
            }
          </div>
          @if (aj().taza === 'otra') {
            <div class="campos c3">
              <div class="campo"><label for="t-w">Largo de la plantilla (mm)</label><input id="t-w" type="number" inputmode="decimal" min="60" max="400" [ngModel]="aj().personal.ancho" (ngModelChange)="personal('ancho', $event)"></div>
              <div class="campo"><label for="t-h">Alto de la plantilla (mm)</label><input id="t-h" type="number" inputmode="decimal" min="30" max="200" [ngModel]="aj().personal.altoImp" (ngModelChange)="personal('altoImp', $event)"></div>
              <div class="campo"><label for="t-d">Diámetro de la taza (mm)</label><input id="t-d" type="number" inputmode="decimal" min="40" max="130" [ngModel]="aj().personal.diam" (ngModelChange)="personal('diam', $event)"></div>
            </div>
          }
          <p class="text-xs text-tenue">{{ taza().nota }} Las medidas cambian un poco entre fabricantes; si tu plantilla es distinta, usa “Otra medida”.</p>
        </section>

        <section class="tarjeta flex flex-col gap-3 p-4 sm:p-5 max-lg:order-5" aria-label="Cómo la sublimas">
          <h3>3. ¿Cómo la vas a sublimar?</h3>
          <div class="grid grid-cols-2 gap-2">
            @for (m of metodos; track m.id) {
              <button type="button" class="rounded-xl border px-3 py-2.5 text-left transition-colors"
                [class]="aj().metodo === m.id ? 'border-marca bg-marca-suave' : 'border-linea bg-superficie hover:border-marca'"
                (click)="cambiar('metodo', m.id)" [attr.aria-pressed]="aj().metodo === m.id">
                <span class="block font-semibold">{{ m.corto }}</span>
                <span class="block text-xs text-tenue">{{ m.id === 'plancha' ? 'Prensa para tazas' : 'Horno con película' }}</span>
              </button>
            }
          </div>
          <p class="text-sm">{{ metodo().descripcion }}</p>
          <ul class="grid gap-1.5 text-[.9rem] text-tenue">
            @for (c of metodo().consejos; track c) { <li class="flex items-start gap-2"><app-icono class="mt-0.5 flex-none text-acento-2" nombre="ok" />{{ c }}</li> }
          </ul>
          <p class="rounded-xl bg-superficie-2 px-3 py-2 text-xs text-tenue">Para este método dejamos {{ metodo().margenVertical }} mm arriba y abajo y {{ metodo().margenLado }} mm a los lados como margen de seguridad.</p>
        </section>

        <section class="tarjeta flex flex-col gap-4 p-4 sm:p-5 max-lg:order-6" aria-label="Tamaño y posición">
          <h3>4. Acomoda tu diseño</h3>
          <div>
            <div class="chips" role="group" aria-label="Cómo va el diseño">
              @for (d of disposiciones; track d.id) { <button class="chip" [class.on]="aj().disposicion === d.id" (click)="cambiar('disposicion', d.id)">{{ d.nombre }}</button> }
            </div>
            <p class="mt-1.5 text-xs text-tenue">{{ disposicionInfo().ayuda }}</p>
          </div>
          <div class="grid gap-3.5" [class.opacity-50]="!img()">
            <div class="campo">
              <label for="t-ancho">Ancho del diseño: {{ f1(col().ancho) }} mm ({{ f1(col().ancho / 10) }} cm)</label>
              <input id="t-ancho" type="range" [min]="10" [max]="maxAncho()" step="0.5" [ngModel]="col().ancho" (ngModelChange)="ponerAncho($event)" [disabled]="!img()">
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="campo"><label for="t-dx">Mover a los lados: {{ f1(col().dx) }} mm</label><input id="t-dx" type="range" [min]="-taza().ancho / 2" [max]="taza().ancho / 2" step="0.5" [ngModel]="col().dx" (ngModelChange)="mover('dx', $event)" [disabled]="!img()"></div>
              <div class="campo"><label for="t-dy">Subir o bajar: {{ f1(col().dy) }} mm</label><input id="t-dy" type="range" [min]="-taza().altoImp" [max]="taza().altoImp" step="0.5" [ngModel]="col().dy" (ngModelChange)="mover('dy', $event)" [disabled]="!img()"></div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="btn" [class.pri]="rev().estado !== 'ok'" (click)="ajustar()" [disabled]="!img()"><app-icono nombre="ok" />Ajustar a la zona segura</button>
              <button class="btn" (click)="centrarDiseno()" [disabled]="!img()">Centrar</button>
              @if (aj().disposicion === 'envolvente') { <button class="btn" (click)="llenar()" [disabled]="!img()">Llenar la plantilla</button> }
            </div>
          </div>
        </section>
      </div>

      <!-- Columna de resultados -->
      <div class="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        <section class="tarjeta overflow-hidden max-lg:order-2" aria-label="Vista 3D">
          <div class="relative">
            <app-visor-taza #visor class="block h-[320px] bg-[radial-gradient(ellipse_at_50%_35%,var(--superficie)_0%,var(--superficie-2)_100%)] sm:h-[400px] lg:h-[440px]"
              [taza]="taza()" [plantilla]="img() ? plantilla : null" [version]="version()" [caliente]="caliente()" />
            @if (!img()) {
              <div class="pointer-events-none absolute inset-x-0 bottom-3 grid place-items-center px-4"><p class="rounded-full bg-superficie/90 px-3.5 py-1.5 text-center text-sm text-tenue shadow-caja">Sube tu diseño y lo verás puesto en la taza</p></div>
            }
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-linea p-3">
            <div class="chips" role="group" aria-label="Girar la taza">
              <button class="chip" (click)="visor.mirar('frente')">Frente</button>
              <button class="chip" (click)="visor.mirar('detras')">Por detrás</button>
              <button class="chip" (click)="visor.mirar('asa')">Lado del asa</button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              @if (taza().tipo === 'magica') {
                <div class="chips" role="group" aria-label="Temperatura">
                  <button class="chip" [class.on]="!caliente()" (click)="caliente.set(false)">En frío</button>
                  <button class="chip" [class.on]="caliente()" (click)="caliente.set(true)">Con calor</button>
                </div>
              }
              <button class="btn sm" (click)="guardarVista(visor)" [disabled]="!img()"><app-icono nombre="camara" />Guardar imagen</button>
            </div>
          </div>
        </section>

        <section class="tarjeta flex flex-col gap-3 p-4 sm:p-5 max-lg:order-3" aria-label="Revisión del diseño" aria-live="polite">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3>Revisión de tu diseño</h3>
            @if (img()) {
              <span class="pill" [class]="rev().estado === 'ok' ? 'ok' : rev().estado === 'aviso' ? 'warn' : 'bad'">
                {{ rev().estado === 'ok' ? 'Listo para sublimar' : rev().estado === 'aviso' ? 'Conviene ajustar' : 'Hay que ajustar el tamaño' }}
              </span>
            }
          </div>
          @if (!img()) {
            <p class="text-sm text-tenue">Cuando subas tu diseño te decimos si cabe en la zona segura, si queda cerca del asa o de las orillas y si tiene resolución suficiente.</p>
            <p class="rounded-xl bg-superficie-2 px-3.5 py-2.5 text-sm">Archivo ideal para tu taza: <b>{{ px(taza().ancho) }} × {{ px(taza().altoImp) }} px</b> a {{ ppp }} ppp ({{ f1(taza().ancho / 10) }} × {{ f1(taza().altoImp / 10) }} cm).</p>
          } @else {
            @for (x of rev().hallazgos; track x.titulo) {
              <div class="flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-sm"
                [class]="x.nivel === 'error' ? 'bg-bad-suave text-bad' : x.nivel === 'aviso' ? 'bg-warn-suave text-warn' : x.nivel === 'ok' ? 'bg-ok-suave text-ok' : 'bg-superficie-2 text-tinta'">
                <app-icono class="mt-0.5 flex-none" [nombre]="x.nivel === 'ok' ? 'ok' : x.nivel === 'info' ? 'info' : 'alerta'" />
                <div><p class="font-semibold">{{ x.titulo }}</p><p class="mt-0.5 text-[.93rem] opacity-90">{{ x.detalle }}</p></div>
              </div>
            }
            @if (rev().estado !== 'ok') {
              <button class="btn pri min-h-11 self-start" (click)="ajustar()"><app-icono nombre="ok" />Ajustar a la zona segura ({{ f1(rev().anchoIdeal) }} mm)</button>
            }
            <p class="text-xs text-tenue">Tamaño real de la tinta: {{ f1(rev().tintaAncho) }} × {{ f1(rev().tintaAlto) }} mm. Los márgenes blancos o transparentes de la imagen no cuentan.</p>
          }
        </section>

        <section class="tarjeta flex flex-col gap-3 p-4 sm:p-5 max-lg:order-7" aria-label="Plantilla">
          <div>
            <h3>Plantilla de {{ f1(taza().ancho) }} × {{ f1(taza().altoImp) }} mm</h3>
            <p class="text-sm text-tenue">Así queda tu papel. Arrastra el diseño para moverlo.</p>
          </div>
          <div #caja class="overflow-hidden rounded-xl border border-linea bg-superficie-2">
            <canvas #plano class="block w-full touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-marca" tabindex="0"
              [class]="img() ? 'cursor-grab active:cursor-grabbing' : ''" aria-label="Plantilla de la taza. Arrastra para mover el diseño o usa las flechas."
              (pointerdown)="empezar($event)" (pointermove)="arrastrar($event)" (pointerup)="soltarPuntero($event)" (pointercancel)="soltarPuntero($event)" (keydown)="teclas($event)"></canvas>
          </div>
          <ul class="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-tenue">
            <li class="flex items-center gap-1.5"><span class="inline-block h-3 w-5 rounded-sm border border-dashed border-[#3f9a14] bg-[#67be28]/15"></span>Zona segura</li>
            <li class="flex items-center gap-1.5"><span class="inline-block h-3 w-5 rounded-sm border border-linea bg-white"></span>Papel de la plantilla</li>
            <li class="flex items-center gap-1.5"><span class="inline-block h-3 w-5 rounded-sm bg-[repeating-linear-gradient(45deg,#cbd2d9_0_2px,transparent_2px_5px)]"></span>Asa y zona sin papel</li>
          </ul>
        </section>

        <section class="tarjeta flex flex-col gap-3 p-4 sm:p-5 max-lg:order-8" aria-label="Descargar">
          <div class="flex flex-col gap-3 rounded-xl bg-superficie-2 p-3.5 sm:flex-row sm:items-center">
            <div class="flex-1">
              <h3>Plantilla lista para imprimir</h3>
              <p class="mt-1 text-sm text-tenue">PNG de {{ px(taza().ancho) }} × {{ px(taza().altoImp) }} px a {{ ppp }} ppp, con fondo transparente. Imprímela al 100%, sin “ajustar a la página”.</p>
              <label class="mt-2 flex items-start gap-2 text-sm">
                <input type="checkbox" class="mt-0.5" [ngModel]="espejo()" (ngModelChange)="espejo.set($event)">
                <span>Voltear como espejo <span class="block text-xs text-tenue">Actívalo solo si tu programa de impresión no invierte el diseño por ti.</span></span>
              </label>
            </div>
            <button class="btn pri min-h-11 px-5" (click)="descargar()" [disabled]="!img() || descargando()"><app-icono nombre="descargar" />Descargar plantilla</button>
          </div>
          @if (img() && rev().estado === 'error') { <p class="text-xs text-warn">Tu diseño todavía se sale de la plantilla. Se descarga tal cual lo ves, pero conviene ajustarlo antes.</p> }
          <ng-content select="[bajo-descarga]" />
        </section>
      </div>
    </div>
  `,
})
export class GeneradorTazas implements OnDestroy {
  private aviso = inject(AvisoService);
  private plano = viewChild.required<ElementRef<HTMLCanvasElement>>('plano');
  private caja = viewChild.required<ElementRef<HTMLDivElement>>('caja');

  /** Se llama antes de bajar la plantilla (en la landing cuenta la descarga gratis). */
  antesDeDescargar = input<(() => Promise<boolean>) | null>(null);
  descargado = output<void>();

  readonly tazas = TAZAS;
  readonly metodos = METODOS;
  readonly disposiciones = DISPOSICIONES;
  readonly ppp = PPP;
  f1 = f1;

  aj = signal<Ajustes>(leer());
  img = signal<Imagen | null>(null);
  tinta = signal<Tinta>(TINTA_COMPLETA);
  col = signal<Colocacion>({ ancho: 80, dx: 0, dy: 0 });
  error = signal('');
  arrastrando = signal(false);
  espejo = signal(false);
  caliente = signal(true);
  descargando = signal(false);
  version = signal(0);
  private anchoVista = signal(0);

  /** Plantilla dibujada que usa la vista 3D. */
  plantilla = document.createElement('canvas');

  taza = computed<Taza>(() => {
    const a = this.aj(), t = TAZAS.find((x) => x.id === a.taza) ?? TAZAS[0];
    if (t.id !== 'otra') return t;
    const p = a.personal, n = (v: number, mn: number, mx: number, d: number) => Math.min(mx, Math.max(mn, Number(v) || d));
    const ancho = n(p.ancho, 60, 400, 210), altoImp = n(p.altoImp, 30, 200, 90), diam = n(p.diam, 40, 130, 82);
    return { ...t, ancho, altoImp, diamArriba: diam, diamAbajo: diam, alto: Math.max(altoImp + 5, n(p.alto, 30, 220, altoImp + 5)) };
  });
  metodo = computed(() => METODOS.find((m) => m.id === this.aj().metodo) ?? METODOS[0]);
  disposicionInfo = computed(() => DISPOSICIONES.find((d) => d.id === this.aj().disposicion) ?? DISPOSICIONES[0]);
  maxAncho = computed(() => Math.round(this.taza().ancho * 1.15));

  entrada = computed<Entrada | null>(() => {
    const i = this.img();
    if (!i) return null;
    return {
      taza: this.taza(), metodo: this.metodo(), disposicion: this.aj().disposicion, col: this.col(),
      proporcion: i.alto / i.pixeles, tinta: this.tinta(), pixeles: i.vectorial ? null : i.pixeles,
    };
  });
  rev = computed(() => {
    const e = this.entrada();
    return e ? revisar(e) : { estado: 'ok' as const, hallazgos: [], ppp: null, anchoIdeal: 0, tintaAncho: 0, tintaAlto: 0 };
  });

  private obs?: ResizeObserver;
  private cuadro = 0;
  private puntero: { id: number; x: number; y: number } | null = null;

  constructor() {
    // Redibuja la plantilla (3D) y el plano cuando algo cambia.
    effect(() => {
      const e = this.entrada(), i = this.img();
      this.espejo(); // la vista no se espeja; solo el archivo
      untracked(() => {
        if (e && i) dibujarPlantilla(this.plantilla, i.el, e, { escala: 7 });
        else { this.plantilla.width = 1; this.plantilla.height = 1; }
        this.version.update((v) => v + 1);
      });
    });
    effect(() => {
      this.entrada(); this.anchoVista(); this.rev();
      cancelAnimationFrame(this.cuadro);
      this.cuadro = requestAnimationFrame(() => this.dibujarPlano());
    });
    effect(() => {
      const el = this.caja().nativeElement;
      this.obs?.disconnect();
      this.obs = new ResizeObserver(() => this.anchoVista.set(Math.round(el.clientWidth)));
      this.obs.observe(el);
    });
    // Al cambiar de taza o de disposición se vuelve a poner el diseño en su lugar.
    effect(() => {
      this.taza(); this.aj().disposicion; this.aj().metodo;
      untracked(() => { if (this.img()) this.ponerInicial(); });
    });
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.cuadro);
    this.obs?.disconnect();
    const i = this.img();
    if (i) URL.revokeObjectURL(i.url);
  }

  px(mm: number) { return Math.round((mm / 25.4) * PPP); }

  cambiar<K extends keyof Ajustes>(k: K, v: Ajustes[K]) {
    this.aj.update((a) => ({ ...a, [k]: v }));
    this.guardar();
    if (k === 'taza') this.caliente.set(true);
  }
  personal(k: 'ancho' | 'altoImp' | 'diam' | 'alto', v: number) {
    this.aj.update((a) => ({ ...a, personal: { ...a.personal, [k]: v } }));
    this.guardar();
  }
  private guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(this.aj())); } catch { /* sin almacenamiento */ } }

  /* ---------- diseño ---------- */

  elegir(ev: Event) {
    const inp = ev.target as HTMLInputElement;
    const f = inp.files?.[0];
    inp.value = '';
    if (f) void this.cargar(f);
  }
  soltar(ev: DragEvent) {
    ev.preventDefault();
    this.arrastrando.set(false);
    const f = ev.dataTransfer?.files?.[0];
    if (f) void this.cargar(f);
  }
  ejemplo() { void this.cargar(new File([disenoEjemplo()], 'diseno-de-ejemplo.svg', { type: 'image/svg+xml' })); }

  private async cargar(f: File) {
    this.error.set('');
    const nombre = f.name || 'diseño';
    const svg = f.type === 'image/svg+xml' || /\.svg$/i.test(nombre);
    if (!svg && !/^image\/(png|jpe?g|webp)$/.test(f.type)) { this.error.set('Ese archivo no se puede usar. Sube un PNG, JPG o SVG.'); return; }
    if (f.size > MAX_ARCHIVO) { this.error.set('El archivo pesa más de 20 MB. Redúcelo y vuelve a intentarlo.'); return; }
    try {
      let blob: Blob = f;
      if (svg) blob = await this.normalizarSvg(f);
      const url = URL.createObjectURL(blob);
      const el = new Image();
      el.decoding = 'async';
      await new Promise<void>((ok, mal) => { el.onload = () => ok(); el.onerror = () => mal(new Error('img')); el.src = url; });
      const w = el.naturalWidth || 1000, h = el.naturalHeight || 1000;
      const anterior = this.img();
      if (anterior) URL.revokeObjectURL(anterior.url);
      this.tinta.set(this.medirTinta(el, w, h));
      this.img.set({ el, nombre, vectorial: svg, pixeles: w, alto: h, url });
      this.ponerInicial();
    } catch {
      this.error.set('No pudimos abrir ese archivo. Revisa que no esté dañado y vuelve a intentarlo.');
    }
  }

  /** Un SVG sin ancho y alto se ve a un tamaño al azar; aquí se le da el de su viewBox. */
  private async normalizarSvg(f: File): Promise<Blob> {
    const txt = await f.text();
    const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
    const r = doc.documentElement;
    if (!r || r.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('svg');
    const vb = (r.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
    const num = (s: string | null) => { const n = parseFloat(s ?? ''); return s && !/%$/.test(s) && n > 0 ? n : 0; };
    let w = num(r.getAttribute('width')), h = num(r.getAttribute('height'));
    if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      if (!w && !h) { w = vb[2]; h = vb[3]; } else if (!w) w = (h * vb[2]) / vb[3]; else if (!h) h = (w * vb[3]) / vb[2];
    }
    if (!w || !h) { w = 1000; h = 1000; }
    // Se escala a un ancho cómodo para que el navegador lo dibuje nítido.
    const k = 2400 / w;
    r.setAttribute('width', String(Math.round(w * k)));
    r.setAttribute('height', String(Math.round(h * k)));
    if (!r.getAttribute('viewBox')) r.setAttribute('viewBox', `0 0 ${w} ${h}`);
    return new Blob([new XMLSerializer().serializeToString(r)], { type: 'image/svg+xml' });
  }

  /** Zona con tinta: no cuentan los píxeles transparentes ni el blanco (la sublimación no imprime blanco). */
  private medirTinta(el: HTMLImageElement, w: number, h: number): Tinta {
    try {
      const k = Math.min(1, 700 / Math.max(w, h));
      const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(el, 0, 0, cw, ch);
      const d = g.getImageData(0, 0, cw, ch).data;
      let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const i = (y * cw + x) * 4;
          if (d[i + 3] < 14 || (d[i] > 246 && d[i + 1] > 246 && d[i + 2] > 246)) continue;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      if (x1 < 0) return TINTA_COMPLETA;
      return { x0: x0 / cw, y0: y0 / ch, x1: (x1 + 1) / cw, y1: (y1 + 1) / ch };
    } catch { return TINTA_COMPLETA; }
  }

  /** Primera colocación: lo más grande que cabe en la zona segura, centrado. */
  private ponerInicial() {
    const e = this.entradaCon({ ancho: 80, dx: 0, dy: 0 });
    if (e) this.col.set(ajustarASegura(e));
  }
  private entradaCon(col: Colocacion): Entrada | null {
    const i = this.img();
    if (!i) return null;
    return { taza: this.taza(), metodo: this.metodo(), disposicion: this.aj().disposicion, col, proporcion: i.alto / i.pixeles, tinta: this.tinta(), pixeles: i.vectorial ? null : i.pixeles };
  }

  ponerAncho(w: number) {
    const e = this.entrada();
    if (!e) return;
    // Se agranda o se achica desde el centro de la tinta.
    const antes = e.col.ancho;
    const tcx = (e.tinta.x0 + e.tinta.x1) / 2 - 0.5, tcy = (e.tinta.y0 + e.tinta.y1) / 2 - 0.5;
    const nuevo = Number(w) || antes;
    this.col.set({ ancho: nuevo, dx: e.col.dx - tcx * (nuevo - antes), dy: e.col.dy - tcy * e.proporcion * (nuevo - antes) });
  }
  mover(k: 'dx' | 'dy', v: number) { this.col.update((c) => ({ ...c, [k]: Number(v) || 0 })); }
  ajustar() { const e = this.entrada(); if (e) this.col.set(ajustarASegura(e)); }
  centrarDiseno() { const e = this.entrada(); if (e) this.col.set(centrar(e)); }
  llenar() {
    const e = this.entrada();
    if (!e) return;
    const tw = Math.max(0.05, e.tinta.x1 - e.tinta.x0), th = Math.max(0.05, e.tinta.y1 - e.tinta.y0);
    const w = Math.max(e.taza.ancho / tw, e.taza.altoImp / (th * e.proporcion)) + 0.5;
    const tcx = (e.tinta.x0 + e.tinta.x1) / 2 - 0.5, tcy = (e.tinta.y0 + e.tinta.y1) / 2 - 0.5;
    this.col.set({ ancho: Math.min(w, this.maxAncho() * 3), dx: e.taza.ancho / 2 - centros(e.taza, 'envolvente')[0] - tcx * w, dy: -tcy * w * e.proporcion });
  }

  /* ---------- plano (vista plana con zonas) ---------- */

  private geom() {
    const t = this.taza(), W = this.anchoVista() || 320;
    const padX = Math.max(14, t.ancho * 0.1), padY = 9;
    const s = W / (t.ancho + 2 * padX);
    return { s, padX, padY, W, H: Math.round((t.altoImp + 2 * padY) * s) };
  }

  private dibujarPlano() {
    const c = this.plano().nativeElement;
    const { s, padX, padY, W, H } = this.geom();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    c.style.height = `${H}px`;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const t = this.taza(), m = this.metodo(), disp = this.aj().disposicion;
    const X = (mm: number) => (padX + mm) * s, Y = (mm: number) => (padY + mm) * s;

    // Zonas del asa (sin papel).
    const raya = document.createElement('canvas');
    raya.width = raya.height = 10;
    const rg = raya.getContext('2d')!;
    rg.strokeStyle = '#cbd2d9'; rg.lineWidth = 2;
    rg.beginPath(); rg.moveTo(0, 10); rg.lineTo(10, 0); rg.moveTo(-5, 5); rg.lineTo(5, -5); rg.moveTo(5, 15); rg.lineTo(15, 5); rg.stroke();
    g.fillStyle = g.createPattern(raya, 'repeat')!;
    g.fillRect(0, Y(0), X(0), t.altoImp * s);
    g.fillRect(X(t.ancho), Y(0), W - X(t.ancho), t.altoImp * s);
    g.fillStyle = '#7b8794'; g.font = `600 ${Math.max(10, 11)}px system-ui, sans-serif`; g.textAlign = 'center';
    g.fillText('ASA', X(0) / 2, Y(t.altoImp / 2) + 4);
    g.fillText('ASA', X(t.ancho) + (W - X(t.ancho)) / 2, Y(t.altoImp / 2) + 4);

    // Papel.
    g.fillStyle = '#ffffff';
    g.fillRect(X(0), Y(0), t.ancho * s, t.altoImp * s);

    // Zonas seguras.
    g.fillStyle = 'rgba(103,190,40,.10)'; g.strokeStyle = '#3f9a14'; g.lineWidth = 1.2; g.setLineDash([5, 4]);
    for (const z of zonasSeguras(t, m, disp)) {
      g.fillRect(X(z.x0), Y(z.y0), (z.x1 - z.x0) * s, (z.y1 - z.y0) * s);
      g.strokeRect(X(z.x0), Y(z.y0), (z.x1 - z.x0) * s, (z.y1 - z.y0) * s);
    }
    g.setLineDash([]);

    // Línea entre las dos caras.
    if (disp !== 'envolvente') {
      g.strokeStyle = '#b6bec7'; g.lineWidth = 1; g.setLineDash([2, 4]);
      g.beginPath(); g.moveTo(X(t.ancho / 2), Y(0)); g.lineTo(X(t.ancho / 2), Y(t.altoImp)); g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#9aa5b1'; g.font = '11px system-ui, sans-serif';
      const caras = disp === 'dos' ? ['Cara 1', 'Cara 2'] : ['', 'Cara al frente'];
      caras.forEach((n, i) => { if (n) g.fillText(n, X(t.ancho * (0.25 + i * 0.5)), Y(t.altoImp) - 4); });
    }

    // Diseño.
    const i = this.img(), e = this.entrada();
    if (i && e) {
      const w = e.col.ancho, h = w * e.proporcion;
      const papel = zonasPapel(t, disp);
      centros(t, disp).forEach((cx, k) => {
        const x = X(cx + e.col.dx - w / 2), y = Y(t.altoImp / 2 + e.col.dy - h / 2);
        // Lo que se sale del papel se ve tenue: no se imprime.
        g.save();
        g.globalAlpha = 0.35;
        g.drawImage(i.el, x, y, w * s, h * s);
        g.restore();
        const p = papel[Math.min(k, papel.length - 1)];
        g.save();
        g.beginPath(); g.rect(X(p.x0), Y(p.y0), (p.x1 - p.x0) * s, (p.y1 - p.y0) * s); g.clip();
        g.drawImage(i.el, x, y, w * s, h * s);
        g.restore();
      });
      // Contorno de la tinta.
      const color = this.rev().estado === 'ok' ? '#3f9a14' : this.rev().estado === 'aviso' ? '#d98a00' : '#d64545';
      g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash([]);
      for (const r of rectosTinta(e)) g.strokeRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * s, (r.y1 - r.y0) * s);
    }

    // Borde del papel y medidas.
    g.strokeStyle = '#8795a3'; g.lineWidth = 1.2;
    g.strokeRect(X(0), Y(0), t.ancho * s, t.altoImp * s);
    g.fillStyle = '#7b8794'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(`${f1(t.ancho)} mm`, X(t.ancho / 2), Y(-2.2));
    g.save(); g.translate(X(0) - 5, Y(t.altoImp / 2)); g.rotate(-Math.PI / 2); g.fillText(`${f1(t.altoImp)} mm`, 0, 0); g.restore();
  }

  empezar(ev: PointerEvent) {
    if (!this.img()) return;
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
    this.puntero = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  }
  arrastrar(ev: PointerEvent) {
    const p = this.puntero;
    if (!p || p.id !== ev.pointerId) return;
    const c = this.plano().nativeElement, k = c.getBoundingClientRect().width / (this.anchoVista() || 1);
    const s = this.geom().s * k;
    const dx = (ev.clientX - p.x) / s, dy = (ev.clientY - p.y) / s;
    this.puntero = { id: p.id, x: ev.clientX, y: ev.clientY };
    this.col.update((c0) => ({ ...c0, dx: c0.dx + dx, dy: c0.dy + dy }));
  }
  soltarPuntero(ev: PointerEvent) { if (this.puntero?.id === ev.pointerId) this.puntero = null; }
  teclas(ev: KeyboardEvent) {
    const paso = ev.shiftKey ? 5 : 0.5;
    const d: Record<string, [number, number]> = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] };
    const v = d[ev.key];
    if (!v || !this.img()) return;
    ev.preventDefault();
    this.col.update((c) => ({ ...c, dx: c.dx + v[0], dy: c.dy + v[1] }));
  }

  /* ---------- salidas ---------- */

  guardarVista(v: VisorTaza) {
    const url = v.foto();
    if (!url) return;
    bajarUrl(url, `taza-${this.taza().id}-vista.png`);
  }

  async descargar() {
    const e = this.entrada(), i = this.img();
    if (!e || !i || this.descargando()) return;
    const permiso = this.antesDeDescargar();
    if (permiso && !(await permiso())) return;
    this.descargando.set(true);
    try {
      const c = document.createElement('canvas');
      dibujarPlantilla(c, i.el, e, { escala: PPP / 25.4, espejo: this.espejo() });
      const blob = await pngConPpp(c, PPP);
      const url = URL.createObjectURL(blob);
      const t = e.taza;
      bajarUrl(url, `taza-${t.id}-plantilla-${Math.round(t.ancho)}x${Math.round(t.altoImp)}mm-${PPP}ppp${this.espejo() ? '-espejo' : ''}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.descargado.emit();
    } catch {
      this.aviso.error('No pudimos preparar la plantilla. Intenta con una imagen más ligera.');
    } finally {
      this.descargando.set(false);
    }
  }

  /** Para pruebas y capturas. */
  readonly anchoCara = () => anchoCara(this.taza());
}

function bajarUrl(url: string, nombre: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
