import { Component, computed, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { acomodar, descripcionCaja, dxfHoja, fmt, generarCaja, HOJAS, listaPiezas, MATERIALES, MM, ParamsCaja, PARAMS_INICIALES, svgHoja, TIPOS, TipoCaja, Unidad, DIBUJOS_CAJA } from '../core/cajas';
import { Icono } from './icono';
import { VisorCaja } from './visor-caja';

const CLAVE = 'grabix.cajas';
function leer(): ParamsCaja | null {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    return x && typeof x === 'object' ? { ...PARAMS_INICIALES, ...x } : null;
  } catch { return null; }
}


export interface PedidoDescarga { formato: 'svg' | 'dxf'; continuar: () => void }

/**
 * Generador de cajas para láser. Se usa en la landing (modo público, descargas limitadas)
 * y dentro de Grabix (sin límite, con diseños guardados y cotización).
 */
@Component({
  selector: 'app-generador-cajas',
  imports: [FormsModule, Icono, VisorCaja],
  template: `
    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,370px)_minmax(0,1fr)] lg:gap-5">
      <!-- Vista 3D (arriba en el celular) -->
      <section class="tarjeta overflow-hidden lg:order-2" aria-label="Vista previa">
        <div class="relative">
          <app-visor-caja #visor class="h-[300px] bg-linear-to-b from-superficie-2 to-superficie sm:h-[380px] lg:h-[460px]" [resultado]="r()" [material]="p().material" [grosor]="p().grosor" [separar]="separada() ? 1 : 0" />
          @if (r().errores.length) {
            <div class="absolute inset-0 grid place-items-center bg-superficie/85 p-6 text-center">
              <p class="max-w-[36ch] font-semibold text-warn">{{ r().errores[0] }}</p>
            </div>
          }
          <div class="absolute top-3 left-3 flex gap-1.5">
            <div class="chips rounded-full bg-superficie/90 p-1 shadow-sm backdrop-blur" role="group" aria-label="Vista">
              <button class="chip" [class.on]="!separada()" (click)="separada.set(false)">Armada</button>
              <button class="chip" [class.on]="separada()" (click)="separada.set(true)">Separada</button>
            </div>
          </div>
          <button class="ico absolute top-3 right-3 bg-superficie/90 backdrop-blur" (click)="visor.centrar()" title="Volver a la vista inicial" aria-label="Volver a la vista inicial"><app-icono nombre="girar" /></button>
          <p class="pointer-events-none absolute right-3 bottom-2.5 text-xs text-tenue max-sm:hidden">Arrastra para girar · rueda o pellizco para acercar</p>
        </div>
        <dl class="grid grid-cols-2 border-t border-linea text-sm sm:grid-cols-4 [&>div]:border-linea [&>div]:px-4 [&>div]:py-2.5 [&_dt]:text-xs [&_dt]:text-tenue [&_dd]:num [&_dd]:font-semibold">
          <div class="border-r border-b sm:border-b-0"><dt>Medida exterior</dt><dd>{{ medida(r().exterior) }}</dd></div>
          <div class="border-b sm:border-r sm:border-b-0"><dt>Medida interior</dt><dd>{{ medida(r().interior) }}</dd></div>
          <div class="border-r"><dt>Piezas · hojas</dt><dd>{{ r().piezas.length }} · {{ a().hojas.length }}</dd></div>
          <div><dt>Largo de corte</dt><dd>{{ corteM() }} m</dd></div>
        </dl>
      </section>

      <!-- Formulario -->
      <section class="tarjeta flex flex-col gap-5 p-4 sm:p-5 lg:order-1 lg:row-span-2" aria-label="Datos de la caja">
        <div>
          <h3 class="mb-2.5 text-sm">Tipo de caja</h3>
          <div class="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3">
            @for (t of tipos; track t.id) {
              <button type="button" class="flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2.5 text-center text-xs font-semibold transition-colors"
                [class]="p().tipo === t.id ? 'border-marca bg-marca-suave text-marca' : 'border-linea bg-superficie text-tinta hover:border-marca'"
                (click)="cambiar('tipo', t.id)" [attr.aria-pressed]="p().tipo === t.id" [title]="t.detalle">
                <svg viewBox="0 0 40 40" class="size-9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" [innerHTML]="dibujo(t.id)" aria-hidden="true"></svg>
                {{ t.nombre }}
              </button>
            }
          </div>
        </div>

        <div>
          <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm">Medidas</h3>
            <div class="chips" role="group" aria-label="Unidad">
              @for (u of unidades; track u) { <button class="chip" [class.on]="p().unidad === u" (click)="unidad(u)">{{ u }}</button> }
            </div>
          </div>
          <div class="chips mb-3" role="group" aria-label="Las medidas son">
            <button class="chip" [class.on]="p().medida === 'exterior'" (click)="cambiar('medida', 'exterior')">Por fuera</button>
            <button class="chip" [class.on]="p().medida === 'interior'" (click)="cambiar('medida', 'interior')">Por dentro</button>
          </div>
          <div class="campos c3">
            <div class="campo"><label for="c-a">Ancho</label><input id="c-a" type="number" inputmode="decimal" min="0" [ngModel]="p().ancho" (ngModelChange)="cambiar('ancho', $event)"></div>
            <div class="campo"><label for="c-f">Fondo</label><input id="c-f" type="number" inputmode="decimal" min="0" [ngModel]="p().fondo" (ngModelChange)="cambiar('fondo', $event)"></div>
            <div class="campo"><label for="c-h">Alto</label><input id="c-h" type="number" inputmode="decimal" min="0" [ngModel]="p().alto" (ngModelChange)="cambiar('alto', $event)"></div>
            @if (p().tipo === 'tapa') {
              <div class="campo"><label for="c-t">Alto de la tapa</label><input id="c-t" type="number" inputmode="decimal" min="0" [ngModel]="p().altoTapa" (ngModelChange)="cambiar('altoTapa', $event)"></div>
            }
            @if (p().tipo === 'divisiones') {
              <div class="campo"><label for="c-dx">Divisiones a lo ancho</label><input id="c-dx" type="number" inputmode="numeric" min="0" max="12" [ngModel]="p().divAncho" (ngModelChange)="cambiar('divAncho', $event)"></div>
              <div class="campo"><label for="c-dy">Divisiones a lo fondo</label><input id="c-dy" type="number" inputmode="numeric" min="0" max="12" [ngModel]="p().divFondo" (ngModelChange)="cambiar('divFondo', $event)"></div>
            }
          </div>
          @if (p().tipo === 'cajon' && p().medida === 'interior') { <p class="mt-2 text-xs text-tenue">Por dentro se refiere al espacio útil del cajón.</p> }
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Material</h3>
          <div class="campos">
            <div class="campo todo"><label for="c-m">Material</label>
              <select id="c-m" [ngModel]="p().material" (ngModelChange)="material($event)">
                @for (m of materiales; track m.id) { <option [value]="m.id">{{ m.nombre }}</option> }
              </select>
            </div>
            <div class="campo"><label for="c-g">Grosor (mm)</label><input id="c-g" type="number" inputmode="decimal" step="0.1" min="0.5" [ngModel]="p().grosor" (ngModelChange)="cambiar('grosor', $event)"></div>
            <div class="campo"><label for="c-k">Kerf del láser (mm)</label><input id="c-k" type="number" inputmode="decimal" step="0.01" min="0" max="1" [ngModel]="p().kerf" (ngModelChange)="cambiar('kerf', $event)"></div>
          </div>
          <details class="group mt-3 rounded-xl border border-linea px-3.5 py-2.5">
            <summary class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">Ajuste fino<app-icono class="text-tenue transition-transform group-open:rotate-180" nombre="abajo" /></summary>
            <div class="campos mt-3">
              <div class="campo"><label for="c-ho">Holgura del encaje (mm)</label><input id="c-ho" type="number" inputmode="decimal" step="0.05" min="0" max="1" [ngModel]="p().holgura" (ngModelChange)="cambiar('holgura', $event)"></div>
              <div class="campo"><label for="c-de">Ancho de dedo (mm)</label><input id="c-de" type="number" inputmode="decimal" step="0.5" min="0" placeholder="Automático" [ngModel]="p().dedo || null" (ngModelChange)="cambiar('dedo', $event)"></div>
              <div class="campo"><label for="c-se">Separación en la hoja (mm)</label><input id="c-se" type="number" inputmode="decimal" step="0.5" min="0" [ngModel]="p().separacion" (ngModelChange)="cambiar('separacion', $event)"></div>
            </div>
            <p class="mt-2.5 text-xs leading-relaxed text-tenue">El kerf es lo que quema el láser; con él las piezas salen a la medida. Si encajan muy apretadas, sube la holgura de 0.05 en 0.05. Dedo automático: {{ r().dedo.toFixed(1) }} mm.</p>
          </details>
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Hoja para cortar</h3>
          <div class="campos">
            <div class="campo todo"><label for="c-hj">Medida de la hoja</label>
              <select id="c-hj" [ngModel]="hojaSel()" (ngModelChange)="hoja($event)">
                @for (h of hojas; track h.nombre; let i = $index) { <option [ngValue]="i">{{ h.nombre }}</option> }
                <option [ngValue]="-1">Otra medida</option>
              </select>
            </div>
            @if (hojaSel() === -1) {
              <div class="campo"><label for="c-hw">Ancho ({{ p().unidad }})</label><input id="c-hw" type="number" inputmode="decimal" [ngModel]="p().hojaAncho" (ngModelChange)="cambiar('hojaAncho', $event)"></div>
              <div class="campo"><label for="c-hh">Alto ({{ p().unidad }})</label><input id="c-hh" type="number" inputmode="decimal" [ngModel]="p().hojaAlto" (ngModelChange)="cambiar('hojaAlto', $event)"></div>
            }
          </div>
        </div>
      </section>

      <!-- Hoja, piezas y descarga -->
      <section class="tarjeta flex flex-col gap-4 p-4 sm:p-5 lg:order-3" aria-label="Acomodo en la hoja">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3>Acomodo en la hoja</h3>
            <p class="text-sm text-tenue">{{ a().hojas.length === 1 ? '1 hoja' : a().hojas.length + ' hojas' }} de {{ nombreHoja() }} · aprovechas {{ (a().aprovechamiento * 100).toFixed(0) }}% del material</p>
          </div>
          @if (a().hojas.length > 1) {
            <div class="chips" role="group" aria-label="Hoja">
              @for (h of a().hojas; track $index) { <button class="chip" [class.on]="hojaVista() === $index" (click)="hojaVista.set($index)">Hoja {{ $index + 1 }}</button> }
            </div>
          }
        </div>
        @for (x of r().avisos; track x) {
          <p class="flex items-start gap-2 rounded-xl bg-warn-suave px-3.5 py-2.5 text-sm text-warn"><app-icono class="mt-0.5" nombre="alerta" />{{ x }}</p>
        }
        @if (vistaHoja(); as v) {
          <div class="vista-hoja overflow-hidden rounded-xl border border-linea bg-superficie-2 p-2 [&_.hoja]:fill-superficie [&_.hoja]:stroke-linea [&_.hoja]:[stroke-width:1] [&_.piezas]:fill-acento-suave [&_.piezas]:stroke-acento-2 [&_.piezas]:[stroke-width:.8] [&_svg]:block [&_svg]:h-auto [&_svg]:max-h-[360px] [&_svg]:w-full"
            [innerHTML]="v" role="img" [attr.aria-label]="'Piezas acomodadas en la hoja ' + (hojaVista() + 1)"></div>
        }

        <div class="flex flex-col gap-3 rounded-xl bg-superficie-2 p-3.5 sm:flex-row sm:items-center">
          <div class="flex-1">
            <div class="chips" role="group" aria-label="Formato">
              <button class="chip" [class.on]="formato() === 'svg'" (click)="formato.set('svg')">SVG</button>
              <button class="chip" [class.on]="formato() === 'dxf'" (click)="formato.set('dxf')">DXF</button>
            </div>
            <p class="mt-1.5 text-xs text-tenue">En milímetros, listo para LightBurn, RDWorks, LaserGRBL o CorelDRAW. Líneas rojas de corte.</p>
          </div>
          <button class="btn pri min-h-11 px-5" (click)="descargar()" [disabled]="!!r().errores.length || !a().hojas.length">
            <app-icono nombre="descargar" />Descargar {{ a().hojas.length > 1 ? a().hojas.length + ' archivos' : 'archivo' }}
          </button>
        </div>
        <ng-content select="[bajo-descarga]" />

        <details class="group">
          <summary class="flex cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">Lista de piezas ({{ r().piezas.length }})<app-icono class="text-tenue transition-transform group-open:rotate-180" nombre="abajo" /></summary>
          <div class="mt-2 overflow-x-auto">
            <table class="w-full text-sm">
              <thead><tr class="text-left text-xs text-tenue"><th class="py-1.5 font-semibold">Pieza</th><th class="py-1.5 text-right font-semibold">Medida</th><th class="py-1.5 text-right font-semibold">Cant.</th></tr></thead>
              <tbody>
                @for (x of lista(); track x.nombre + x.ancho) {
                  <tr class="border-t border-linea"><td class="py-1.5">{{ x.nombre }}</td><td class="num py-1.5 text-right">{{ dim(x.ancho) }} × {{ dim(x.alto) }}</td><td class="num py-1.5 text-right">{{ x.cantidad }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
  `,
})
export class GeneradorCajas implements OnInit {
  private san = inject(DomSanitizer);
  /** Si se define, se llama antes de descargar (el modo público pide permiso al servidor). */
  antesDeDescargar = input<((formato: 'svg' | 'dxf') => Promise<boolean>) | null>(null);
  descargado = output<{ formato: 'svg' | 'dxf'; archivos: number }>();
  cambio = output<ParamsCaja>();
  visor = viewChild<VisorCaja>('visor');

  tipos = TIPOS;
  materiales = MATERIALES;
  hojas = HOJAS;
  unidades: Unidad[] = ['mm', 'cm', 'in'];

  p = signal<ParamsCaja>(leer() ?? PARAMS_INICIALES);
  separada = signal(false);
  formato = signal<'svg' | 'dxf'>('svg');
  hojaVista = signal(0);
  private forzarOtra = signal(false);

  r = computed(() => generarCaja(this.p()));
  a = computed(() => {
    const p = this.p(), u = MM[p.unidad];
    return acomodar(this.r().piezas, (+p.hojaAncho || 0) * u, (+p.hojaAlto || 0) * u, Math.max(0, +p.separacion || 0));
  });
  lista = computed(() => listaPiezas(this.r().piezas));
  corteM = computed(() => (this.r().piezas.reduce((s, x) => s + x.perimetro, 0) / 1000).toFixed(2));
  hojaSel = computed(() => {
    const p = this.p(), u = MM[p.unidad];
    if (this.forzarOtra()) return -1;
    return HOJAS.findIndex((h) => Math.abs(h.ancho - p.hojaAncho * u) < 0.5 && Math.abs(h.alto - p.hojaAlto * u) < 0.5);
  });
  nombreHoja = computed(() => {
    const p = this.p();
    return `${+(+p.hojaAncho).toFixed(2)} × ${+(+p.hojaAlto).toFixed(2)} ${p.unidad}`;
  });
  vistaHoja = computed(() => {
    const a = this.a(), i = Math.min(this.hojaVista(), a.hojas.length - 1);
    return i >= 0 ? this.san.bypassSecurityTrustHtml(svgHoja(a, i, true)) : null;
  });

  ngOnInit() {
    this.cambio.emit(this.p());
  }

  /** Carga un diseño guardado. */
  cargar(p: Partial<ParamsCaja>) {
    this.p.set({ ...PARAMS_INICIALES, ...p });
    this.hojaVista.set(0);
    this.guardarLocal();
  }

  dibujo(t: TipoCaja) { return this.san.bypassSecurityTrustHtml(DIBUJOS_CAJA[t]); }

  cambiar<K extends keyof ParamsCaja>(k: K, v: ParamsCaja[K]) {
    this.p.update((x) => ({ ...x, [k]: typeof x[k] === 'number' ? Math.max(0, Number(v) || 0) : v }));
    this.hojaVista.set(0);
    this.guardarLocal();
  }

  /** Al cambiar de unidad se convierten las medidas para que la caja no cambie de tamaño. */
  unidad(u: Unidad) {
    const p = this.p();
    if (p.unidad === u) return;
    const f = MM[p.unidad] / MM[u];
    const dec = u === 'mm' ? 1 : u === 'cm' ? 2 : 3;
    const c = (n: number) => +(n * f).toFixed(dec);
    this.p.set({ ...p, unidad: u, ancho: c(p.ancho), fondo: c(p.fondo), alto: c(p.alto), altoTapa: c(p.altoTapa), hojaAncho: c(p.hojaAncho), hojaAlto: c(p.hojaAlto) });
    this.guardarLocal();
  }

  material(id: string) {
    const m = MATERIALES.find((x) => x.id === id);
    this.p.update((x) => ({ ...x, material: id, ...(m && id !== 'otro' ? { grosor: m.grosor, kerf: m.kerf } : {}) }));
    this.guardarLocal();
  }

  hoja(i: number) {
    if (i < 0) { this.forzarOtra.set(true); return; }
    const h = HOJAS[i], u = MM[this.p().unidad];
    const dec = this.p().unidad === 'mm' ? 0 : 2;
    this.forzarOtra.set(false);
    this.p.update((x) => ({ ...x, hojaAncho: +(h.ancho / u).toFixed(dec), hojaAlto: +(h.alto / u).toFixed(dec) }));
    this.hojaVista.set(0);
    this.guardarLocal();
  }
  medida(m: { x: number; y: number; z: number }) {
    const u = this.p().unidad;
    if (!m.x) return '—';
    const d = (n: number) => +(n / MM[u]).toFixed(u === 'mm' ? 1 : u === 'cm' ? 2 : 3);
    return `${d(m.x)} × ${d(m.y)} × ${d(m.z)} ${u}`;
  }
  dim(mm: number) { return fmt(mm, this.p().unidad); }
  descripcion() { return descripcionCaja(this.p(), this.r()); }

  private guardarLocal() {
    this.cambio.emit(this.p());
    try { localStorage.setItem(CLAVE, JSON.stringify(this.p())); } catch { /* sin almacenamiento */ }
  }

  async descargar() {
    const formato = this.formato();
    const permiso = this.antesDeDescargar();
    if (permiso && !(await permiso(formato))) return;
    const a = this.a();
    const base = this.nombreArchivo();
    a.hojas.forEach((_, i) => {
      const txt = formato === 'svg' ? svgHoja(a, i) : dxfHoja(a, i);
      const tipo = formato === 'svg' ? 'image/svg+xml' : 'application/dxf';
      const nombre = `${base}${a.hojas.length > 1 ? `-hoja-${i + 1}` : ''}.${formato}`;
      setTimeout(() => bajar(txt, tipo, nombre), i * 350);
    });
    this.descargado.emit({ formato, archivos: a.hojas.length });
  }

  /** Hojas en SVG para llevarlas al acomodo de piezas. */
  paraAcomodo(): { nombre: string; svg: string }[] {
    const a = this.a(), nombre = this.descripcion();
    return a.hojas.map((_, i) => ({ nombre: a.hojas.length > 1 ? `${nombre} · hoja ${i + 1}` : nombre, svg: svgHoja(a, i) }));
  }

  private nombreArchivo() {
    const p = this.p(), r = this.r(), u = MM[p.unidad];
    const m = (n: number) => Math.round(n / u * (p.unidad === 'mm' ? 1 : 10)) / (p.unidad === 'mm' ? 1 : 10);
    return `caja-${p.tipo}-${m(r.exterior.x)}x${m(r.exterior.y)}x${m(r.exterior.z)}${p.unidad}-${p.grosor}mm`.replace(/[^\w.-]/g, '');
  }
}

function bajar(texto: string, tipo: string, nombre: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
