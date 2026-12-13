import { Component, inject, OnInit, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { llevarAlAcomodo } from '../ui/generador-acomodo';
import { Api } from '../core/api.service';
import { PublicoService } from '../core/publico.service';
import { GeneradorCajas } from '../ui/generador-cajas';
import { Hoja } from '../ui/hoja';
import { Icono } from '../ui/icono';
import { Logo } from '../ui/logo';
import { SelectorTema } from '../ui/selector-tema';

interface Cupo { usos: number; limite: number; restantes: number; permitido?: boolean }

/** Generador de cajas público (landing). Se usa sin cuenta; las descargas gratis se cuentan por visitante. */
@Component({
  selector: 'app-aplicacion-cajas',
  imports: [RouterLink, Logo, Icono, SelectorTema, Hoja, GeneradorCajas],
  host: { class: 'block min-h-full bg-fondo' },
  template: `
    <header class="sticky top-0 z-30 border-b border-linea bg-superficie/90 py-2.5 backdrop-blur">
      <div class="mx-auto max-w-[1280px] margen-x fila entre">
        <a class="no-underline" routerLink="/" aria-label="Grabix, inicio"><app-logo [tamano]="30" /></a>
        <div class="flex items-center gap-1.5">
          <a routerLink="/" fragment="aplicaciones" class="btn sm max-sm:hidden">Aplicaciones</a>
          <app-selector-tema />
          <a routerLink="/entrar" class="btn sm max-[400px]:hidden">Entrar</a>
          <a routerLink="/registro" class="btn sm pri">Prueba gratis</a>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-[1280px] margen-x pt-6 pb-14 sm:pt-8">
      <div class="mb-5 flex flex-col gap-3 sm:mb-6 lg:flex-row lg:items-end lg:justify-between">
        <div class="flex items-start gap-3.5">
          <span class="icono-modulo size-12 text-2xl max-sm:hidden"><app-icono nombre="cajas" /></span>
          <div>
            <h1 class="text-[clamp(1.5rem,3.4vw,2.2rem)] leading-tight tracking-[-.03em]">Generador de cajas para láser</h1>
            <p class="mt-1.5 max-w-[62ch] text-tenue sm:text-[1.02rem]">Elige el tipo de caja, escribe las medidas y el grosor de tu material. Ves la caja armada en 3D, las piezas acomodadas en la hoja y descargas el archivo listo para cortar.</p>
          </div>
        </div>
        @if (cupo(); as c) {
          <p class="text-sm font-semibold lg:text-right" [class]="c.restantes ? 'text-acento-2' : 'text-warn'">
            {{ c.restantes ? (c.restantes === 1 ? 'Te queda 1 descarga gratis' : 'Tienes ' + c.restantes + ' descargas gratis') : 'Ya usaste tus descargas gratis' }}
            <span class="block font-normal text-tenue">Con tu cuenta descargas sin límite</span>
          </p>
        }
      </div>

      <app-generador-cajas #gen [antesDeDescargar]="permiso" (descargado)="listo()">
        <p bajo-descarga class="-mt-1 text-sm">
          <button type="button" class="inline-flex items-center gap-1.5 font-semibold text-marca hover:underline" (click)="alAcomodo()"><app-icono nombre="acomodo" />Juntar con otras piezas en la misma hoja</button>
        </p>
        <p bajo-descarga class="-mt-1 text-sm text-tenue">
          ¿Vendes cajas? Con Grabix guardas tus diseños y conviertes cada caja en una cotización con tu precio en un toque.
          <a routerLink="/registro">Pruébalo {{ diasPrueba() }} días gratis</a>.
        </p>
      </app-generador-cajas>

      <section class="mt-10 grid gap-4 sm:grid-cols-3">
        @for (b of ventajas; track b.t) {
          <article class="tarjeta flex gap-3.5 p-5">
            <span class="flex size-10 flex-none items-center justify-center rounded-xl bg-marca-suave text-[1.2rem] text-marca"><app-icono [nombre]="b.i" /></span>
            <div><h3>{{ b.t }}</h3><p class="mt-1 text-[.94rem] text-tenue">{{ b.d }}</p></div>
          </article>
        }
      </section>

      <section class="mt-10 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 class="text-[1.35rem]">Consejos para que encaje a la primera</h2>
          <ul class="mt-3 grid gap-2.5 text-[.95rem]">
            @for (c of consejos; track c) { <li class="flex items-start gap-2.5"><app-icono class="mt-0.5 text-acento-2" nombre="ok" />{{ c }}</li> }
          </ul>
        </div>
        <div class="relative overflow-hidden rounded-2xl bg-[#002150] p-6 text-white sm:p-8">
          <div class="pointer-events-none absolute -top-16 -right-14 size-56 rounded-full bg-[#67be28] opacity-25 blur-3xl" aria-hidden="true"></div>
          <h2 class="relative text-[1.35rem]">Tu taller completo en Grabix</h2>
          <p class="relative mt-2 text-white/75">Cotizaciones con tus costos reales, enlace para que tu cliente apruebe su diseño, producción por etapas, caja e inventario.</p>
          <div class="relative mt-5 flex flex-wrap gap-2.5">
            <a routerLink="/registro" class="btn sec min-h-11 px-5">Crear mi cuenta gratis</a>
            <a routerLink="/" class="btn min-h-11 border-white/30 bg-transparent px-5 text-white hover:border-white">Conocer Grabix</a>
          </div>
        </div>
      </section>
    </main>

    <footer class="border-t border-linea">
      <div class="mx-auto max-w-[1280px] margen-x flex flex-wrap items-center justify-between gap-3 py-7 text-[.88rem] text-tenue">
        <app-logo [tamano]="24" />
        <span>Grabix es un producto de Elikar Systems</span>
        <nav class="flex flex-wrap gap-x-4 gap-y-2">
          <a routerLink="/privacidad" class="text-tenue">Aviso de privacidad</a>
          <a routerLink="/terminos" class="text-tenue">Términos de uso</a>
        </nav>
      </div>
    </footer>

    @if (limite()) {
      <app-hoja titulo="Sigue descargando con tu cuenta" ancho="460px" (cerrar)="limite.set(false)">
        <div class="flex flex-col gap-3">
          <span class="flex size-12 items-center justify-center rounded-2xl bg-marca-suave text-[1.5rem] text-marca"><app-icono nombre="cajas" /></span>
          <p>Ya usaste tus {{ cupo()?.limite ?? 2 }} descargas gratis de este mes. Crea tu cuenta y descarga todas las cajas que quieras durante {{ diasPrueba() }} días.</p>
          <ul class="grid gap-2 text-[.93rem]">
            @for (b of ventajas; track b.t) { <li class="flex items-start gap-2"><app-icono nombre="ok" class="mt-0.5 text-ok" />{{ b.t }}</li> }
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
})
export class AplicacionCajas implements OnInit {
  private router = inject(Router);
  gen = viewChild<GeneradorCajas>('gen');

  /** Lleva las piezas al acomodo para juntarlas con otros diseños. */
  alAcomodo() {
    const g = this.gen();
    if (!g) return;
    llevarAlAcomodo(g.paraAcomodo());
    void this.router.navigate(['/aplicaciones/acomodo']);
  }

  private api = inject(Api);
  private pub = inject(PublicoService);
  cupo = signal<Cupo | null>(null);
  limite = signal(false);
  diasPrueba = signal(14);
  ventajas = [
    { i: 'descargar', t: 'Descargas sin límite', d: 'Todas las cajas que necesites, en SVG o DXF.' },
    { i: 'cotizaciones', t: 'Cotiza la caja en un toque', d: 'Calcula material y minutos de corte, y crea la cotización con tu precio.' },
    { i: 'inventario', t: 'Guarda tus diseños', d: 'Tus medidas favoritas quedan listas para repetir el pedido.' },
  ];
  consejos = [
    'Mide el grosor real de tu lámina con un vernier: un MDF "de 3 mm" puede medir 2.8 o 3.2.',
    'Corta primero una caja chica de prueba y ajusta el kerf o la holgura antes del pedido grande.',
    'Si las piezas entran flojas, baja la holgura; si no entran, súbela de 0.05 en 0.05 mm.',
    'Importa el archivo en milímetros y sin escalar. Las líneas rojas son de corte.',
  ];

  /** Pide permiso al servidor antes de cada descarga. */
  permiso = async () => {
    try {
      const r = await this.api.post<Cupo>('/publico/herramientas/cajas');
      this.cupo.set(r);
      if (!r.permitido) { this.limite.set(true); return false; }
      return true;
    } catch {
      return true; // Sin API no se bloquea.
    }
  };

  listo() {
    void this.pub.evento('Lead', { content_name: 'Generador de cajas' }, true);
    if (this.cupo()?.restantes === 0) setTimeout(() => this.limite.set(true), 1500);
  }

  async ngOnInit() {
    void this.pub.cargar();
    this.api.get<Cupo>('/publico/herramientas/cajas').then((c) => this.cupo.set(c), () => {});
    this.api.get<{ diasPrueba: number }>('/publico/planes').then((r) => this.diasPrueba.set(r.diasPrueba), () => {});
  }
}
