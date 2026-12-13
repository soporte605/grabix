import { Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api } from '../core/api.service';
import { AvisoService, mensajeError } from '../core/aviso.service';
import { dinero } from '../core/formato';
import { ParamsLlavero } from '../core/llaveros';
import { SesionService } from '../core/sesion.service';
import { GeneradorLlaveros } from '../ui/generador-llaveros';
import { Hoja } from '../ui/hoja';
import { Icono } from '../ui/icono';
import { llevarAlAcomodo } from '../ui/generador-acomodo';

/** Generador de llaveros dentro de Grabix: sin límite, con IA y cotización. */
@Component({
  selector: 'app-llaveros',
  imports: [FormsModule, GeneradorLlaveros, Hoja, Icono],
  template: `
    <div class="encabezado">
      <div class="titulo">
        <span class="icono-modulo"><app-icono nombre="llavero" /></span>
        <div>
          <h1>Llaveros de nombre</h1>
          <p>Escribe los nombres, elige letra y forma, y descarga el archivo de corte</p>
        </div>
      </div>
      <div class="fila">
        <button class="btn" (click)="alAcomodo()"><app-icono nombre="acomodo" />Acomodar en hoja</button>
        @if (puedeCotizar()) { <button class="btn pri" (click)="abrirCotizar()" [disabled]="!!gen.r().errores.length"><app-icono nombre="cotizaciones" />Cotizar</button> }
      </div>
    </div>

    <form class="tarjeta mb-4 flex flex-col gap-2.5 p-3.5 sm:p-4" (submit)="$event.preventDefault(); crearConIA()">
      <label for="ia-l" class="flex items-center gap-2 text-sm font-semibold"><app-icono nombre="chispa" class="text-marca" />Describe el pedido y lo armo por ti</label>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start">
        <textarea id="ia-l" name="ia" rows="2" class="flex-1 resize-y" maxlength="3000" [(ngModel)]="pide" [disabled]="pensando()" (keydown.enter)="enter($event)"
          placeholder="Ej. 20 llaveros para XV años de Ximena, letra elegante, con letras doradas"></textarea>
        <button class="btn pri min-h-11 shrink-0" [disabled]="pensando() || pide.trim().length < 4">
          @if (pensando()) { <span class="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true"></span>Armando… } @else { <app-icono nombre="chispa" />Crear con IA }
        </button>
      </div>
      @if (nota()) { <p class="text-sm text-tenue">{{ nota() }}</p> }
      @else { <p class="text-xs text-tenue">Pega la lista de nombres o di para qué evento es. También puedes pedir cambios: "más grandes" o "con argolla arriba".</p> }
    </form>

    <app-generador-llaveros #gen (cambio)="p.set($event)" />

    @if (verCotizar()) {
      <app-hoja titulo="Cotizar llaveros" ancho="560px" (cerrar)="verCotizar.set(false)">
        <p class="text-sm text-tenue">{{ gen.descripcion() }}</p>
        <div class="campos">
          <div class="campo"><label for="q-h">Costo de la hoja de {{ (p()?.hojaAncho ?? 0) / 10 }} × {{ (p()?.hojaAlto ?? 0) / 10 }} cm</label><input id="q-h" type="number" inputmode="decimal" min="0" [ngModel]="cot().costoHoja" (ngModelChange)="setCot('costoHoja', $event)"></div>
          <div class="campo"><label for="q-v">Velocidad de corte (mm/s)</label><input id="q-v" type="number" inputmode="decimal" min="1" [ngModel]="cot().velocidad" (ngModelChange)="setCot('velocidad', $event)"></div>
          <div class="campo"><label for="q-t">Costo por minuto</label><input id="q-t" type="number" inputmode="decimal" min="0" [ngModel]="cot().tarifa" (ngModelChange)="setCot('tarifa', $event)"></div>
          <div class="campo"><label for="q-e">Extra por llavero (argolla, pintura)</label><input id="q-e" type="number" inputmode="decimal" min="0" [ngModel]="cot().extra" (ngModelChange)="setCot('extra', $event)"></div>
          <div class="campo todo"><label for="q-m">Margen: {{ cot().margen }}%</label><input id="q-m" type="range" min="10" max="85" step="5" [ngModel]="cot().margen" (ngModelChange)="setCot('margen', $event)"></div>
        </div>
        @let c = calculo();
        <div class="rounded-xl bg-superficie-2 p-3.5">
          <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm [&_dd]:num [&_dd]:text-right [&_dt]:text-tenue">
            <dt>Material ({{ c.hojas }} de hoja, con merma)</dt><dd>{{ $(c.material) }}</dd>
            <dt>Corte: {{ c.metros }} m, {{ c.minutos }} min</dt><dd>{{ $(c.maquina) }}</dd>
            @if (c.extras) { <dt>Extras</dt><dd>{{ $(c.extras) }}</dd> }
            <dt>Costo por llavero</dt><dd>{{ $(c.costoPieza) }}</dd>
            <dt class="font-semibold !text-tinta">Precio por llavero</dt><dd class="text-lg font-semibold text-marca">{{ $(c.precio) }}</dd>
            <dt>Total por {{ c.cantidad }}</dt><dd class="font-semibold">{{ $(c.precio * c.cantidad) }}</dd>
          </dl>
        </div>
        <p class="text-xs text-tenue">Si llevan grabado, súmale ese tiempo en el extra. Puedes cambiar el precio en la cotización.</p>
        <ng-container pie>
          <button class="btn" (click)="verCotizar.set(false)">Cancelar</button>
          <span class="flex-1"></span>
          <button class="btn pri" (click)="cotizar()">Crear cotización</button>
        </ng-container>
      </app-hoja>
    }
  `,
})
export class Llaveros implements OnInit {
  private api = inject(Api);
  private aviso = inject(AvisoService);
  private router = inject(Router);
  private ruta = inject(ActivatedRoute);
  private s = inject(SesionService);
  gen = viewChild<GeneradorLlaveros>('gen');

  p = signal<ParamsLlavero | null>(null);
  pide = '';
  pensando = signal(false);
  nota = signal('');
  verCotizar = signal(false);
  puedeCotizar = computed(() => ['dueno', 'admin', 'encargado', 'vendedor'].includes(this.s.rol() ?? ''));

  cot = signal({ costoHoja: 45, velocidad: 15, tarifa: 6, extra: 3, margen: 50 });
  setCot(k: string, v: number) { this.cot.update((x) => ({ ...x, [k]: Number(v) || 0 })); }
  calculo = computed(() => {
    this.p();
    const g = this.gen(), c = this.cot(), p = this.p();
    const r = g?.r();
    const cantidad = Math.max(1, r?.llaveros.length ?? 0);
    if (!r || !p) return { cantidad, hojas: '0', material: 0, maquina: 0, extras: 0, costoPieza: 0, precio: 0, metros: '0', minutos: '0' };
    // El material se cobra por el área usada más 20% de merma (de la hoja sobrante salen otros pedidos).
    const area = r.piezas.reduce((s, x) => s + x.ancho * x.alto, 0);
    const fr = (area * 1.2) / Math.max(1, p.hojaAncho * p.hojaAlto);
    const mm = r.piezas.reduce((s, x) => s + x.perimetro, 0);
    const minutos = mm / Math.max(1, +c.velocidad || 1) / 60;
    const material = fr * (+c.costoHoja || 0);
    const maquina = minutos * (+c.tarifa || 0);
    const extras = (+c.extra || 0) * cantidad;
    const costoPieza = (material + maquina + extras) / cantidad;
    const m = Math.min(0.95, Math.max(0, (+c.margen || 0) / 100));
    return { cantidad, hojas: fr < 1 ? `${Math.round(fr * 100)}%` : `${fr.toFixed(1)}`, material, maquina, extras, costoPieza, precio: Math.ceil(costoPieza / (1 - m)), metros: (mm / 1000).toFixed(2), minutos: minutos.toFixed(1) };
  });

  ngOnInit() {
    // /app/llaveros/<datos>: diseño que armó el asistente, en base64url.
    this.ruta.paramMap.subscribe((m) => {
      const d = m.get('datos');
      if (!d) return;
      try {
        const bin = atob(d.replace(/-/g, '+').replace(/_/g, '/'));
        const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Partial<ParamsLlavero>;
        setTimeout(() => this.aplicar(p));
      } catch { this.aviso.error('Ese enlace de llaveros no es válido.'); }
    });
  }

  private aplicar(p: Partial<ParamsLlavero>) {
    const g = this.gen();
    if (g) g.cargar({ ...g.p(), ...p });
  }

  async crearConIA() {
    const texto = this.pide.trim(), g = this.gen();
    if (texto.length < 4 || !g || this.pensando()) return;
    this.pensando.set(true);
    try {
      const x = g.p();
      const actual = { nombres: x.nombres.slice(0, 1500), fuente: x.fuente, forma: x.forma, estilo: x.estilo, alto: x.alto, anchoMax: x.anchoMax, margen: x.margen, argolla: x.argolla, agujero: x.agujero, material: x.material, grosor: x.grosor, colorLetras: x.colorLetras };
      const r = await this.api.post<{ params: Partial<ParamsLlavero>; nota: string; restantes: number }>('/asistente/disenar-llavero', { texto, actual });
      this.aplicar(r.params);
      this.nota.set(r.nota + (r.restantes <= 3 ? ` Te quedan ${r.restantes} consultas de IA hoy.` : ''));
      this.pide = '';
    } catch (e) {
      this.aviso.error(mensajeError(e));
    } finally {
      this.pensando.set(false);
    }
  }

  /** Enter manda; Shift+Enter hace un renglón nuevo (para pegar listas de nombres). */
  enter(ev: Event) {
    if ((ev as KeyboardEvent).shiftKey) return;
    ev.preventDefault();
    void this.crearConIA();
  }

  abrirCotizar() {
    const t = this.s.taller();
    if (t) this.cot.update((x) => ({ ...x, tarifa: t.tarifaMinuto || x.tarifa, margen: t.margenObjetivo || x.margen }));
    this.verCotizar.set(true);
  }

  cotizar() {
    const c = this.calculo(), g = this.gen();
    if (!g) return;
    this.verCotizar.set(false);
    const nombres = g.r().llaveros.map((l) => l.texto);
    const desc = `${g.descripcion()}${nombres.length ? `. Nombres: ${nombres.slice(0, 30).join(', ')}${nombres.length > 30 ? '…' : ''}` : ''}`;
    void this.router.navigate(['/app/cotizaciones/nueva'], { state: { renglon: { descripcion: desc.slice(0, 500), cantidad: c.cantidad, precio: c.precio } } });
  }

  /** Lleva las hojas de este diseño al acomodo para juntarlas con otras piezas. */
  alAcomodo() {
    const g = this.gen();
    if (!g) return;
    llevarAlAcomodo(g.paraAcomodo());
    void this.router.navigate(['/app/acomodo']);
  }

  $ = (n: number) => dinero(n, this.s.moneda());
}
