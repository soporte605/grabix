import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api.service';
import { PublicoService } from '../core/publico.service';
import { GeneradorAcomodo } from '../ui/generador-acomodo';
import { Hoja } from '../ui/hoja';
import { Icono } from '../ui/icono';
import { Logo } from '../ui/logo';
import { SelectorTema } from '../ui/selector-tema';

interface Cupo { usos: number; limite: number; restantes: number; permitido?: boolean }

/** Acomodo de piezas público (landing). Se usa sin cuenta; las descargas gratis se cuentan por visitante. */
@Component({
  selector: 'app-aplicacion-acomodo',
  imports: [RouterLink, Logo, Icono, SelectorTema, Hoja, GeneradorAcomodo],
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
          <span class="icono-modulo size-12 text-2xl max-sm:hidden"><app-icono nombre="acomodo" /></span>
          <div>
            <h1 class="text-[clamp(1.5rem,3.4vw,2.2rem)] leading-tight tracking-[-.03em]">Acomodo de piezas en la hoja</h1>
            <p class="mt-1.5 max-w-[62ch] text-tenue sm:text-[1.02rem]">Sube tus diseños en SVG o DXF, di cuántas copias necesitas y la medida de tu tabla. Te los acomodo para que gastes menos material, te digo cuántas hojas vas a ocupar y descargas el archivo listo para cortar.</p>
          </div>
        </div>
        @if (cupo(); as c) {
          <p class="text-sm font-semibold lg:text-right" [class]="c.restantes ? 'text-acento-2' : 'text-warn'">
            {{ c.restantes ? (c.restantes === 1 ? 'Te queda 1 descarga gratis' : 'Tienes ' + c.restantes + ' descargas gratis') : 'Ya usaste tus descargas gratis' }}
            <span class="block font-normal text-tenue">Con tu cuenta descargas sin límite</span>
          </p>
        }
      </div>

      <app-generador-acomodo [antesDeDescargar]="permiso" (descargado)="listo()">
        <p bajo-descarga class="-mt-1 text-sm text-tenue">
          ¿Cotizas cortes por pieza? Con Grabix pasas este acomodo a una cotización con el material y los minutos de máquina calculados.
          <a routerLink="/registro">Pruébalo {{ diasPrueba() }} días gratis</a>.
        </p>
      </app-generador-acomodo>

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
          <h2 class="text-[1.35rem]">Consejos para que queden perfectos</h2>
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
          <span class="flex size-12 items-center justify-center rounded-2xl bg-marca-suave text-[1.5rem] text-marca"><app-icono nombre="acomodo" /></span>
          <p>Ya usaste tus {{ cupo()?.limite ?? 2 }} descargas gratis de este mes. Crea tu cuenta y acomoda todos los trabajos que quieras durante {{ diasPrueba() }} días.</p>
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
export class AplicacionAcomodo implements OnInit {
  private api = inject(Api);
  private pub = inject(PublicoService);
  cupo = signal<Cupo | null>(null);
  limite = signal(false);
  diasPrueba = signal(14);
  ventajas = [
    { i: 'descargar', t: 'Descargas sin límite', d: 'Acomoda todos los trabajos que necesites, en SVG o DXF.' },
    { i: 'cajas', t: 'Junta tus diseños', d: 'Manda las cajas y los llaveros que diseñas en Grabix a la misma hoja.' },
    { i: 'cotizaciones', t: 'Cotiza el trabajo', d: 'Hojas, minutos de corte y tu margen, directo a una cotización.' },
  ];
  consejos = [
    'Dibuja el corte en rojo. Las líneas de otro color y los rellenos se quedan como marcado o grabado dentro de su pieza.',
    'Convierte los textos a curvas antes de exportar; si no, no se toman en cuenta.',
    'Para MDF de 3 mm deja 2 a 3 mm de separación; en acrílico, 3 a 4 mm para que no se derrita la orilla.',
    'Si la veta de la madera o el grabado deben ir en un sentido, elige “No girar”.',
  ];

  /** Pide permiso al servidor antes de cada descarga. */
  permiso = async () => {
    try {
      const r = await this.api.post<Cupo>('/publico/herramientas/acomodo');
      this.cupo.set(r);
      if (!r.permitido) { this.limite.set(true); return false; }
      return true;
    } catch {
      return true; // Sin API no se bloquea.
    }
  };

  listo() {
    void this.pub.evento('Lead', { content_name: 'Acomodo de piezas' }, true);
    if (this.cupo()?.restantes === 0) setTimeout(() => this.limite.set(true), 1500);
  }

  async ngOnInit() {
    void this.pub.cargar();
    this.api.get<Cupo>('/publico/herramientas/acomodo').then((c) => this.cupo.set(c), () => {});
    this.api.get<{ diasPrueba: number }>('/publico/planes').then((r) => this.diasPrueba.set(r.diasPrueba), () => {});
  }
}
