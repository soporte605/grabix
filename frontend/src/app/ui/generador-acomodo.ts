import { Component, computed, effect, inject, input, OnDestroy, OnInit, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import {
  acomodar, ArchivoA, cajaDe, dxfAcomodo, ejemplos, Entrada, nuevoArchivo, OpcionesAcomodo, piezasDe, ResultadoAcomodo, svgAcomodo, svgMiniatura,
} from '../core/acomodo';
import { HOJAS } from '../core/cajas';
import { AvisoService } from '../core/aviso.service';
import { Icono } from './icono';

const CLAVE = 'grabix.acomodo';
const CLAVE_ARCHIVOS = 'grabix.acomodo.archivos';
/** Los generadores de cajas y llaveros dejan aquí sus hojas para traerlas al acomodo. */
export const TRAER_AL_ACOMODO = 'grabix.acomodo.traer';
const MAX_ARCHIVO = 6 * 1024 * 1024;
const MAX_PIEZAS = 600;

const OPCIONES: OpcionesAcomodo = { ancho: 600, alto: 400, separacion: 3, orilla: 5, giro: '90', huecos: true };

function leerOpciones(): OpcionesAcomodo {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    return x && typeof x === 'object' ? { ...OPCIONES, ...x } : OPCIONES;
  } catch { return OPCIONES; }
}
function leerArchivos(): ArchivoA[] {
  try {
    const x = JSON.parse(sessionStorage.getItem(CLAVE_ARCHIVOS) ?? '[]');
    return Array.isArray(x) ? x.filter((a) => a && Array.isArray(a.crudo)) : [];
  } catch { return []; }
}

/** Deja hojas de otro generador para abrirlas en el acomodo. */
export function llevarAlAcomodo(archivos: { nombre: string; svg: string }[]) {
  try { sessionStorage.setItem(TRAER_AL_ACOMODO, JSON.stringify(archivos)); } catch { /* sin almacenamiento */ }
}

/**
 * Acomodo de piezas en la hoja. Se usa en la landing (descargas limitadas) y dentro de Grabix (sin límite y con cotización).
 */
@Component({
  selector: 'app-generador-acomodo',
  imports: [FormsModule, Icono],
  template: `
    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-5">
      <div class="flex min-w-0 flex-col gap-4 lg:gap-5">
      <section class="tarjeta flex flex-col gap-4 p-4 sm:p-5 lg:order-2" aria-label="Tus piezas">
        <div class="flex items-center justify-between gap-2">
          <h3>Tus piezas</h3>
          @if (archivos().length) { <button class="btn sm" (click)="quitarTodo()"><app-icono nombre="basura" />Quitar todo</button> }
        </div>

        <label class="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-4 text-center transition-colors"
          [class]="arrastrando() ? 'border-marca bg-marca-suave' : 'border-linea bg-superficie-2 hover:border-marca'"
          [class.py-7]="!archivos().length" [class.py-4]="archivos().length"
          (dragover)="$event.preventDefault(); arrastrando.set(true)" (dragleave)="arrastrando.set(false)" (drop)="soltar($event)">
          <input type="file" class="sr-only" accept=".svg,.dxf,image/svg+xml" multiple (change)="elegir($event)">
          <span class="flex size-11 items-center justify-center rounded-xl bg-marca-suave text-[1.3rem] text-marca"><app-icono nombre="descargar" class="rotate-180" /></span>
          <span class="font-semibold">{{ archivos().length ? 'Agregar más archivos' : 'Sube tus archivos SVG o DXF' }}</span>
          <span class="text-xs text-tenue">Arrástralos aquí o toca para elegirlos. Puedes subir varios.</span>
        </label>

        @if (!archivos().length) {
          <button class="btn min-h-11" (click)="cargarEjemplo()"><app-icono nombre="chispa" />Probar con piezas de ejemplo</button>
          <p class="text-xs text-tenue">Rojo se toma como corte. Las líneas de otros colores y los rellenos se conservan como marcado o grabado dentro de su pieza.</p>
        }

        @for (a of archivos(); track a.id; let i = $index) {
          @let info = infos()[i];
          <article class="rounded-xl border border-linea p-3">
            <div class="flex items-start gap-3">
              <div class="h-14 w-20 flex-none overflow-hidden rounded-lg bg-superficie-2 p-1 [&_svg]:h-full [&_svg]:w-full [&_.pz]:fill-[color-mix(in_srgb,var(--c)_28%,transparent)] [&_.pz]:stroke-(--c) [&_.pz]:[stroke-width:var(--t)] [&_.gb]:fill-tinta/70"
                [style.--c]="color(i)" [innerHTML]="info.mini" aria-hidden="true"></div>
              <div class="min-w-0 flex-1">
                <p class="flex items-center gap-1.5 truncate font-semibold"><span class="size-2.5 flex-none rounded-full" [style.background]="color(i)"></span><span class="truncate" [title]="a.nombre">{{ a.nombre }}</span></p>
                <p class="text-xs text-tenue num">{{ info.medida }} · {{ info.piezas === 1 ? '1 pieza' : info.piezas + ' piezas' }}</p>
              </div>
              <button class="ico -mt-1 -mr-1" (click)="quitar(i)" [attr.aria-label]="'Quitar ' + a.nombre" title="Quitar"><app-icono nombre="cerrar" /></button>
            </div>
            <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div class="flex items-center gap-1.5">
                <span class="text-sm text-tenue">Copias</span>
                <div class="flex items-center rounded-lg border border-linea">
                  <button class="ico size-8" (click)="copias(i, a.copias - 1)" aria-label="Menos copias"><app-icono nombre="menos" /></button>
                  <input class="w-12 border-0 bg-transparent px-0 text-center num" type="number" inputmode="numeric" min="1" max="500" [ngModel]="a.copias" (ngModelChange)="copias(i, $event)" [attr.aria-label]="'Copias de ' + a.nombre">
                  <button class="ico size-8" (click)="copias(i, a.copias + 1)" aria-label="Más copias"><app-icono nombre="mas1" /></button>
                </div>
              </div>
              <label class="flex items-center gap-1.5 text-sm"><input type="checkbox" [ngModel]="a.separar" (ngModelChange)="editar(i, { separar: $event })">Separar en piezas</label>
            </div>
            <details class="mt-2 text-sm">
              <summary class="cursor-pointer text-tenue">Medida del archivo</summary>
              <div class="campo mt-2">
                <label [for]="'u-' + a.id">Unidad del dibujo</label>
                <select [id]="'u-' + a.id" [ngModel]="a.unidad" (ngModelChange)="editar(i, { unidad: $event })">
                  @for (u of a.unidades; track u.id) { <option [value]="u.id">{{ u.nombre }}</option> }
                </select>
              </div>
              <p class="mt-1.5 text-xs text-tenue">Si el tamaño no es el que diseñaste, cambia la unidad.</p>
            </details>
            @for (x of a.avisos; track x) { <p class="mt-2 flex items-start gap-1.5 text-xs text-warn"><app-icono class="mt-px" nombre="alerta" />{{ x }}</p> }
            @if (info.sueltos) { <p class="mt-2 flex items-start gap-1.5 text-xs text-warn"><app-icono class="mt-px" nombre="alerta" />{{ info.sueltos }} líneas quedaron fuera de las piezas y no se incluyen.</p> }
          </article>
        }
      </section>

      <section class="tarjeta flex flex-col gap-4 p-4 sm:p-5 lg:order-1" aria-label="Hoja">
        <h3>Hoja o tabla</h3>
        <div class="campos">
          <div class="campo todo"><label for="a-hj">Medida</label>
            <select id="a-hj" [ngModel]="hojaSel()" (ngModelChange)="hoja($event)">
              @for (h of hojas; track h.nombre; let i = $index) { <option [ngValue]="i">{{ h.nombre }}</option> }
              <option [ngValue]="-1">Otra medida</option>
            </select>
          </div>
          @if (hojaSel() === -1) {
            <div class="campo"><label for="a-hw">Ancho (mm)</label><input id="a-hw" type="number" inputmode="decimal" min="20" [ngModel]="op().ancho" (ngModelChange)="cambiar('ancho', $event)"></div>
            <div class="campo"><label for="a-hh">Alto (mm)</label><input id="a-hh" type="number" inputmode="decimal" min="20" [ngModel]="op().alto" (ngModelChange)="cambiar('alto', $event)"></div>
          }
          <div class="campo"><label for="a-se">Separación entre piezas (mm)</label><input id="a-se" type="number" inputmode="decimal" step="0.5" min="0" [ngModel]="op().separacion" (ngModelChange)="cambiar('separacion', $event)"></div>
          <div class="campo"><label for="a-or">Orilla de la hoja (mm)</label><input id="a-or" type="number" inputmode="decimal" step="0.5" min="0" [ngModel]="op().orilla" (ngModelChange)="cambiar('orilla', $event)"></div>
        </div>
        <div>
          <p class="mb-2 text-sm font-semibold">Girar piezas</p>
          <div class="chips" role="group" aria-label="Girar piezas">
            <button class="chip" [class.on]="op().giro === 'no'" (click)="cambiar('giro', 'no')">No girar</button>
            <button class="chip" [class.on]="op().giro === '90'" (click)="cambiar('giro', '90')">Cada 90°</button>
            <button class="chip" [class.on]="op().giro === '45'" (click)="cambiar('giro', '45')">Cada 45°</button>
          </div>
          <p class="mt-1.5 text-xs text-tenue">{{ op().giro === 'no' ? 'Útil si la veta de la madera o el grabado deben ir en un sentido.' : op().giro === '90' ? 'Prueba cada pieza derecha, de lado y de cabeza.' : 'Más giros, aprovecha mejor las formas irregulares. Tarda un poco más.' }}</p>
        </div>
        <label class="flex items-start gap-2 text-sm">
          <input type="checkbox" class="mt-0.5" [ngModel]="op().huecos" (ngModelChange)="cambiar('huecos', $event)">
          <span>Aprovechar los huecos <span class="block text-xs text-tenue">Las piezas chicas pueden ir dentro de los huecos de las grandes (el centro de un marco, por ejemplo).</span></span>
        </label>
      </section>

      </div>

      <section class="tarjeta overflow-hidden lg:sticky lg:top-20" aria-label="Acomodo en la hoja">
        <dl class="grid grid-cols-2 border-b border-linea text-sm sm:grid-cols-4 [&>div]:border-linea [&>div]:px-4 [&>div]:py-3 [&_dt]:text-xs [&_dt]:text-tenue [&_dd]:num [&_dd]:text-[1.15rem] [&_dd]:font-semibold">
          <div class="border-r border-b sm:border-b-0"><dt>Hojas</dt><dd>{{ r()?.hojas?.length ?? 0 }}</dd></div>
          <div class="border-b sm:border-r sm:border-b-0"><dt>Aprovechas</dt><dd [class.text-acento-2]="(r()?.aprovechamiento ?? 0) >= .6">{{ pct(r()?.aprovechamiento ?? 0) }}</dd></div>
          <div class="border-r"><dt>Piezas</dt><dd>{{ r()?.piezas ?? 0 }}<span class="text-sm font-normal text-tenue">{{ totalPiezas() > (r()?.piezas ?? 0) ? ' de ' + totalPiezas() : '' }}</span></dd></div>
          <div><dt>Largo de corte</dt><dd>{{ ((r()?.corte ?? 0) / 1000).toFixed(2) }} m</dd></div>
        </dl>
        <div class="flex flex-col gap-4 p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-sm text-tenue">
              @if (calculando()) { Acomodando… {{ pct(avance()) }} }
              @else if (r()?.hojas?.length) { {{ r()!.hojas.length === 1 ? '1 hoja' : r()!.hojas.length + ' hojas' }} de {{ cm(op().ancho) }} × {{ cm(op().alto) }} cm }
              @else { Sube tus piezas para ver cómo quedan en la hoja }
            </p>
            @if ((r()?.hojas?.length ?? 0) > 1) {
              <div class="chips" role="group" aria-label="Hoja">
                @for (h of r()!.hojas; track $index) { <button class="chip" [class.on]="hojaVista() === $index" (click)="hojaVista.set($index)">Hoja {{ $index + 1 }} <span class="text-tenue">· {{ pct(h.area / (op().ancho * op().alto)) }}</span></button> }
              </div>
            }
          </div>
          @if (calculando()) {
            <div class="h-1.5 overflow-hidden rounded-full bg-superficie-2"><div class="h-full rounded-full bg-marca transition-[width]" [style.width.%]="avance() * 100"></div></div>
          }
          @for (x of noCaben(); track x) {
            <p class="flex items-start gap-2 rounded-xl bg-warn-suave px-3.5 py-2.5 text-sm text-warn"><app-icono class="mt-0.5" nombre="alerta" />{{ x }}</p>
          }
          @if (demasiadas()) {
            <p class="flex items-start gap-2 rounded-xl bg-warn-suave px-3.5 py-2.5 text-sm text-warn"><app-icono class="mt-0.5" nombre="alerta" />Son {{ totalPiezas() }} piezas; se acomodan las primeras {{ maxPiezas }}. Baja las copias o divide el trabajo.</p>
          }
          <div class="relative overflow-hidden rounded-xl border border-linea bg-superficie-2 p-2 [&_.hoja]:fill-superficie [&_.hoja]:stroke-linea [&_.hoja]:[stroke-width:1] [&_.grabado]:fill-tinta/60 [&_.marcado]:stroke-[#3b6fd8] [&_svg]:block [&_svg]:h-auto [&_svg]:max-h-[560px] [&_svg]:w-full"
            [class.opacity-60]="calculando()">
            @if (vistaHoja(); as v) { <div [innerHTML]="v" role="img" [attr.aria-label]="'Piezas acomodadas en la hoja ' + (hojaVista() + 1)"></div> }
            @else {
              <svg [attr.viewBox]="'0 0 ' + op().ancho + ' ' + op().alto" aria-hidden="true"><rect [attr.width]="op().ancho" [attr.height]="op().alto" class="hoja" /></svg>
              <p class="absolute inset-0 grid place-items-center p-6 text-center text-sm text-tenue">{{ archivos().length ? '' : 'Aquí vas a ver tus piezas acomodadas' }}</p>
            }
          </div>
          @if (r(); as res) {
            @if (res.hojas.length && res.sobrante >= 30) {
              <p class="flex items-start gap-2 text-sm text-tenue"><app-icono class="mt-0.5 text-acento-2" nombre="info" />En la última hoja queda libre una tira de {{ cm(op().ancho) }} × {{ cm(res.sobrante) }} cm para otro trabajo.</p>
            }
          }
          <div class="flex flex-col gap-3 rounded-xl bg-superficie-2 p-3.5 sm:flex-row sm:items-center">
            <div class="flex-1">
              <div class="chips" role="group" aria-label="Formato">
                <button class="chip" [class.on]="formato() === 'svg'" (click)="formato.set('svg')">SVG</button>
                <button class="chip" [class.on]="formato() === 'dxf'" (click)="formato.set('dxf')">DXF</button>
              </div>
              <p class="mt-1.5 text-xs text-tenue">En milímetros, una hoja por archivo. Rojo es corte; marcado y grabado conservan su color{{ formato() === 'dxf' ? ' y van en su propia capa' : '' }}.</p>
            </div>
            <button class="btn pri min-h-11 px-5" (click)="descargar()" [disabled]="calculando() || !r()?.hojas?.length">
              <app-icono nombre="descargar" />Descargar {{ (r()?.hojas?.length ?? 0) > 1 ? r()!.hojas.length + ' archivos' : 'archivo' }}
            </button>
          </div>
          <ng-content select="[bajo-descarga]" />
        </div>
      </section>
    </div>
  `,
})
export class GeneradorAcomodo implements OnInit, OnDestroy {
  private san = inject(DomSanitizer);
  private aviso = inject(AvisoService);
  antesDeDescargar = input<((formato: 'svg' | 'dxf') => Promise<boolean>) | null>(null);
  descargado = output<{ formato: 'svg' | 'dxf'; archivos: number }>();

  hojas = HOJAS;
  maxPiezas = MAX_PIEZAS;
  archivos = signal<ArchivoA[]>(leerArchivos());
  op = signal<OpcionesAcomodo>(leerOpciones());
  formato = signal<'svg' | 'dxf'>('svg');
  hojaVista = signal(0);
  arrastrando = signal(false);
  calculando = signal(false);
  avance = signal(0);
  r = signal<ResultadoAcomodo | null>(null);
  private forzarOtra = signal(false);
  private turno = 0;
  private reloj: ReturnType<typeof setTimeout> | undefined;

  piezas = computed(() => this.archivos().map((a) => piezasDe(a)));
  infos = computed(() => this.piezas().map((x) => {
    const b = cajaDe(x.piezas.flatMap((p) => p.trazos.map((t) => t.pts)));
    const sep = x.piezas.length > 1;
    return {
      piezas: x.piezas.length,
      sueltos: x.sueltos,
      medida: sep ? `${Math.round(Math.max(...x.piezas.map((p) => p.ancho)))} × ${Math.round(Math.max(...x.piezas.map((p) => p.alto)))} mm la mayor` : `${Math.round(x.piezas[0]?.ancho ?? b.w)} × ${Math.round(x.piezas[0]?.alto ?? b.h)} mm`,
      mini: this.san.bypassSecurityTrustHtml(svgMiniatura(x.piezas)),
    };
  }));
  entradas = computed((): Entrada[] => {
    const out: Entrada[] = [];
    let total = 0;
    this.archivos().forEach((a, g) => {
      for (const p of this.piezas()[g]?.piezas ?? []) {
        const n = Math.max(0, Math.min(MAX_PIEZAS - total, Math.floor(a.copias)));
        total += n;
        out.push({ pieza: p, cantidad: n, grupo: g });
      }
    });
    return out;
  });
  totalPiezas = computed(() => this.archivos().reduce((s, a, g) => s + Math.max(0, Math.floor(a.copias)) * (this.piezas()[g]?.piezas.length ?? 0), 0));
  demasiadas = computed(() => this.totalPiezas() > MAX_PIEZAS);
  hojaSel = computed(() => {
    const o = this.op();
    if (this.forzarOtra()) return -1;
    return HOJAS.findIndex((h) => h.ancho === +o.ancho && h.alto === +o.alto);
  });
  vistaHoja = computed(() => {
    const r = this.r();
    if (!r?.hojas.length) return null;
    const i = Math.min(this.hojaVista(), r.hojas.length - 1);
    return this.san.bypassSecurityTrustHtml(svgAcomodo(r, this.entradasDe(r), i, true));
  });
  noCaben = computed(() => {
    const r = this.r();
    if (!r) return [];
    const ent = this.entradasDe(r);
    return r.noCaben.map((x) => `${x.n === 1 ? 'No cabe' : `No caben ${x.n} copias de`} “${ent[x.e]?.pieza.nombre}” (${Math.round(ent[x.e]?.pieza.ancho ?? 0)} × ${Math.round(ent[x.e]?.pieza.alto ?? 0)} mm) en la hoja.`);
  });

  /** Entradas con las que se calculó el resultado (para no mezclar con cambios en curso). */
  private usadas = new WeakMap<ResultadoAcomodo, Entrada[]>();
  private entradasDe(r: ResultadoAcomodo) { return this.usadas.get(r) ?? this.entradas(); }

  constructor() {
    effect(() => {
      const ent = this.entradas(), op = this.op();
      untracked(() => this.programar(ent, op));
    });
  }

  ngOnInit() {
    // Hojas que mandó otro generador (cajas, llaveros).
    let traer: { nombre: string; svg: string }[] = [];
    try {
      traer = JSON.parse(sessionStorage.getItem(TRAER_AL_ACOMODO) ?? '[]');
      sessionStorage.removeItem(TRAER_AL_ACOMODO);
    } catch { traer = []; }
    if (Array.isArray(traer) && traer.length) {
      const nuevos: ArchivoA[] = [];
      for (const t of traer) {
        try { nuevos.push(nuevoArchivo(t.nombre, 'svg', t.svg)); } catch { /* se ignora */ }
      }
      if (nuevos.length) {
        this.archivos.update((a) => [...a, ...nuevos]);
        this.guardar();
        this.aviso.ok(nuevos.length === 1 ? 'Agregué la hoja del generador.' : `Agregué ${nuevos.length} hojas del generador.`);
      }
    }
  }

  ngOnDestroy() {
    this.turno++;
    clearTimeout(this.reloj);
  }

  private programar(ent: Entrada[], op: OpcionesAcomodo) {
    clearTimeout(this.reloj);
    const yo = ++this.turno;
    if (!ent.some((e) => e.cantidad > 0)) { this.r.set(null); this.calculando.set(false); return; }
    this.calculando.set(true);
    this.avance.set(0);
    this.reloj = setTimeout(async () => {
      try {
        const res = await acomodar(ent, op, (f) => { if (yo === this.turno) this.avance.set(f); }, () => yo !== this.turno);
        if (!res || yo !== this.turno) return;
        this.usadas.set(res, ent);
        this.r.set(res);
        this.hojaVista.update((i) => Math.min(i, Math.max(0, res.hojas.length - 1)));
      } catch {
        if (yo === this.turno) this.aviso.error('No pude acomodar las piezas. Revisa las medidas de la hoja.');
      } finally {
        if (yo === this.turno) this.calculando.set(false);
      }
    }, 280);
  }

  color(i: number) { return ['#2f7de1', '#4c9a1c', '#e0862f', '#9a55d8', '#d94f86', '#1f9e90', '#b8962c', '#5d6fd6'][i % 8]; }
  pct(f: number) { return `${Math.round(f * 100)}%`; }
  cm(mm: number) { return +(+mm / 10).toFixed(1); }

  cambiar<K extends keyof OpcionesAcomodo>(k: K, v: OpcionesAcomodo[K]) {
    this.op.update((x) => ({ ...x, [k]: typeof x[k] === 'number' ? Math.max(0, Number(v) || 0) : v }));
    this.guardarOpciones();
  }

  hoja(i: number) {
    if (i < 0) { this.forzarOtra.set(true); return; }
    const h = HOJAS[i];
    this.forzarOtra.set(false);
    this.op.update((x) => ({ ...x, ancho: h.ancho, alto: h.alto }));
    this.hojaVista.set(0);
    this.guardarOpciones();
  }

  editar(i: number, cambio: Partial<ArchivoA>) {
    this.archivos.update((l) => l.map((a, k) => (k === i ? { ...a, ...cambio } : a)));
    this.guardar();
  }

  copias(i: number, v: number) {
    this.editar(i, { copias: Math.min(500, Math.max(1, Math.floor(Number(v) || 1))) });
  }

  quitar(i: number) {
    this.archivos.update((l) => l.filter((_, k) => k !== i));
    this.hojaVista.set(0);
    this.guardar();
  }

  quitarTodo() {
    this.archivos.set([]);
    this.hojaVista.set(0);
    this.guardar();
  }

  cargarEjemplo() {
    const nuevos = ejemplos().map((e) => ({ ...nuevoArchivo(e.nombre, 'svg', e.svg), copias: e.copias }));
    this.archivos.set(nuevos);
    this.guardar();
  }

  elegir(ev: Event) {
    const inp = ev.target as HTMLInputElement;
    void this.subir(Array.from(inp.files ?? []));
    inp.value = '';
  }

  soltar(ev: DragEvent) {
    ev.preventDefault();
    this.arrastrando.set(false);
    void this.subir(Array.from(ev.dataTransfer?.files ?? []));
  }

  private async subir(files: File[]) {
    const nuevos: ArchivoA[] = [];
    for (const f of files) {
      const ext = f.name.toLowerCase().split('.').pop();
      if (ext !== 'svg' && ext !== 'dxf') { this.aviso.error(`“${f.name}” no es SVG ni DXF.`); continue; }
      if (f.size > MAX_ARCHIVO) { this.aviso.error(`“${f.name}” pesa más de 6 MB.`); continue; }
      try {
        const texto = await f.text();
        nuevos.push(nuevoArchivo(f.name.replace(/\.(svg|dxf)$/i, ''), ext, texto));
      } catch (e) {
        this.aviso.error(`“${f.name}”: ${(e as Error).message || 'no se pudo leer.'}`);
      }
    }
    if (nuevos.length) {
      this.archivos.update((a) => [...a, ...nuevos]);
      this.guardar();
    }
  }

  /** Datos para cotizar: hojas, piezas, corte y una descripción corta. */
  resumen() {
    const r = this.r(), o = this.op();
    const nombres = this.archivos().map((a) => `${a.copias > 1 ? a.copias + '× ' : ''}${a.nombre}`);
    return {
      hojas: r?.hojas.length ?? 0,
      fraccion: r && r.hojas.length ? r.area / (o.ancho * o.alto) : 0,
      piezas: r?.piezas ?? 0,
      corte: r?.corte ?? 0,
      ancho: o.ancho,
      alto: o.alto,
      descripcion: `Corte láser: ${nombres.join(', ')}`.slice(0, 400),
    };
  }

  private guardar() {
    try { sessionStorage.setItem(CLAVE_ARCHIVOS, JSON.stringify(this.archivos())); } catch { /* archivo muy grande para guardarlo */ }
  }

  private guardarOpciones() {
    try { localStorage.setItem(CLAVE, JSON.stringify(this.op())); } catch { /* sin almacenamiento */ }
  }

  async descargar() {
    const r = this.r();
    if (!r?.hojas.length || this.calculando()) return;
    const formato = this.formato();
    const permiso = this.antesDeDescargar();
    if (permiso && !(await permiso(formato))) return;
    const ent = this.entradasDe(r), o = this.op();
    r.hojas.forEach((_, i) => {
      const txt = formato === 'svg' ? svgAcomodo(r, ent, i) : dxfAcomodo(r, ent, i);
      const nombre = `acomodo-${o.ancho}x${o.alto}mm${r.hojas.length > 1 ? `-hoja-${i + 1}` : ''}.${formato}`;
      setTimeout(() => bajar(txt, formato === 'svg' ? 'image/svg+xml' : 'application/dxf', nombre), i * 350);
    });
    this.descargado.emit({ formato, archivos: r.hojas.length });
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
