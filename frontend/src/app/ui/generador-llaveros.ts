import { Component, computed, effect, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import type { Font } from 'opentype.js';
import {
  acomodarLlaveros, cargarFuente, COLORES_LETRAS, descripcionLlaveros, dxfLlaveros, FORMAS, FormaLlavero, FUENTES, generarLlaveros, HOJAS_LLAVERO,
  Llavero, listaNombres, MATERIALES_LLAVERO, MAX_NOMBRES, ParamsLlavero, PARAMS_LLAVERO, svgLlaveros,
} from '../core/llaveros';
import { Icono } from './icono';
import { VisorLlavero } from './visor-llavero';

const CLAVE = 'grabix.llaveros';
function leer(): ParamsLlavero | null {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    return x && typeof x === 'object' ? { ...PARAMS_LLAVERO, ...x } : null;
  } catch { return null; }
}

/** Las letras de los botones se muestran con su propia fuente. */
const vistas = new Set<string>();
function fuenteCss(id: string) {
  const f = FUENTES.find((x) => x.id === id);
  if (!f || vistas.has(id) || typeof FontFace === 'undefined') return;
  vistas.add(id);
  const ff = new FontFace(`ll-${id}`, `url(/fuentes/${f.archivo})`);
  ff.load().then((x) => document.fonts.add(x), () => vistas.delete(id));
}

/**
 * Generador de llaveros de nombre para láser. Se usa en la landing (descargas limitadas)
 * y dentro de Grabix (sin límite, con IA y cotización).
 */
@Component({
  selector: 'app-generador-llaveros',
  imports: [FormsModule, Icono, VisorLlavero],
  template: `
    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,370px)_minmax(0,1fr)] lg:gap-5">
      <section class="tarjeta overflow-hidden lg:order-2" aria-label="Vista previa">
        <div class="relative">
          <app-visor-llavero #visor class="h-[280px] bg-linear-to-b from-superficie-2 to-superficie sm:h-[360px] lg:h-[420px]"
            [llavero]="actual()" [material]="p().material" [grosor]="p().grosor" [estilo]="p().estilo" [grosorLetras]="p().grosorLetras" [colorLetras]="p().colorLetras" />
          @if (!fuente()) { <div class="absolute inset-0 grid place-items-center text-sm text-tenue">Cargando la letra…</div> }
          @else if (r().errores.length) {
            <div class="absolute inset-0 grid place-items-center bg-superficie/85 p-6 text-center"><p class="max-w-[36ch] font-semibold text-warn">{{ r().errores[0] }}</p></div>
          }
          @if (r().llaveros.length > 1) {
            <div class="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-superficie/90 p-1 shadow-sm backdrop-blur">
              <button class="ico" (click)="mover(-1)" aria-label="Nombre anterior"><app-icono nombre="izq" /></button>
              <span class="min-w-24 px-1 text-center text-sm font-semibold">{{ actual()?.texto }} <span class="font-normal text-tenue">{{ indice() + 1 }}/{{ r().llaveros.length }}</span></span>
              <button class="ico" (click)="mover(1)" aria-label="Nombre siguiente"><app-icono nombre="der" /></button>
            </div>
          }
          <button class="ico absolute top-3 right-3 bg-superficie/90 backdrop-blur" (click)="visor.centrar()" title="Volver a la vista inicial" aria-label="Volver a la vista inicial"><app-icono nombre="girar" /></button>
        </div>
        <dl class="grid grid-cols-2 border-t border-linea text-sm sm:grid-cols-4 [&>div]:border-linea [&>div]:px-4 [&>div]:py-2.5 [&_dt]:text-xs [&_dt]:text-tenue [&_dd]:num [&_dd]:font-semibold">
          <div class="border-r border-b sm:border-b-0"><dt>Medida</dt><dd>{{ actual() ? actual()!.ancho.toFixed(0) + ' × ' + actual()!.alto.toFixed(0) + ' mm' : '—' }}</dd></div>
          <div class="border-b sm:border-r sm:border-b-0"><dt>Llaveros</dt><dd>{{ r().llaveros.length }}</dd></div>
          <div class="border-r"><dt>Piezas · hojas</dt><dd>{{ r().piezas.length }} · {{ a().hojas.length }}</dd></div>
          <div><dt>Largo de corte</dt><dd>{{ corteM() }} m</dd></div>
        </dl>
      </section>

      <section class="tarjeta flex flex-col gap-5 p-4 sm:p-5 lg:order-1 lg:row-span-2" aria-label="Datos del llavero">
        <div class="campo">
          <label for="l-n">Nombres <span class="font-normal text-tenue">(uno por renglón, hasta {{ max }})</span></label>
          <textarea id="l-n" rows="4" [ngModel]="p().nombres" (ngModelChange)="cambiar('nombres', $event)" placeholder="Sofía&#10;Mateo"></textarea>
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Letra</h3>
          <div class="grid grid-cols-2 gap-2">
            @for (f of fuentes; track f.id) {
              <button type="button" class="flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors"
                [class]="p().fuente === f.id ? 'border-marca bg-marca-suave' : 'border-linea bg-superficie hover:border-marca'"
                (click)="cambiar('fuente', f.id)" [attr.aria-pressed]="p().fuente === f.id">
                <span class="truncate text-[1.3rem] leading-tight" [style.font-family]="'ll-' + f.id + ', sans-serif'">{{ muestra() }}</span>
                <span class="text-xs text-tenue">{{ f.nombre }}</span>
              </button>
            }
          </div>
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Forma</h3>
          <div class="grid grid-cols-4 gap-2">
            @for (f of formas; track f.id) {
              <button type="button" class="flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-xs font-semibold transition-colors"
                [class]="p().forma === f.id ? 'border-marca bg-marca-suave text-marca' : 'border-linea bg-superficie text-tinta hover:border-marca'"
                (click)="cambiar('forma', f.id)" [attr.aria-pressed]="p().forma === f.id">
                <svg viewBox="0 0 40 40" class="size-9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" [innerHTML]="dibujo(f.id)" aria-hidden="true"></svg>
                {{ f.nombre }}
              </button>
            }
          </div>
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Estilo</h3>
          <div class="chips" role="group" aria-label="Estilo">
            <button class="chip" [class.on]="p().estilo === 'capas'" (click)="cambiar('estilo', 'capas')">Letras encima</button>
            <button class="chip" [class.on]="p().estilo === 'embutido'" (click)="cambiar('estilo', 'embutido')">Embutido</button>
            <button class="chip" [class.on]="p().estilo === 'grabado'" (click)="cambiar('estilo', 'grabado')">Grabado</button>
          </div>
          <p class="mt-1.5 text-xs text-tenue">{{ textoEstilo() }}</p>
          @if (p().estilo === 'capas') {
            <label class="mt-2.5 flex items-start gap-2 text-sm">
              <input type="checkbox" class="mt-0.5" [ngModel]="p().unir" (ngModelChange)="cambiar('unir', $event)">
              <span>Letras unidas en una sola pieza <span class="block text-xs text-tenue">Une letras sueltas, acentos y puntos con puentes finos, y la base lleva marcada la guía de dónde van.</span></span>
            </label>
          }
          @if (p().estilo !== 'grabado') {
            <div class="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Color de las letras en la vista">
              @for (c of colores; track c.id) {
                <button class="size-7 rounded-full border-2 transition-transform" [style.background]="c.id" [class]="p().colorLetras === c.id ? 'scale-110 border-marca' : 'border-linea'" (click)="cambiar('colorLetras', c.id)" [title]="c.nombre" [attr.aria-label]="'Letras ' + c.nombre"></button>
              }
            </div>
          }
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Medidas (mm)</h3>
          <div class="campos c3">
            <div class="campo"><label for="l-a">Alto de letra</label><input id="l-a" type="number" inputmode="decimal" min="4" [ngModel]="p().alto" (ngModelChange)="cambiar('alto', $event)"></div>
            <div class="campo"><label for="l-w">Ancho máx.</label><input id="l-w" type="number" inputmode="decimal" min="10" [ngModel]="p().anchoMax" (ngModelChange)="cambiar('anchoMax', $event)"></div>
            <div class="campo"><label for="l-m">Borde</label><input id="l-m" type="number" inputmode="decimal" step="0.5" min="0.5" [ngModel]="p().margen" (ngModelChange)="cambiar('margen', $event)"></div>
          </div>
          <div class="mt-3 flex flex-wrap items-end gap-3">
            <div class="chips" role="group" aria-label="Argolla">
              <button class="chip" [class.on]="p().argolla === 'izquierda'" (click)="cambiar('argolla', 'izquierda')">Argolla a un lado</button>
              <button class="chip" [class.on]="p().argolla === 'arriba'" (click)="cambiar('argolla', 'arriba')">Arriba</button>
              <button class="chip" [class.on]="p().argolla === 'ninguna'" (click)="cambiar('argolla', 'ninguna')">Sin argolla</button>
            </div>
            @if (p().argolla !== 'ninguna') {
              <div class="campo w-28"><label for="l-h">Agujero</label><input id="l-h" type="number" inputmode="decimal" step="0.5" min="2" [ngModel]="p().agujero" (ngModelChange)="cambiar('agujero', $event)"></div>
            }
          </div>
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Material</h3>
          <div class="campos">
            <div class="campo todo"><label for="l-mt">Material</label>
              <select id="l-mt" [ngModel]="p().material" (ngModelChange)="material($event)">
                @for (m of materiales; track m.id) { <option [value]="m.id">{{ m.nombre }}</option> }
              </select>
            </div>
            <div class="campo"><label for="l-g">Grosor (mm)</label><input id="l-g" type="number" inputmode="decimal" step="0.5" min="1" [ngModel]="p().grosor" (ngModelChange)="cambiar('grosor', $event)"></div>
            @if (p().estilo === 'capas') {
              <div class="campo"><label for="l-gl">Grosor letras (mm)</label><input id="l-gl" type="number" inputmode="decimal" step="0.5" min="1" [ngModel]="p().grosorLetras" (ngModelChange)="cambiar('grosorLetras', $event)"></div>
            }
            <div class="campo"><label for="l-k">Kerf (mm)</label><input id="l-k" type="number" inputmode="decimal" step="0.01" min="0" max="1" [ngModel]="p().kerf" (ngModelChange)="cambiar('kerf', $event)"></div>
          </div>
        </div>

        <div>
          <h3 class="mb-2.5 text-sm">Hoja para cortar</h3>
          <div class="campos">
            <div class="campo"><label for="l-hj">Medida de la hoja</label>
              <select id="l-hj" [ngModel]="hojaSel()" (ngModelChange)="hoja($event)">
                @for (h of hojas; track h.nombre; let i = $index) { <option [ngValue]="i">{{ h.nombre }}</option> }
                <option [ngValue]="-1">Otra medida</option>
              </select>
            </div>
            <div class="campo"><label for="l-se">Separación (mm)</label><input id="l-se" type="number" inputmode="decimal" step="0.5" min="0" [ngModel]="p().separacion" (ngModelChange)="cambiar('separacion', $event)"></div>
            @if (hojaSel() === -1) {
              <div class="campo"><label for="l-hw">Ancho (mm)</label><input id="l-hw" type="number" inputmode="decimal" [ngModel]="p().hojaAncho" (ngModelChange)="cambiar('hojaAncho', $event)"></div>
              <div class="campo"><label for="l-hh">Alto (mm)</label><input id="l-hh" type="number" inputmode="decimal" [ngModel]="p().hojaAlto" (ngModelChange)="cambiar('hojaAlto', $event)"></div>
            }
          </div>
        </div>
      </section>

      <section class="tarjeta flex flex-col gap-4 p-4 sm:p-5 lg:order-3" aria-label="Acomodo en la hoja">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3>Acomodo en la hoja</h3>
            <p class="text-sm text-tenue">{{ a().hojas.length === 1 ? '1 hoja' : a().hojas.length + ' hojas' }} de {{ p().hojaAncho }} × {{ p().hojaAlto }} mm · aprovechas {{ (a().aprovechamiento * 100).toFixed(0) }}% del material</p>
          </div>
          @if (a().hojas.length > 1) {
            <div class="chips" role="group" aria-label="Hoja">
              @for (h of a().hojas; track $index) { <button class="chip" [class.on]="hojaVista() === $index" (click)="hojaVista.set($index)">{{ nombreHoja($index) }}</button> }
            </div>
          }
        </div>
        @for (x of r().avisos; track x) {
          <p class="flex items-start gap-2 rounded-xl bg-warn-suave px-3.5 py-2.5 text-sm text-warn"><app-icono class="mt-0.5" nombre="alerta" />{{ x }}</p>
        }
        @if (a().noCaben.length) {
          <p class="flex items-start gap-2 rounded-xl bg-warn-suave px-3.5 py-2.5 text-sm text-warn"><app-icono class="mt-0.5" nombre="alerta" />{{ a().noCaben.length }} piezas no caben en esta hoja.</p>
        }
        @if (vistaHoja(); as v) {
          <div class="overflow-hidden rounded-xl border border-linea bg-superficie-2 p-2 [&_.hoja]:fill-superficie [&_.hoja]:stroke-linea [&_.hoja]:[stroke-width:1] [&_.piezas]:fill-acento-suave [&_.piezas]:stroke-acento-2 [&_.piezas]:[stroke-width:.5] [&_.grabado]:fill-tinta [&_.marcado]:stroke-[#2f6fd6] [&_.marcado]:[stroke-width:.35] [&_svg]:block [&_svg]:h-auto [&_svg]:max-h-[360px] [&_svg]:w-full"
            [innerHTML]="v" role="img" [attr.aria-label]="'Piezas acomodadas en la hoja ' + (hojaVista() + 1)"></div>
        }
        <div class="flex flex-col gap-3 rounded-xl bg-superficie-2 p-3.5 sm:flex-row sm:items-center">
          <div class="flex-1">
            <div class="chips" role="group" aria-label="Formato">
              <button class="chip" [class.on]="formato() === 'svg'" (click)="formato.set('svg')">SVG</button>
              <button class="chip" [class.on]="formato() === 'dxf'" (click)="formato.set('dxf')">DXF</button>
            </div>
            <p class="mt-1.5 text-xs text-tenue">En milímetros. Rojo es corte{{ p().estilo === 'grabado' ? ' y negro es grabado' : '' }}{{ p().estilo === 'capas' && p().unir ? ', azul es marcado (guía, con poca potencia)' : '' }}.{{ p().estilo !== 'grabado' ? ' Bases y letras van en archivos separados.' : '' }}</p>
          </div>
          <button class="btn pri min-h-11 px-5" (click)="descargar()" [disabled]="!!r().errores.length || !a().hojas.length">
            <app-icono nombre="descargar" />Descargar {{ a().hojas.length > 1 ? a().hojas.length + ' archivos' : 'archivo' }}
          </button>
        </div>
        @if (p().estilo !== 'grabado') {
          <details class="group rounded-xl border border-linea px-3.5 py-2.5">
            <summary class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">Cómo armarlos fácil<app-icono class="text-tenue transition-transform group-open:rotate-180" nombre="abajo" /></summary>
            <ul class="mt-2 grid gap-1.5 text-sm text-tenue">
              @if (p().estilo === 'capas') {
                <li>• Corta la capa azul (marcado) con poca potencia o mucha velocidad: es la guía de dónde va cada nombre y queda tapada al pegarlo.</li>
                <li>• Antes de cortar las letras, pon adhesivo en hoja (tipo 3M 468MP) por detrás del material; después solo despegas y pegas.</li>
                <li>• Si no tienes adhesivo, levanta el nombre con cinta de transferencia o masking, pon pegamento y colócalo sobre la guía.</li>
              } @else {
                <li>• El fondo y el marco van en el mismo material; las letras, del mismo grosor, en otro color.</li>
                <li>• Pega el marco sobre el fondo y mete las letras a presión. Los centros de las letras (de la o, la a…) salen del marco: regrésalos a su lugar.</li>
                <li>• Si entran muy flojas, baja el kerf; si no entran, súbelo de 0.02 en 0.02 mm.</li>
              }
            </ul>
          </details>
        }
        <ng-content select="[bajo-descarga]" />
      </section>
    </div>
  `,
})
export class GeneradorLlaveros implements OnInit {
  private san = inject(DomSanitizer);
  antesDeDescargar = input<((formato: 'svg' | 'dxf') => Promise<boolean>) | null>(null);
  descargado = output<{ formato: 'svg' | 'dxf'; archivos: number }>();
  cambio = output<ParamsLlavero>();
  visor = viewChild<VisorLlavero>('visor');

  fuentes = FUENTES;
  formas = FORMAS;
  materiales = MATERIALES_LLAVERO;
  colores = COLORES_LETRAS;
  hojas = HOJAS_LLAVERO;
  max = MAX_NOMBRES;

  p = signal<ParamsLlavero>(leer() ?? PARAMS_LLAVERO);
  fuente = signal<Font | null>(null);
  indice = signal(0);
  formato = signal<'svg' | 'dxf'>('svg');
  hojaVista = signal(0);
  private forzarOtra = signal(false);

  r = computed(() => generarLlaveros(this.fuente(), this.p()));
  a = computed(() => {
    const p = this.p();
    return acomodarLlaveros(this.r().piezas, +p.hojaAncho || 0, +p.hojaAlto || 0, Math.max(0, +p.separacion || 0));
  });
  actual = computed((): Llavero | null => { const l = this.r().llaveros; return l[Math.min(this.indice(), l.length - 1)] ?? null; });
  muestra = computed(() => listaNombres(this.p())[0]?.slice(0, 12) || 'Sofía');
  corteM = computed(() => (this.r().piezas.reduce((s, x) => s + x.perimetro, 0) / 1000).toFixed(2));
  hojaSel = computed(() => {
    const p = this.p();
    if (this.forzarOtra()) return -1;
    return HOJAS_LLAVERO.findIndex((h) => h.ancho === +p.hojaAncho && h.alto === +p.hojaAlto);
  });
  vistaHoja = computed(() => {
    const a = this.a(), i = Math.min(this.hojaVista(), a.hojas.length - 1);
    return i >= 0 ? this.san.bypassSecurityTrustHtml(svgLlaveros(a, i, true)) : null;
  });

  constructor() {
    FUENTES.forEach((f) => fuenteCss(f.id));
    effect(() => {
      const id = this.p().fuente;
      cargarFuente(id).then((f) => { if (this.p().fuente === id) this.fuente.set(f); }, () => {});
    });
  }

  ngOnInit() { this.cambio.emit(this.p()); }

  cargar(p: Partial<ParamsLlavero>) {
    this.p.set({ ...PARAMS_LLAVERO, ...p });
    this.indice.set(0);
    this.hojaVista.set(0);
    this.guardarLocal();
  }

  dibujo(f: FormaLlavero) { return this.san.bypassSecurityTrustHtml(FORMAS.find((x) => x.id === f)!.dibujo); }

  cambiar<K extends keyof ParamsLlavero>(k: K, v: ParamsLlavero[K]) {
    this.p.update((x) => ({ ...x, [k]: typeof x[k] === 'number' ? Math.max(0, Number(v) || 0) : v }));
    this.hojaVista.set(0);
    this.guardarLocal();
  }

  material(id: string) {
    const m = MATERIALES_LLAVERO.find((x) => x.id === id);
    this.p.update((x) => ({ ...x, material: id, ...(m && id !== 'otro' ? { grosor: m.grosor, kerf: m.kerf } : {}) }));
    this.guardarLocal();
  }

  hoja(i: number) {
    if (i < 0) { this.forzarOtra.set(true); return; }
    const h = HOJAS_LLAVERO[i];
    this.forzarOtra.set(false);
    this.p.update((x) => ({ ...x, hojaAncho: h.ancho, hojaAlto: h.alto }));
    this.hojaVista.set(0);
    this.guardarLocal();
  }

  mover(d: number) {
    const n = this.r().llaveros.length;
    if (n) this.indice.update((i) => (Math.min(i, n - 1) + d + n) % n);
  }

  nombreHoja(i: number) {
    const a = this.a(), h = a.hojas[i];
    const n = a.hojas.slice(0, i + 1).filter((x) => x.grupo === h.grupo).length;
    return this.p().estilo !== 'grabado' ? `${h.grupo === 'base' ? 'Bases' : 'Letras'} ${n}` : `Hoja ${n}`;
  }

  textoEstilo() {
    switch (this.p().estilo) {
      case 'capas': return 'Dos piezas: la base y las letras, que se pegan encima (pueden ser de otro color o material).';
      case 'embutido': return 'Tres piezas: fondo, marco con el nombre calado y letras que entran al ras. Doble grosor, sin alinear nada.';
      default: return 'Una pieza: las letras se graban y la silueta se corta.';
    }
  }

  descripcion() { return descripcionLlaveros(this.p(), this.r()); }

  private guardarLocal() {
    this.cambio.emit(this.p());
    try { localStorage.setItem(CLAVE, JSON.stringify(this.p())); } catch { /* sin almacenamiento */ }
  }

  async descargar() {
    const formato = this.formato();
    const permiso = this.antesDeDescargar();
    if (permiso && !(await permiso(formato))) return;
    const a = this.a(), p = this.p();
    a.hojas.forEach((_, i) => {
      const txt = formato === 'svg' ? svgLlaveros(a, i) : dxfLlaveros(a, i);
      const parte = this.nombreHoja(i).toLowerCase().replace(/\s+/g, '-');
      const nombre = `llaveros-${p.fuente}-${p.forma}-${parte}.${formato}`;
      setTimeout(() => bajar(txt, formato === 'svg' ? 'image/svg+xml' : 'application/dxf', nombre), i * 350);
    });
    this.descargado.emit({ formato, archivos: a.hojas.length });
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
