import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { dinero } from '../core/formato';
import { SesionService } from '../core/sesion.service';
import { GeneradorAcomodo } from '../ui/generador-acomodo';
import { Hoja } from '../ui/hoja';
import { Icono } from '../ui/icono';

/** Acomodo de piezas dentro de Grabix: sin límite de descargas y con cotización. */
@Component({
  selector: 'app-acomodo',
  imports: [FormsModule, RouterLink, GeneradorAcomodo, Hoja, Icono],
  template: `
    <div class="encabezado">
      <div class="titulo">
        <span class="icono-modulo"><app-icono nombre="acomodo" /></span>
        <div>
          <h1>Acomodo en hoja</h1>
          <p>Sube tus piezas, acomódalas en la tabla y ve cuántas hojas ocupas</p>
        </div>
      </div>
      <div class="fila">
        <a class="btn" routerLink="/app/cajas"><app-icono nombre="cajas" />Traer una caja</a>
        <a class="btn" routerLink="/app/llaveros"><app-icono nombre="llavero" />Traer llaveros</a>
        @if (puedeCotizar()) {
          <button class="btn pri" (click)="abrirCotizar()" [disabled]="!gen.r()?.hojas?.length || gen.calculando()"><app-icono nombre="cotizaciones" />Cotizar</button>
        }
      </div>
    </div>

    <app-generador-acomodo #gen />

    @if (verCotizar()) {
      <app-hoja titulo="Cotizar este corte" ancho="560px" (cerrar)="verCotizar.set(false)">
        @let x = gen.resumen();
        <p class="text-sm text-tenue">{{ x.piezas }} piezas en {{ x.hojas === 1 ? '1 hoja' : x.hojas + ' hojas' }} de {{ x.ancho / 10 }} × {{ x.alto / 10 }} cm</p>
        <div class="campos">
          <div class="campo"><label for="q-h">Costo de cada hoja</label><input id="q-h" type="number" inputmode="decimal" min="0" [ngModel]="cot().costoHoja" (ngModelChange)="setCot('costoHoja', $event)"></div>
          <div class="campo"><label for="q-v">Velocidad de corte (mm/s)</label><input id="q-v" type="number" inputmode="decimal" min="1" [ngModel]="cot().velocidad" (ngModelChange)="setCot('velocidad', $event)"></div>
          <div class="campo"><label for="q-t">Costo por minuto</label><input id="q-t" type="number" inputmode="decimal" min="0" [ngModel]="cot().tarifa" (ngModelChange)="setCot('tarifa', $event)"></div>
          <div class="campo"><label for="q-e">Extra (grabado, pintura, empaque)</label><input id="q-e" type="number" inputmode="decimal" min="0" [ngModel]="cot().extra" (ngModelChange)="setCot('extra', $event)"></div>
          <div class="campo todo"><label for="q-m">Margen: {{ cot().margen }}%</label><input id="q-m" type="range" min="10" max="85" step="5" [ngModel]="cot().margen" (ngModelChange)="setCot('margen', $event)"></div>
          <label class="todo flex items-start gap-2 text-sm">
            <input type="checkbox" class="mt-0.5" [ngModel]="completas()" (ngModelChange)="completas.set($event)">
            <span>Cobrar hojas completas <span class="block text-xs text-tenue">Si no, se cobra solo el material que usan las piezas más 15% de merma.</span></span>
          </label>
        </div>
        @let c = calculo();
        <div class="rounded-xl bg-superficie-2 p-3.5">
          <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm [&_dd]:num [&_dd]:text-right [&_dt]:text-tenue">
            <dt>Material ({{ c.hojas }})</dt><dd>{{ $(c.material) }}</dd>
            <dt>Corte: {{ c.metros }} m, {{ c.minutos }} min</dt><dd>{{ $(c.maquina) }}</dd>
            @if (c.extra) { <dt>Extra</dt><dd>{{ $(c.extra) }}</dd> }
            <dt>Costo</dt><dd>{{ $(c.costo) }}</dd>
            <dt class="font-semibold !text-tinta">Precio del trabajo</dt><dd class="text-lg font-semibold text-marca">{{ $(c.precio) }}</dd>
            <dt>Por pieza ({{ c.piezas }})</dt><dd>{{ $(c.precio / Math.max(1, c.piezas)) }}</dd>
          </dl>
        </div>
        <p class="text-xs text-tenue">La velocidad es la de tu láser cortando ese material. Puedes cambiar el precio en la cotización.</p>
        <ng-container pie>
          <button class="btn" (click)="verCotizar.set(false)">Cancelar</button>
          <span class="flex-1"></span>
          <button class="btn pri" (click)="cotizar()">Crear cotización</button>
        </ng-container>
      </app-hoja>
    }
  `,
})
export class Acomodo {
  private router = inject(Router);
  private s = inject(SesionService);
  gen = viewChild.required<GeneradorAcomodo>('gen');
  Math = Math;

  verCotizar = signal(false);
  completas = signal(true);
  puedeCotizar = computed(() => ['dueno', 'admin', 'encargado', 'vendedor'].includes(this.s.rol() ?? ''));
  cot = signal({ costoHoja: 45, velocidad: 15, tarifa: 6, extra: 0, margen: 50 });
  setCot(k: string, v: number) { this.cot.update((x) => ({ ...x, [k]: Number(v) || 0 })); }

  calculo = computed(() => {
    const g = this.gen(), c = this.cot();
    g.r();
    const x = g.resumen();
    const hojas = this.completas() ? x.hojas : Math.min(x.hojas, x.fraccion * 1.15);
    const minutos = x.corte / Math.max(1, +c.velocidad || 1) / 60;
    const material = hojas * (+c.costoHoja || 0);
    const maquina = minutos * (+c.tarifa || 0);
    const extra = +c.extra || 0;
    const costo = material + maquina + extra;
    const m = Math.min(0.95, Math.max(0, (+c.margen || 0) / 100));
    return {
      hojas: this.completas() ? (x.hojas === 1 ? '1 hoja' : `${x.hojas} hojas`) : `${hojas.toFixed(2)} de hoja`,
      material, maquina, extra, costo, piezas: x.piezas,
      precio: Math.ceil(costo / (1 - m)),
      metros: (x.corte / 1000).toFixed(2),
      minutos: minutos.toFixed(1),
    };
  });

  abrirCotizar() {
    const t = this.s.taller();
    if (t) this.cot.update((x) => ({ ...x, tarifa: t.tarifaMinuto || x.tarifa, margen: t.margenObjetivo || x.margen }));
    this.verCotizar.set(true);
  }

  cotizar() {
    const c = this.calculo(), x = this.gen().resumen();
    this.verCotizar.set(false);
    const desc = `${x.descripcion}. ${x.piezas} piezas en ${x.hojas === 1 ? '1 hoja' : x.hojas + ' hojas'} de ${x.ancho / 10} × ${x.alto / 10} cm`;
    void this.router.navigate(['/app/cotizaciones/nueva'], { state: { renglon: { descripcion: desc.slice(0, 500), cantidad: 1, precio: c.precio } } });
  }

  $ = (n: number) => dinero(n, this.s.moneda());
}
