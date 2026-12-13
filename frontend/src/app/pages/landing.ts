import { Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Logo } from '../ui/logo';
import { Icono } from '../ui/icono';
import { SelectorTema } from '../ui/selector-tema';
import { Hoja } from '../ui/hoja';
import { DemoCotizacion, DemoEnlace, DemoSugerencia } from '../ui/demos-landing';
import { AvisoService } from '../core/aviso.service';
import { Api } from '../core/api.service';
import { PublicoService } from '../core/publico.service';
import { dinero } from '../core/formato';
import { Plan } from '../core/modelos';
import { EntradaSimulador, simular } from '../core/simulador';
import { DomSanitizer } from '@angular/platform-browser';
import { acomodar, generarCaja, PARAMS_INICIALES, svgHoja } from '../core/cajas';

function hojaEjemplo() {
  const r = generarCaja({ ...PARAMS_INICIALES, tipo: 'tapa', unidad: 'cm', ancho: 18, fondo: 12, alto: 9, altoTapa: 3, hojaAncho: 48, hojaAlto: 24 });
  return svgHoja(acomodar(r.piezas, 480, 240, 4), 0, true);
}

interface Preset { nombre: string; valores: Partial<EntradaSimulador> }

const LASER: Preset[] = [
  { nombre: 'MDF 3 mm (60×40 cm)', valores: { costoHoja: 45, anchoHoja: 60, altoHoja: 40 } },
  { nombre: 'Acrílico 3 mm (60×40 cm)', valores: { costoHoja: 210, anchoHoja: 60, altoHoja: 40 } },
  { nombre: 'Triplay 3 mm (60×40 cm)', valores: { costoHoja: 38, anchoHoja: 60, altoHoja: 40 } },
  { nombre: 'Piel sintética (50×30 cm)', valores: { costoHoja: 60, anchoHoja: 50, altoHoja: 30 } },
];
const SUBLI: Preset[] = [
  { nombre: 'Taza blanca 11 oz', valores: { costoBase: 28, costoPapel: 2.5, minutos: 4 } },
  { nombre: 'Playera poliéster', valores: { costoBase: 55, costoPapel: 5, minutos: 3 } },
  { nombre: 'Termo de acero 600 ml', valores: { costoBase: 90, costoPapel: 2.5, minutos: 5 } },
  { nombre: 'Mousepad', valores: { costoBase: 25, costoPapel: 2.5, minutos: 2 } },
];

@Component({
  selector: 'app-landing',
  imports: [FormsModule, RouterLink, Logo, Icono, SelectorTema, Hoja, DemoEnlace, DemoCotizacion, DemoSugerencia],
  template: `
    <header class="sticky top-0 z-30 border-b border-linea bg-superficie/90 py-2.5 backdrop-blur">
      <div class="mx-auto max-w-[1200px] margen-x fila entre">
        <a class="no-underline" routerLink="/" aria-label="Grabix, inicio"><app-logo [tamano]="30" /></a>
        <nav class="hidden items-center gap-0.5 text-[.9rem] font-medium xl:flex">
          @for (n of navegacion; track n.id) { <a [href]="'#' + n.id" class="rounded-lg px-3 py-1.5 text-tinta no-underline hover:bg-superficie-2">{{ n.texto }}</a> }
        </nav>
        <div class="flex items-center gap-1.5">
          <app-selector-tema />
          <a routerLink="/entrar" class="btn sm max-[400px]:hidden">Entrar</a>
          <a routerLink="/registro" class="btn sm pri">Prueba gratis</a>
        </div>
      </div>
    </header>

    <!-- Hero -->
    <section class="relative overflow-hidden bg-linear-to-b from-marca-suave to-fondo pt-10 pb-12 sm:pt-14 lg:pt-20 lg:pb-20">
      <div class="mx-auto grid max-w-[1200px] items-center gap-10 margen-x lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
        <div class="flex flex-col items-start gap-5 max-lg:items-center max-lg:text-center">
          <h1 class="text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] tracking-[-.035em]">Tu taller organizado, de la cotización a la entrega</h1>
          <p class="max-w-[52ch] text-[1.05rem] text-tenue sm:text-[1.12rem]">Cotiza con tus costos reales, manda a tu cliente un enlace donde acepta, aprueba su diseño y sigue su pedido, y cobra sin perder la cuenta.</p>
          <ul class="flex flex-wrap gap-x-4 gap-y-1.5 text-[.92rem] font-medium max-lg:justify-center">
            @for (x of destacados; track x) { <li class="flex items-center gap-1.5"><app-icono class="text-acento-2" nombre="ok" />{{ x }}</li> }
          </ul>
          <div class="flex w-full flex-col gap-2.5 min-[480px]:w-auto min-[480px]:flex-row">
            <a routerLink="/registro" class="btn pri min-h-12 px-6 text-[1rem]">Prueba {{ diasPrueba() }} días gratis</a>
            <a href="#simulador" class="btn min-h-12 px-6 text-[1rem]"><app-icono class="text-acento-2" nombre="rayo" />Prueba el cotizador</a>
          </div>
        </div>
        <div class="w-full overflow-hidden rounded-2xl border border-linea bg-fondo shadow-caja" aria-label="Vista de ejemplo del panel de Grabix" role="img">
          <div class="flex items-center gap-1.5 border-b border-linea bg-superficie px-4 py-2.5" aria-hidden="true">
            <span class="size-2.5 rounded-full bg-bad/60"></span><span class="size-2.5 rounded-full bg-warn/60"></span><span class="size-2.5 rounded-full bg-ok/60"></span>
            <span class="ml-3 truncate rounded-md bg-superficie-2 px-3 py-0.5 text-[.75rem] text-tenue">grabix · Inicio · Datos de ejemplo</span>
          </div>
          <div class="grid grid-cols-[48px_1fr] xl:grid-cols-[150px_1fr]" aria-hidden="true">
            <div class="flex flex-col gap-1 border-r border-linea bg-superficie p-2.5">
              @for (m of menuDemo; track m.t; let i = $index) {
                <span class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[.82rem]" [class]="i === 0 ? 'bg-marca-suave text-marca font-semibold' : 'text-tenue'"><app-icono [nombre]="m.i" /><span class="max-xl:hidden">{{ m.t }}</span></span>
              }
            </div>
            <div class="flex min-w-0 flex-col gap-3 p-3 sm:p-5">
              <div class="grid grid-cols-2 gap-2.5">
                @for (k of kpisDemo; track k.l; let i = $index) {
                  <div class="rounded-xl border px-3 py-2.5" [class]="i === 0 ? 'border-[#002150] bg-[#002150] text-white' : 'border-linea bg-superficie'">
                    <p class="text-[.65rem] font-bold tracking-[.07em] uppercase opacity-75">{{ k.l }}</p>
                    <p class="num mt-0.5 text-[1.05rem]">{{ k.v }}</p>
                  </div>
                }
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-linea bg-superficie p-3.5">
                  <p class="mb-3 text-[.85rem] font-bold">Ventas y ganancia</p>
                  <div class="flex h-28 items-end gap-1.5">
                    @for (b of barrasDemo; track $index) {
                      <div class="flex h-full flex-1 items-end gap-0.5"><span class="flex-1 rounded-t-sm bg-marca" [style.height.%]="b[0]"></span><span class="flex-1 rounded-t-sm bg-acento" [style.height.%]="b[1]"></span></div>
                    }
                  </div>
                </div>
                <div class="rounded-xl border border-linea bg-superficie p-3.5">
                  <p class="mb-2 text-[.85rem] font-bold">Por entregar</p>
                  @for (p of pedidosDemo; track p.c) {
                    <div class="flex items-center justify-between gap-2 border-t border-linea py-2 text-[.8rem] first-of-type:border-t-0">
                      <span class="min-w-0 truncate">{{ p.c }}</span><span class="pill" [class]="p.e === 'Listo' ? 'ok' : 'warn'">{{ p.e }}</span>
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Enlace del cliente -->
    <section class="scroll-mt-16 bg-superficie-2 py-14 lg:py-20" id="cliente">
      <div class="mx-auto max-w-[1200px] margen-x">
        <div class="mx-auto mb-10 max-w-[640px] text-center">
          <span class="pill sec">Nuevo</span>
          <h2 class="mt-3 text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight tracking-[-.03em]">Tu cliente sigue su pedido desde un enlace</h2>
          <p class="mt-3 text-[1.05rem] text-tenue">Se lo mandas por WhatsApp. No descarga nada ni crea cuenta, y tú dejas de contestar “¿ya está mi pedido?”.</p>
        </div>
        <app-demo-enlace />
      </div>
    </section>

    <!-- Cotizador -->
    <section class="scroll-mt-16 py-14 lg:py-20" id="simulador">
      <div class="mx-auto max-w-[1200px] margen-x">
        <div class="mx-auto max-w-[640px] text-center">
          <h2 class="mt-2 text-[clamp(1.5rem,3vw,2.1rem)] leading-tight">Así cotiza Grabix: rápido y con tus costos reales</h2>
          <p class="mt-3 text-tenue">Elige un material, ajusta medidas y minutos, y obtén un precio que cubre material, máquina y la ganancia que tú decides. Puedes mandarlo a tu cliente por WhatsApp en ese momento.</p>
        </div>

        <div class="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div class="tarjeta relative flex flex-col gap-4 p-[18px] sm:p-6">
            @if (agotado()) {
              <button type="button" class="absolute inset-0 z-20 flex cursor-pointer items-end justify-center rounded-[inherit] bg-superficie/40 p-4 backdrop-blur-[1.5px]" (click)="limite.set(true)" aria-label="Seguir cotizando">
                <span class="btn pri min-h-11 shadow-caja">Seguir cotizando con tu cuenta gratis</span>
              </button>
            }
            <fieldset class="contents" [disabled]="agotado()">
            <div class="chips" role="group" aria-label="Tipo de trabajo">
              <button class="chip" [class.on]="e().tipo === 'laser'" (click)="tipo('laser')">Corte / grabado láser</button>
              <button class="chip" [class.on]="e().tipo === 'sublimacion'" (click)="tipo('sublimacion')">Sublimación</button>
            </div>
          <div class="campos">
              <div class="campo todo">
                <label for="s-mat">{{ e().tipo === 'laser' ? 'Material' : 'Producto base' }}</label>
                <select id="s-mat" [ngModel]="preset()" (ngModelChange)="usarPreset($event)">
                  @for (p of presets(); track p.nombre; let i = $index) { <option [ngValue]="i">{{ p.nombre }}</option> }
                </select>
              </div>
              @if (e().tipo === 'laser') {
                <div class="campo"><label for="s-a">Ancho de la pieza (cm)</label><input id="s-a" type="number" inputmode="decimal" [ngModel]="e().anchoPieza" (ngModelChange)="set('anchoPieza', $event)"></div>
                <div class="campo"><label for="s-h">Alto de la pieza (cm)</label><input id="s-h" type="number" inputmode="decimal" [ngModel]="e().altoPieza" (ngModelChange)="set('altoPieza', $event)"></div>
                <div class="campo"><label for="s-ch">Costo de la lámina</label><input id="s-ch" type="number" inputmode="decimal" [ngModel]="e().costoHoja" (ngModelChange)="set('costoHoja', $event)"></div>
                <div class="campo"><label for="s-m">Minutos por pieza</label><input id="s-m" type="number" inputmode="decimal" [ngModel]="e().minutos" (ngModelChange)="set('minutos', $event)"></div>
              } @else {
                <div class="campo"><label for="s-cb">Costo de la pieza base</label><input id="s-cb" type="number" inputmode="decimal" [ngModel]="e().costoBase" (ngModelChange)="set('costoBase', $event)"></div>
                <div class="campo"><label for="s-cp">Papel y tinta por pieza</label><input id="s-cp" type="number" inputmode="decimal" [ngModel]="e().costoPapel" (ngModelChange)="set('costoPapel', $event)"></div>
                <div class="campo"><label for="s-mp">Minutos por pieza</label><input id="s-mp" type="number" inputmode="decimal" [ngModel]="e().minutos" (ngModelChange)="set('minutos', $event)"></div>
                <div class="campo"><label for="s-ex">Empaque u otros</label><input id="s-ex" type="number" inputmode="decimal" [ngModel]="e().extra" (ngModelChange)="set('extra', $event)"></div>
              }
              <div class="campo"><label for="s-q">Cantidad</label><input id="s-q" type="number" inputmode="numeric" [ngModel]="e().cantidad" (ngModelChange)="set('cantidad', $event)"></div>
              <div class="campo"><label for="s-d">Diseño (cobro único)</label><input id="s-d" type="number" inputmode="decimal" [ngModel]="e().diseno" (ngModelChange)="set('diseno', $event)"></div>
              <div class="campo"><label for="s-t">Costo por minuto</label><input id="s-t" type="number" inputmode="decimal" [ngModel]="e().tarifaMinuto" (ngModelChange)="set('tarifaMinuto', $event)"></div>
              <div class="campo"><label for="s-mg">Margen de ganancia: {{ e().margen }}%</label><input id="s-mg" type="range" min="20" max="80" step="5" [ngModel]="e().margen" (ngModelChange)="set('margen', $event)"></div>
              <div class="campo todo"><label for="s-hoy">Tu precio actual por pieza <span class="font-normal">(opcional, para comparar)</span></label>
                <input id="s-hoy" type="number" inputmode="decimal" placeholder="Ej. 18" [ngModel]="hoy() || null" (ngModelChange)="hoy.set(+$event || 0)"></div>
            </div>
            </fieldset>
            <a href="#resultado" class="sticky bottom-3 z-10 -mx-1 flex items-center justify-between gap-3 rounded-xl bg-[#002150] px-4 py-3 text-white no-underline shadow-caja lg:hidden">
              <span class="text-[.85rem] text-white/75">Precio por pieza<br><b class="num text-[1.35rem] text-white">{{ $(r().precioPieza) }}</b></span>
              <span class="text-[.85rem] font-semibold">Ver detalle ↓</span>
            </a>
          </div>

          <aside class="tarjeta flex scroll-mt-20 flex-col gap-4 p-[18px] shadow-caja sm:p-6 lg:sticky lg:top-20" id="resultado" aria-live="polite">
            <div>
              <span class="text-[.85rem] text-tenue">Precio sugerido por pieza</span>
              <p class="num text-[2.6rem] leading-[1.1] font-semibold text-marca">{{ $(r().precioPieza) }}</p>
              <p class="text-[.9rem] text-tenue">Total del pedido: <b class="num text-tinta">{{ $(r().precioTotal) }}</b></p>
            </div>
            <div class="rounded-xl bg-superficie-2 p-3.5">
            <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-[3px] text-[.88rem] [&_dd]:text-right [&_dt]:text-tenue">
                @if (e().tipo === 'laser') {
                  <dt>Piezas por lámina</dt><dd class="num">{{ r().piezasPorHoja || 'No cabe' }}</dd>
                  <dt>Láminas necesarias</dt><dd class="num">{{ r().hojas }}</dd>
                }
                <dt>Material</dt><dd class="num">{{ $(r().material) }}</dd>
                <dt>Tiempo de máquina</dt><dd class="num">{{ $(r().maquina) }}</dd>
                <dt>Costo por pieza</dt><dd class="num">{{ $(r().costoPieza) }}</dd>
                <dt>Tu ganancia</dt><dd class="num font-semibold text-ok">{{ $(r().ganancia) }}</dd>
              </dl>
            </div>
          @if (diagnostico(); as d) {
              <div class="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[.92rem]" role="status"
                [class]="d.tipo === 'bad' ? 'bg-warn-suave text-warn' : d.tipo === 'warn' ? 'bg-marca-suave text-marca' : 'bg-ok-suave text-ok'">
                <app-icono class="mt-0.5 text-[1.1rem]" [nombre]="d.tipo === 'ok' ? 'ok' : d.tipo === 'warn' ? 'info' : 'alerta'" />
                <span><b class="font-bold">{{ d.titulo }}</b> {{ d.texto }}</span>
              </div>
            }
            <div class="grid gap-2 min-[480px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <a class="btn wa min-h-11" [href]="whatsapp()" target="_blank" rel="noopener" (click)="compartir($event)"><app-icono nombre="wa" />Enviar por WhatsApp</a>
              <button class="btn min-h-11" (click)="copiar()">{{ copiado() ? '¡Copiada!' : 'Copiar cotización' }}</button>
            </div>
            <div class="flex flex-col gap-2.5 border-t border-dashed border-linea pt-4">
              @if (cupo(); as c) {
                <p class="chico font-semibold" [class]="c.restantes ? 'text-marca' : 'text-warn'">
                  {{ c.restantes ? (c.restantes === 1 ? 'Te queda 1 cotización gratis.' : 'Te quedan ' + c.restantes + ' cotizaciones gratis.') : 'Ya usaste tus ' + c.limite + ' cotizaciones gratis.' }}
                  <span class="font-normal text-tenue">Con tu cuenta cotizas sin límite.</span>
                </p>
              }
              <p class="tenue chico">En Grabix cada cotización se guarda con folio, se convierte en PDF con tu logo y pasa a producción cuando el cliente acepta.</p>
              <a routerLink="/registro" class="btn sec min-h-11">Crear cuenta gratis</a>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <!-- Aplicaciones -->
    <section class="scroll-mt-16 bg-superficie-2 py-14 lg:py-20" id="aplicaciones">
      <div class="mx-auto max-w-[1200px] margen-x">
        <div class="mx-auto mb-9 max-w-[660px] text-center">
          <h2 class="text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight tracking-[-.03em]">Aplicaciones para tu taller</h2>
          <p class="mt-3 text-[1.05rem] text-tenue">Herramientas que te ahorran horas de diseño. Pruébalas gratis desde aquí y, con tu cuenta, dile a la IA qué necesitas, descarga sin límite y conviértelo en cotización.</p>
        </div>
        <div class="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <a routerLink="/aplicaciones/cajas" class="group tarjeta flex flex-col overflow-hidden text-tinta no-underline shadow-caja transition-transform hover:-translate-y-0.5">
            <div class="relative overflow-hidden bg-[#002150] px-4 pt-6 pb-5 sm:px-7 sm:pt-8">
              <div class="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-[#67be28] opacity-20 blur-3xl" aria-hidden="true"></div>
              <div class="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-[#7aa7ff] opacity-15 blur-3xl" aria-hidden="true"></div>
              <div class="relative grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-3 sm:gap-5">
                <img src="aplicaciones/caja-cajon.webp" width="780" height="624" loading="lazy" class="h-auto w-full drop-shadow-[0_18px_24px_rgba(0,0,0,.45)] transition-transform duration-300 group-hover:-translate-y-1" alt="Mueble con cajón de MDF armado con uniones dentadas">
                <div class="flex flex-col gap-3">
                  <img src="aplicaciones/caja-tapa.webp" width="665" height="565" loading="lazy" class="mx-auto h-auto w-[86%] drop-shadow-[0_14px_18px_rgba(0,0,0,.45)]" alt="Caja con tapa de MDF">
                  <img src="aplicaciones/caja-divisiones.webp" width="626" height="436" loading="lazy" class="h-auto w-full drop-shadow-[0_14px_18px_rgba(0,0,0,.45)]" alt="Caja con divisiones de MDF">
                </div>
              </div>
              <div class="relative mt-4 flex items-center gap-3 rounded-xl bg-white/8 p-2.5 pr-4 backdrop-blur-sm">
                <div class="w-[42%] max-w-[190px] flex-none overflow-hidden rounded-md bg-[#f3e6d3] p-1 [&_.hoja]:fill-[#e9d4b4] [&_.hoja]:stroke-none [&_.piezas]:fill-[#d9bb8f] [&_.piezas]:stroke-[#3f7a16] [&_.piezas]:[stroke-width:2] [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                  [innerHTML]="hojaDemo" aria-hidden="true"></div>
                <p class="text-[.85rem] leading-snug text-white/85"><b class="text-white">Piezas acomodadas en la hoja</b><br>Archivo SVG o DXF listo para tu láser</p>
              </div>
            </div>
            <div class="flex flex-1 flex-col gap-3 p-5 sm:p-7">
              <div class="flex flex-wrap items-center gap-2"><h3 class="text-[1.25rem]">Generador de cajas</h3><span class="pill sec">Gratis</span></div>
              <p class="text-tenue">Escribe las medidas y el grosor de tu material, y descarga las piezas con sus uniones dentadas, acomodadas en la hoja y listas para cortar.</p>
              <ul class="grid gap-2 text-[.94rem] sm:grid-cols-2">
                @for (x of cajasPuntos; track x) { <li class="flex items-start gap-2"><app-icono class="mt-0.5 text-acento-2" nombre="ok" />{{ x }}</li> }
              </ul>
              <span class="btn pri mt-auto min-h-11 self-start px-5 group-hover:bg-marca-2"><app-icono nombre="cajas" />Diseñar una caja gratis</span>
            </div>
          </a>
          <div class="flex flex-col gap-4">
            <a routerLink="/aplicaciones/llaveros" class="group tarjeta flex flex-col overflow-hidden text-tinta no-underline shadow-caja transition-transform hover:-translate-y-0.5 sm:flex-row lg:flex-1 lg:flex-col">
              <div class="relative flex flex-1 items-center justify-center overflow-hidden bg-[#002150] p-5 sm:w-[44%] lg:w-auto">
                <div class="pointer-events-none absolute -right-10 -bottom-12 size-40 rounded-full bg-[#67be28] opacity-25 blur-3xl" aria-hidden="true"></div>
                <img src="aplicaciones/llaveros.webp" width="640" height="380" loading="lazy" class="relative h-auto w-full max-w-[400px] drop-shadow-[0_14px_18px_rgba(0,0,0,.45)] transition-transform duration-300 group-hover:-translate-y-1" alt="Llaveros de nombre de MDF con letras encima">
              </div>
              <div class="flex flex-1 flex-col gap-2 p-5">
                <div class="flex flex-wrap items-center gap-2"><h3>Llaveros de nombre</h3><span class="pill sec">Gratis</span></div>
                <p class="text-[.94rem] text-tenue">Pega la lista de nombres o dile a la IA el pedido, elige letra y forma, y descarga todas las piezas acomodadas.</p>
                <span class="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-marca">Diseñar llaveros<app-icono nombre="der" /></span>
              </div>
            </a>
            <a routerLink="/aplicaciones/acomodo" class="group tarjeta flex flex-col gap-4 p-4 text-tinta no-underline shadow-caja transition-transform hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-5">
              <div class="w-full flex-none sm:w-[40%] sm:max-w-[190px] overflow-hidden rounded-lg bg-[#002150] p-2 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" [innerHTML]="acomodoDemo" aria-hidden="true"></div>
              <div class="flex min-w-0 flex-col gap-1.5">
                <div class="flex flex-wrap items-center gap-2"><h3>Acomodo de piezas en la hoja</h3><span class="pill sec">Gratis</span></div>
                <p class="text-[.94rem] text-tenue">Sube tus diseños SVG o DXF y ve cuántas hojas ocupas y cuánto material aprovechas.</p>
                <span class="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-marca">Acomodar mis piezas<app-icono nombre="der" /></span>
              </div>
            </a>
            <a routerLink="/aplicaciones/tazas" class="group tarjeta flex flex-col gap-4 p-4 text-tinta no-underline shadow-caja transition-transform hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-5">
              <div class="relative flex w-full flex-none items-center justify-center overflow-hidden rounded-lg bg-[#002150] p-2 sm:w-[40%] sm:max-w-[190px]">
                <img src="aplicaciones/tazas.webp" width="480" height="400" loading="lazy" class="h-auto w-full max-w-[220px] drop-shadow-[0_10px_14px_rgba(0,0,0,.45)]" alt="Taza sublimada con un diseño en vista 3D">
              </div>
              <div class="flex min-w-0 flex-col gap-1.5">
                <div class="flex flex-wrap items-center gap-2"><h3>Simulador de tazas sublimadas</h3><span class="pill sec">Gratis</span></div>
                <p class="text-[.94rem] text-tenue">Mira tu diseño puesto en la taza y revisa que no quede manchado en el asa ni en las orillas, en plancha u horno.</p>
                <span class="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-marca">Probar mi diseño<app-icono nombre="der" /></span>
              </div>
            </a>
            @for (x of proximas; track x.t) {
              <article class="tarjeta flex gap-3.5 p-5">
                <span class="flex size-10 flex-none items-center justify-center rounded-xl bg-marca-suave text-[1.2rem] text-marca"><app-icono [nombre]="x.i" /></span>
                <div>
                  <div class="flex flex-wrap items-center gap-2"><h3>{{ x.t }}</h3><span class="pill mut">Muy pronto</span></div>
                  <p class="mt-1 text-[.94rem] text-tenue">{{ x.d }}</p>
                </div>
              </article>
            }
          </div>
        </div>
        <div class="mt-4 grid items-center gap-5 rounded-2xl border border-linea bg-superficie p-5 shadow-caja sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <div class="flex items-center gap-2.5"><span class="flex size-10 items-center justify-center rounded-xl bg-marca-suave text-[1.2rem] text-marca"><app-icono nombre="chispa" /></span><h3 class="text-[1.2rem]">Dile qué necesitas y la IA lo diseña</h3></div>
            <p class="mt-2.5 text-tenue">Con tu cuenta escribes el pedido como se lo dirías a un compañero. La IA llena las medidas, los nombres y el material, y el generador dibuja las piezas para que encajen. Después lo cotizas en un toque.</p>
            <a routerLink="/registro" class="btn pri mt-4 min-h-11 px-5">Probar {{ diasPrueba() }} días gratis</a>
          </div>
          <div class="flex flex-col gap-2.5 text-[.93rem]">
            @for (x of ejemplosIa; track x.p) {
              <div class="flex flex-col gap-1.5 rounded-xl bg-superficie-2 p-3">
                <p class="max-w-[92%] self-end rounded-2xl rounded-br-md bg-marca px-3.5 py-2 text-sobre-marca">{{ x.p }}</p>
                <p class="flex max-w-[92%] items-start gap-2 rounded-2xl rounded-bl-md bg-superficie px-3.5 py-2"><app-icono nombre="ok" class="mt-0.5 text-acento-2" />{{ x.r }}</p>
              </div>
            }
          </div>
        </div>
      </div>
    </section>

    <!-- Cotizaciones con tu marca -->
    <section class="scroll-mt-16 overflow-hidden bg-superficie py-14 lg:py-20" id="marca">
      <div class="mx-auto grid max-w-[1200px] items-center gap-12 margen-x lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:gap-14">
        <div class="flex flex-col gap-5">
          <h2 class="text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight tracking-[-.03em]">Cotizaciones que venden por ti</h2>
          <p class="text-[1.05rem] text-tenue">Tu logo, fotos de cómo quedará el trabajo y tus datos de pago, en PDF y en el enlace.</p>
          <ul class="grid gap-3 sm:grid-cols-2">
            @for (x of marcaPuntos; track x.t) {
              <li class="flex gap-3">
                <span class="flex size-9 flex-none items-center justify-center rounded-xl bg-marca-suave text-[1.1rem] text-marca"><app-icono [nombre]="x.i" /></span>
                <div><b class="font-semibold">{{ x.t }}</b><p class="text-[.92rem] text-tenue">{{ x.d }}</p></div>
              </li>
            }
          </ul>
        </div>
        <app-demo-cotizacion />
      </div>
    </section>

    <!-- Sugerir con IA -->
    <section class="scroll-mt-16 overflow-hidden bg-superficie-2 py-14 lg:py-20" id="precios-ia">
      <div class="mx-auto grid max-w-[1200px] items-center gap-12 margen-x lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:gap-14">
        <app-demo-sugerencia class="max-lg:order-2 mx-auto w-full max-w-[540px]" />
        <div class="flex flex-col gap-5 max-lg:order-1">
          <span class="pill sec self-start">Nuevo</span>
          <h2 class="text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight tracking-[-.03em]">Escribe el nombre y la IA le pone precio</h2>
          <p class="text-[1.05rem] text-tenue">Al dar de alta un producto, servicio o insumo, la IA calcula con tus insumos, tu tarifa por minuto y tu margen. Tú revisas y guardas.</p>
          <ul class="grid gap-3 sm:grid-cols-2">
            @for (x of sugerenciaPuntos; track x.t) {
              <li class="flex gap-3">
                <span class="flex size-9 flex-none items-center justify-center rounded-xl bg-marca-suave text-[1.1rem] text-marca"><app-icono [nombre]="x.i" /></span>
                <div><b class="font-semibold">{{ x.t }}</b><p class="text-[.92rem] text-tenue">{{ x.d }}</p></div>
              </li>
            }
          </ul>
        </div>
      </div>
    </section>

    <!-- Asistente con IA -->
    <section class="scroll-mt-16 py-14 lg:py-20" id="asistente">
      <div class="mx-auto grid max-w-[1200px] items-center gap-10 margen-x lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
        <div class="flex flex-col gap-5">
          <h2 class="text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight tracking-[-.03em]">Pregúntale a tu taller y te responde al momento</h2>
          <p class="text-[1.05rem] text-tenue">Escríbele como le escribirías a tu encargado. El asistente consulta tus ventas, pedidos, inventario y clientes, y te dice cómo hacer cualquier cosa en Grabix, con el enlace directo a la pantalla.</p>
          <ul class="grid gap-3.5">
            @for (x of asistentePuntos; track x.t) {
              <li class="flex gap-3">
                <span class="flex size-9 flex-none items-center justify-center rounded-xl bg-marca-suave text-[1.1rem] text-marca"><app-icono [nombre]="x.i" /></span>
                <div><b class="font-semibold">{{ x.t }}</b><p class="text-[.94rem] text-tenue">{{ x.d }}</p></div>
              </li>
            }
          </ul>
          <a routerLink="/registro" class="btn pri min-h-12 self-start px-6">Pruébalo {{ diasPrueba() }} días gratis</a>
        </div>

        <div class="overflow-hidden rounded-2xl border border-linea bg-fondo shadow-caja" role="img" aria-label="Ejemplo de conversación con el asistente">
          <div class="flex items-center gap-3 border-b border-linea bg-superficie px-4 py-3" aria-hidden="true">
            <span class="flex size-9 items-center justify-center rounded-xl bg-[#002150] text-[1.1rem] text-[#8fd85a]"><app-icono nombre="chispa" /></span>
            <div class="flex-1"><p class="font-bold">Asistente</p><p class="text-[.76rem] text-tenue">Consulta datos de Matriz</p></div>
            <span class="pill mut">Ejemplo</span>
          </div>
          <div class="flex flex-col gap-3 p-4 text-[.92rem] sm:p-5" aria-hidden="true">
            <p class="max-w-[85%] self-end rounded-2xl rounded-br-md bg-marca px-3.5 py-2 text-sobre-marca">¿Qué tengo que entregar esta semana?</p>
            <div class="max-w-[92%] self-start rounded-2xl rounded-bl-md bg-superficie px-3.5 py-2.5 leading-relaxed">
              <p>En Matriz tienes <b>3 pedidos</b> por entregar:</p>
              <ul class="my-1.5 list-disc pl-5">
                <li><b class="text-marca">VTA-0041</b> · 120 llaveros MDF, jueves, saldo <b>$1,200.00</b></li>
                <li><b class="text-marca">VTA-0043</b> · 24 tazas sublimadas, viernes, pagado</li>
                <li><b class="text-marca">VTA-0044</b> · Letrero acrílico, sábado</li>
              </ul>
              <p>Ojo: del <b>MDF 3 mm</b> quedan 4 láminas y el mínimo es 10.</p>
            </div>
            <p class="max-w-[85%] self-end rounded-2xl rounded-br-md bg-marca px-3.5 py-2 text-sobre-marca">¿Cómo registro el pago de los llaveros?</p>
            <div class="max-w-[92%] self-start rounded-2xl rounded-bl-md bg-superficie px-3.5 py-2.5 leading-relaxed">
              <ol class="list-decimal pl-5"><li>Abre la venta <b class="text-marca">VTA-0041</b>.</li><li>Toca <b>Registrar pago</b> y escribe el monto.</li><li>Guarda y el saldo se actualiza solo.</li></ol>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Antes / con Grabix -->
    <section class="mx-auto max-w-[1200px] margen-x py-14" id="por-que">
      <h2 class="mx-auto mt-2 max-w-[24ch] text-center text-[clamp(1.5rem,3vw,2.1rem)] leading-tight">Menos tiempo en cuentas y mensajes, más tiempo produciendo</h2>
      <div class="mt-8 grid gap-4 md:grid-cols-2">
        <article class="tarjeta p-6">
          <h3 class="mb-3 text-tenue">Sin un sistema</h3>
          <ul class="grid gap-2.5">@for (x of antes; track x) { <li class="flex items-start gap-2.5"><span class="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full bg-bad-suave text-[.8rem] font-bold text-bad">×</span>{{ x }}</li> }</ul>
        </article>
        <article class="tarjeta border-2 border-acento p-6">
          <h3 class="mb-3 text-acento-2">Con Grabix</h3>
          <ul class="grid gap-2.5">@for (x of despues; track x) { <li class="flex items-start gap-2.5"><span class="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full bg-ok-suave text-ok"><app-icono nombre="ok" /></span>{{ x }}</li> }</ul>
        </article>
      </div>
    </section>

    <!-- Vista previa del producto -->
    <section class="bg-superficie py-14" id="funciones">
      <div class="mx-auto max-w-[1200px] margen-x">
        <h2 class="mx-auto mt-2 max-w-[26ch] text-center text-[clamp(1.5rem,3vw,2.1rem)] leading-tight">Todo lo que tu taller necesita, en un solo sistema</h2>

        <div class="mt-10 grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          @for (b of beneficios; track b.t) {
            <article class="flex gap-3.5">
              <span class="flex size-10 flex-none items-center justify-center rounded-xl bg-marca-suave text-[1.2rem] text-marca"><app-icono [nombre]="b.i" /></span>
              <div><h3>{{ b.t }}</h3><p class="mt-1 text-[.94rem] text-tenue">{{ b.d }}</p></div>
            </article>
          }
        </div>
      </div>
    </section>

    <!-- Cómo funciona -->
    <section class="mx-auto max-w-[1200px] margen-x py-14" id="como-funciona">
      <h2 class="mt-2 text-center text-[clamp(1.5rem,3vw,2.1rem)]">Del mensaje del cliente a la entrega</h2>
      <ol class="mt-8 grid gap-4 md:grid-cols-3">
        @for (p of pasos; track p.t; let i = $index) {
          <li class="tarjeta relative p-6">
            <span class="num flex size-9 items-center justify-center rounded-full bg-marca text-[.95rem] font-semibold text-sobre-marca">{{ i + 1 }}</span>
            <h3 class="mt-4 text-[1.05rem]">{{ p.t }}</h3><p class="mt-1.5 text-tenue">{{ p.d }}</p>
          </li>
        }
      </ol>
    </section>

    <!-- Planes -->
    <section class="bg-superficie py-14" id="precios">
      <div class="mx-auto max-w-[1200px] margen-x">
        <h2 class="mt-2 text-center text-[clamp(1.5rem,3vw,2.1rem)]">Un plan para cada tamaño de taller</h2>
        <p class="tenue mt-2 text-center">{{ diasPrueba() }} días gratis con todas las funciones. Sin tarjeta para empezar.</p>
        <div class="chips mt-4 mb-7 justify-center">
          <button class="chip" [class.on]="!anual()" (click)="anual.set(false)">Mensual</button>
          <button class="chip" [class.on]="anual()" (click)="anual.set(true)">Anual (2 meses gratis)</button>
        </div>
        <div class="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] items-start gap-4">
          @for (p of planes(); track p.id; let i = $index) {
            <article class="tarjeta flex flex-col gap-2 p-6" [class]="i === 1 ? 'border-2 border-acento shadow-caja' : ''">
              @if (i === 1) { <span class="pill sec self-start">El más elegido</span> }
              <h3 class="text-[1.1rem]">{{ p.nombre }}</h3>
              <p class="text-[1.7rem] font-semibold"><span class="num">{{ $(anual() ? p.precioAnual : p.precioMensual) }}</span> <span class="text-[1rem] font-normal text-tenue">/ {{ anual() ? 'año' : 'mes' }}</span></p>
              <p class="tenue chico">{{ p.sucursales }} sucursal{{ p.sucursales > 1 ? 'es' : '' }} · {{ p.usuarios }} usuarios</p>
              <ul class="mt-2 mb-3 grid gap-1.5 text-[.92rem]">@for (x of p.incluye; track x) { <li class="flex items-start gap-2"><app-icono class="mt-0.5 text-acento-2" nombre="ok" />{{ x }}</li> }</ul>
              <a routerLink="/registro" class="btn min-h-11" [class.pri]="i === 1">Empezar prueba gratis</a>
            </article>
          } @empty {
            <p class="tenue text-center">Los precios se cargan en un momento.</p>
          }
        </div>
      </div>
    </section>

    <!-- Preguntas frecuentes -->
    <section class="mx-auto max-w-[820px] margen-x py-14" id="preguntas">
      <h2 class="text-center text-[clamp(1.5rem,3vw,2.1rem)]">Preguntas frecuentes</h2>
      <div class="mt-7 flex flex-col gap-2.5">
        @for (f of preguntas; track f.p) {
          <details class="group tarjeta px-5 py-4 open:shadow-caja">
            <summary class="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
              {{ f.p }}<span class="text-[1.3rem] leading-none text-tenue transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p class="mt-2.5 text-tenue">{{ f.r }}</p>
          </details>
        }
      </div>
    </section>

    <!-- Llamado final -->
    <section class="margen-x pb-14">
      <div class="relative mx-auto max-w-[1200px] overflow-hidden rounded-3xl bg-[#002150] px-6 py-12 text-center text-white sm:px-12">
        <div class="pointer-events-none absolute -top-20 -right-16 size-72 rounded-full bg-[#67be28] opacity-25 blur-3xl" aria-hidden="true"></div>
        <h2 class="relative mx-auto max-w-[22ch] text-[clamp(1.6rem,3.4vw,2.3rem)] leading-tight">Organiza tu taller y dedica tu tiempo a producir</h2>
        <p class="relative mx-auto mt-3 max-w-[48ch] text-white/75">{{ diasPrueba() }} días gratis con todas las funciones. Cargamos datos de ejemplo para que lo conozcas en minutos.</p>
        <div class="relative mt-6 flex flex-wrap justify-center gap-2.5">
          <a routerLink="/registro" class="btn sec min-h-11 px-6">Crear mi cuenta gratis</a>
          <a href="#simulador" class="btn min-h-11 border-white/30 bg-transparent px-6 text-white hover:border-white">Probar el cotizador</a>
        </div>
      </div>
    </section>

    <footer class="border-t border-linea">
      <div class="mx-auto max-w-[1200px] margen-x flex flex-wrap items-center justify-between gap-3 py-7 text-[.88rem] text-tenue">
        <app-logo [tamano]="24" />
        <span>Grabix es un producto de Elikar Systems</span>
        <nav class="flex flex-wrap gap-x-4 gap-y-2">
          <a routerLink="/privacidad" class="text-tenue">Aviso de privacidad</a>
          <a routerLink="/terminos" class="text-tenue">Términos de uso</a>
          <a href="mailto:soporte@elikarsystems.com" class="text-tenue">soporte&#64;elikarsystems.com</a>
        </nav>
      </div>
    </footer>

    @if (contacto(); as wa) {
      <a class="fixed right-[max(16px,env(safe-area-inset-right,0px))] bottom-[max(16px,env(safe-area-inset-bottom,0px))] z-40 flex items-center gap-2 rounded-full bg-wa py-3 pr-4 pl-3.5 font-bold text-white no-underline shadow-[0_10px_28px_rgba(0,0,0,.22)] transition-transform hover:-translate-y-0.5 hover:text-white"
         [href]="wa" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp" (click)="pub.evento('Contact', { content_name: 'WhatsApp landing' })">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.4-.12-.56.13-.17.24-.64.8-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z"/></svg>
        <span class="max-[420px]:hidden">Escríbenos</span>
      </a>
    }

    @if (limite()) {
      <app-hoja titulo="¿Quieres seguir cotizando?" ancho="460px" (cerrar)="limite.set(false)">
        <div class="flex flex-col gap-3">
          <span class="flex size-12 items-center justify-center rounded-2xl bg-marca-suave text-[1.5rem] text-marca"><app-icono nombre="cotizaciones" /></span>
          <p>Ya usaste tus {{ cupo()?.limite ?? 3 }} cotizaciones gratis. Crea tu cuenta y sigue cotizando sin límite durante {{ diasPrueba() }} días.</p>
          <ul class="grid gap-2 text-[.93rem]">
            @for (b of ventajasCuenta; track b) { <li class="flex items-start gap-2"><app-icono nombre="ok" class="mt-0.5 text-ok" />{{ b }}</li> }
          </ul>
          <p class="chico tenue">Sin tarjeta. Tu cuenta queda lista en un minuto.</p>
        </div>
        <ng-container pie>
          <a class="btn" routerLink="/entrar">Ya tengo cuenta</a>
          <span class="flex-1"></span>
          <a class="btn pri min-h-11" routerLink="/registro">Crear cuenta gratis</a>
        </ng-container>
      </app-hoja>
    }
  `,
  host: { class: 'block bg-fondo' },
})
export class Landing implements OnInit {
  private san = inject(DomSanitizer);
  private api = inject(Api);
  private avisos = inject(AvisoService);
  pub = inject(PublicoService);
  /** Botón flotante de WhatsApp (solo si el servidor tiene WHATSAPP_CONTACTO). */
  contacto = computed(() => {
    const n = this.pub.config().whatsapp;
    return n ? `https://wa.me/${n}?text=${encodeURIComponent('Hola, me interesa Grabix para mi taller.')}` : null;
  });
  navegacion = [
    { id: 'cliente', texto: 'Tu cliente' },
    { id: 'simulador', texto: 'Cotizador' },
    { id: 'aplicaciones', texto: 'Aplicaciones' },
    { id: 'precios-ia', texto: 'Precios con IA' },
    { id: 'funciones', texto: 'Funciones' },
    { id: 'precios', texto: 'Precios' },
    { id: 'preguntas', texto: 'Preguntas' },
  ];
  /** Hoja de ejemplo hecha con el mismo generador que usa la herramienta. */
  hojaDemo = this.san.bypassSecurityTrustHtml(hojaEjemplo());
  acomodoDemo = this.san.bypassSecurityTrustHtml(acomodoEjemplo());
  cajasPuntos = ['Sin tapa, cerrada, con tapa, con divisiones o cajón', 'Vista 3D que giras con el dedo', 'Archivo SVG o DXF en milímetros', 'Descríbela y la IA pone las medidas'];
  ejemplosIa = [
    { p: 'Caja con divisiones para 6 tazas, MDF de 3 mm', r: 'Listo: 27 × 18 × 10.5 cm por dentro, 6 compartimentos de 9 × 9 cm.' },
    { p: '20 llaveros de Ximena para sus XV, letra elegante y dorada', r: 'Listo: 20 llaveros en letra cursiva con letras doradas encima, en 2 hojas.' },
  ];
  proximas = [
    { i: 'rayo', t: 'Tiempo y costo de corte', d: 'Calcula los minutos de máquina de un archivo y pásalos a tu cotización.' },
  ];
  destacados = ['Enlace para tu cliente', 'Precios sugeridos con IA', 'Producción por etapas', 'Caja y cortes'];
  marcaPuntos = [
    { i: 'sucursales', t: 'Logo por sucursal', d: 'Cada sucursal con su logo, dirección y teléfono.' },
    { i: 'fotos', t: 'Imágenes de referencia', d: 'Tu cliente ve cómo quedará antes de pagar.' },
    { i: 'ventas', t: 'Anticipo y datos de pago', d: 'CLABE y tarjeta listas para copiar.' },
    { i: 'wa', t: 'Directo a WhatsApp', d: 'El enlace se ve con imagen en el chat.' },
  ];
  sugerenciaPuntos = [
    { i: 'rayo', t: 'Costo desglosado', d: 'Material, minutos de máquina y empaque, sin hacer cuentas.' },
    { i: 'inventario', t: 'Arma la receta', d: 'Elige los insumos de tu inventario que lleva cada pieza.' },
    { i: 'reportes', t: 'Precio de mercado', d: 'Te dice cuánto se cobra en México por algo parecido.' },
    { i: 'cotizaciones', t: 'También al cotizar', d: '¿Un trabajo nuevo? Pídele la sugerencia desde la cotización.' },
  ];
  asistentePuntos = [
    { i: 'inicio', t: 'Tus números, sin buscar', d: 'Ventas, ganancia, pedidos pendientes y quién te debe, con los datos reales del día.' },
    { i: 'alerta', t: 'Te avisa lo importante', d: 'Pedidos por entregar, material por acabarse y cotizaciones sin respuesta.' },
    { i: 'info', t: 'Te guía en el sistema', d: 'Te explica paso a paso cómo hacer algo y te lleva a la pantalla correcta.' },
    { i: 'sucursales', t: 'Por sucursal y por rol', d: 'Cada quien consulta solo su sucursal, y el vendedor nunca ve costos ni ganancias.' },
  ];
  antes = [
    'Cada precio se calcula a mano y cada quien cotiza distinto.',
    'Las cotizaciones se pierden entre chats y nadie les da seguimiento.',
    'Los clientes preguntan a cada rato si su pedido ya está.',
    'El material se acaba sin aviso y los pedidos se retrasan.',
    'Saber cuánto se ganó en el mes toma horas de cuentas.',
  ];
  despues = [
    'Precios consistentes, calculados con tus costos reales y tu margen.',
    'Cotizaciones con folio y PDF, enviadas por WhatsApp en un toque.',
    'El cliente ve el avance y las fotos de su pedido en su enlace.',
    'El inventario se descuenta solo y te avisa antes de que falte.',
    'Ventas, ganancia y cobros pendientes al día, por sucursal.',
  ];
  beneficios = [
    { i: 'cotizaciones', t: 'Cotiza y envía por WhatsApp', d: 'Folio, imágenes, descuentos y PDF con tu logo, en un toque.' },
    { i: 'ojo', t: 'Aprobación de diseño', d: 'El cliente aprueba en su enlace o por WhatsApp. Queda quién, cuándo y cómo.' },
    { i: 'produccion', t: 'Producción por etapas', d: 'Diseño, cola, máquina, acabado y listo. Tu equipo sabe qué sigue.' },
    { i: 'fotos', t: 'Fotos de cada trabajo', d: 'Tu cliente las ve en su enlace y tú armas tu galería por producto.' },
    { i: 'caja', t: 'Caja y cortes', d: 'Cobro en mostrador, pagos combinados, ticket y corte por turno.' },
    { i: 'ventas', t: 'Anticipos y comprobantes', d: 'El cliente sube su transferencia y tú la aplicas al saldo.' },
    { i: 'inventario', t: 'Inventario que se descuenta solo', d: 'Una taza sublimada descuenta la taza y el papel al venderse.' },
    { i: 'sucursales', t: 'Sucursales y roles', d: 'Logo, folios e inventario por sucursal. El vendedor no ve tus costos.' },
    { i: 'chispa', t: 'IA en tu taller', d: 'Te sugiere precios y recetas, y responde sobre ventas, pedidos e inventario.' },
  ];
  pasos = [
    { t: 'Cotiza y manda el enlace', d: 'Precio con tus costos, imágenes de referencia y PDF. Tu cliente acepta desde WhatsApp.' },
    { t: 'Aprueba y produce', d: 'Envía el diseño, tu cliente lo aprueba y el pedido pasa a producción con sus etapas.' },
    { t: 'Entrega y cobra', d: 'Sube las fotos, registra el saldo o su comprobante, y mira cuánto ganaste.' },
  ];
  preguntas = [
    { p: '¿Necesito tarjeta para la prueba?', r: 'No. Creas tu cuenta con tu correo y usas todas las funciones durante la prueba. Al terminar eliges un plan si te convenció.' },
    { p: '¿Mi cliente necesita instalar algo?', r: 'No. Recibe un enlace por WhatsApp y lo abre en su celular. Ahí acepta la cotización, aprueba su diseño, ve el avance y sube su comprobante.' },
    { p: '¿Funciona en el celular?', r: 'Sí. Grabix funciona en el navegador del celular, la tablet o la computadora, y puedes instalarlo como app en tu pantalla de inicio.' },
    { p: '¿Sirve si hago corte láser y también sublimación?', r: 'Sí. Puedes tener productos de los dos tipos, con sus propios costos de material, papel, tinta y minutos de máquina o plancha.' },
    { p: '¿Puedo tener varias sucursales y empleados?', r: 'Sí. Cada sucursal tiene su inventario y sus folios, y cada empleado entra con su usuario. Tú decides qué puede ver cada quien.' },
    { p: '¿Puedo cancelar cuando quiera?', r: 'Sí. No hay plazos forzosos. Si cancelas, puedes seguir consultando tu información.' },
    { p: '¿La IA pone los precios por mí?', r: 'Te sugiere costo, receta y precio con tus propios insumos y margen, y te dice el rango del mercado. Tú revisas, ajustas y decides antes de guardar.' },
    { p: '¿Qué puede hacer el asistente con IA?', r: 'Responde preguntas sobre tu taller (ventas, pedidos, inventario, clientes y cotizaciones) con los datos de tu sucursal, y te explica cómo hacer cualquier cosa en Grabix. Solo consulta: no cambia ni borra nada, y respeta los permisos de cada usuario.' },
    { p: '¿Mis datos están seguros?', r: 'Cada taller tiene su información separada, las contraseñas se guardan cifradas y solo tu equipo puede entrar a tu cuenta.' },
  ];
  menuDemo = [
    { i: 'inicio', t: 'Inicio' }, { i: 'cotizaciones', t: 'Cotizaciones' }, { i: 'ventas', t: 'Ventas' },
    { i: 'produccion', t: 'Producción' }, { i: 'inventario', t: 'Inventario' }, { i: 'clientes', t: 'Clientes' },
  ];
  kpisDemo = [{ l: 'Ventas del mes', v: '$48,320' }, { l: 'Ganancia', v: '$21,410' }, { l: 'Por cobrar', v: '$6,900' }, { l: 'Pedidos', v: '37' }];
  barrasDemo = [[38, 18], [52, 24], [45, 20], [64, 30], [58, 27], [76, 36], [70, 33], [92, 44]];
  pedidosDemo = [{ c: '120 llaveros MDF', e: 'En proceso' }, { c: '24 tazas', e: 'Listo' }, { c: 'Letrero acrílico', e: 'En proceso' }];

  e = signal<EntradaSimulador>({
    tipo: 'laser', cantidad: 50, costoHoja: 45, anchoHoja: 60, altoHoja: 40, anchoPieza: 6, altoPieza: 4,
    costoBase: 28, costoPapel: 2.5, minutos: 3, tarifaMinuto: 6, extra: 0, diseno: 150, margen: 60,
  });
  preset = signal(0);
  presets = computed(() => (this.e().tipo === 'laser' ? LASER : SUBLI));
  r = computed(() => simular(this.e()));
  planes = signal<Plan[]>([]);
  diasPrueba = signal(14);
  anual = signal(false);
  /** Lo que el taller cobra hoy por pieza, para compararlo con el precio sugerido. */
  hoy = signal(0);
  copiado = signal(false);

  /* Cotizaciones gratis: se cuentan por visitante en el servidor (por IP). */
  cupo = signal<{ usos: number; limite: number; restantes: number } | null>(null);
  limite = signal(false);
  agotado = computed(() => this.cupo()?.restantes === 0);
  ventajasCuenta = ['Tus materiales, costos y precios guardados', 'Cotizaciones con folio y PDF con tu logo', 'Envío por WhatsApp, ventas, inventario y producción'];
  private contadas = new Set<string>();
  private espera?: ReturnType<typeof setTimeout>;
  private tocado = false;
  private clave = computed(() => JSON.stringify([this.e(), this.preset()]));

  constructor() {
    // Una cotización cuenta cuando el visitante cambia datos y deja el resultado quieto unos segundos.
    effect(() => {
      const k = this.clave();
      untracked(() => {
        clearTimeout(this.espera);
        if (this.tocado) this.espera = setTimeout(() => this.contar(k), 2500);
      });
    });
  }

  /** Registra la cotización actual si no se ha contado. Devuelve false si ya no le quedan. */
  private async contar(k = this.clave()) {
    if (this.contadas.has(k)) return true;
    if (this.agotado()) { this.limite.set(true); return false; }
    try {
      const r = await this.api.post<{ permitido: boolean; usos: number; limite: number; restantes: number }>('/publico/cotizador');
      this.cupo.set(r);
      if (!r.permitido) { this.limite.set(true); return false; }
      this.contadas.add(k);
      void this.pub.evento('Lead', { content_name: 'Cotizador landing' }, true);
      if (!r.restantes) setTimeout(() => this.limite.set(true), 1200);
      return true;
    } catch {
      return true; // Sin API no se bloquea.
    }
  }

  /** WhatsApp también cuenta como cotización. */
  async compartir(ev: Event) {
    if (this.contadas.has(this.clave())) return;
    if (this.agotado()) { ev.preventDefault(); this.limite.set(true); return; }
    void this.contar();
  }

  diagnostico = computed(() => {
    const hoy = this.hoy(), r = this.r(), q = Math.max(1, Math.floor(this.e().cantidad || 1));
    if (!hoy || !r.precioPieza) return null;
    if (hoy < r.costoPieza)
      return { tipo: 'bad', titulo: 'Ese precio no alcanza a cubrir los costos.', texto: `Cada pieza cuesta ${dinero(r.costoPieza)} en material y máquina. Con el precio sugerido este pedido deja ${dinero(r.ganancia)} de ganancia.` };
    if (hoy < r.precioPieza)
      return { tipo: 'warn', titulo: `Podrías ganar ${dinero((r.precioPieza - hoy) * q)} más en este pedido.`, texto: `Con tu precio actual el margen es de ${Math.round((1 - r.costoPieza / hoy) * 100)}%; el sugerido llega al ${this.e().margen}%.` };
    return { tipo: 'ok', titulo: 'Tu precio está en buen nivel.', texto: `Cubre costos y deja ${Math.round((1 - r.costoPieza / hoy) * 100)}% de margen.` };
  });

  /** Texto de la cotización para el cliente final. */
  textoCotizacion = computed(() => {
    const e = this.e(), r = this.r(), q = Math.max(1, Math.floor(e.cantidad || 1));
    const p = this.presets()[this.preset()]?.nombre ?? '';
    const que = e.tipo === 'laser' ? `${q} piezas de ${e.anchoPieza}×${e.altoPieza} cm en ${p}` : `${q} × ${p} sublimado`;
    return [
      'Hola, te comparto la cotización:',
      `• ${que}`,
      `• Precio por pieza: ${dinero(r.precioPieza)}`,
      e.diseno ? `• Diseño: incluido en el total` : '',
      `Total: ${dinero(r.precioTotal)}`,
      '',
      '¿Te la confirmo?',
    ].filter((x, i, a) => x || a[i - 1]).join('\n');
  });
  whatsapp = computed(() => `https://wa.me/?text=${encodeURIComponent(this.textoCotizacion())}`);

  async copiar() {
    if (!this.contadas.has(this.clave()) && !(await this.contar())) return;
    try {
      await navigator.clipboard.writeText(this.textoCotizacion());
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    } catch {
      this.avisos.error('No se pudo copiar. Selecciona el texto y cópialo a mano.');
    }
  }

  async ngOnInit() {
    void this.pub.cargar();
    this.api.get<{ usos: number; limite: number; restantes: number }>('/publico/cotizador').then((c) => this.cupo.set(c), () => {});
    try {
      const r = await this.api.get<{ diasPrueba: number; planes: Plan[] }>('/publico/planes');
      this.planes.set(r.planes);
      this.diasPrueba.set(r.diasPrueba);
    } catch { /* sin API: la landing sigue funcionando sin precios */ }
  }

  $ = (n: number) => dinero(n);
  set<K extends keyof EntradaSimulador>(k: K, v: EntradaSimulador[K]) { this.tocado = true; this.e.update((x) => ({ ...x, [k]: typeof x[k] === 'number' ? Number(v) || 0 : v })); }
  tipo(t: 'laser' | 'sublimacion') {
    this.tocado = true;
    this.e.update((x) => ({ ...x, tipo: t, cantidad: t === 'laser' ? 50 : 12, minutos: t === 'laser' ? 3 : 4, extra: 0 }));
    this.usarPreset(0);
  }
  usarPreset(i: number) {
    this.tocado = true;
    this.preset.set(i);
    this.e.update((x) => ({ ...x, ...this.presets()[i].valores }));
  }
}

/** Dibujo fijo de piezas acomodadas para la tarjeta de la landing. */
function acomodoEjemplo() {
  const estrella = (cx: number, cy: number, r: number, g = 0) => Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + g + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  const p: string[] = [];
  p.push('<rect x="6" y="6" width="96" height="48" rx="7" fill="#d9bb8f" stroke="#3f7a16" stroke-width="1.4"/><circle cx="16" cy="16" r="2.5" fill="#f3e6d3" stroke="#3f7a16" stroke-width="1.2"/><circle cx="92" cy="16" r="2.5" fill="#f3e6d3" stroke="#3f7a16" stroke-width="1.2"/>');
  p.push('<rect x="6" y="58" width="96" height="48" rx="7" fill="#d9bb8f" stroke="#3f7a16" stroke-width="1.4"/><circle cx="16" cy="68" r="2.5" fill="#f3e6d3" stroke="#3f7a16" stroke-width="1.2"/><circle cx="92" cy="68" r="2.5" fill="#f3e6d3" stroke="#3f7a16" stroke-width="1.2"/>');
  for (let i = 0; i < 4; i++) p.push(`<circle cx="${128 + (i % 2) * 46}" cy="${29 + Math.floor(i / 2) * 46}" r="21" fill="#d9bb8f" stroke="#3f7a16" stroke-width="1.4"/><circle cx="${128 + (i % 2) * 46}" cy="${29 + Math.floor(i / 2) * 46}" r="8" fill="#f3e6d3" stroke="#3f7a16" stroke-width="1.2"/>`);
  const st = [[221, 27, 0], [252, 37, Math.PI], [283, 27, 0], [221, 78, Math.PI], [252, 68, 0], [283, 78, Math.PI], [128, 130, 0], [159, 120, Math.PI], [190, 130, 0]];
  for (const [x, y, g] of st) p.push(`<polygon points="${estrella(x, y, 18, g)}" fill="#d9bb8f" stroke="#3f7a16" stroke-width="1.4"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 304 160"><rect width="304" height="160" rx="4" fill="#f3e6d3"/>${p.join('')}</svg>`;
}
