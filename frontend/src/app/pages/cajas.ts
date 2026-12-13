import { Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api } from '../core/api.service';
import { AvisoService, mensajeError } from '../core/aviso.service';
import { acomodar, generarCaja, MM, ParamsCaja } from '../core/cajas';
import { ConfirmarService } from '../core/confirmar.service';
import { dinero, FechaPipe } from '../core/formato';
import { SesionService } from '../core/sesion.service';
import { GeneradorCajas } from '../ui/generador-cajas';
import { Hoja } from '../ui/hoja';
import { Icono } from '../ui/icono';
import { llevarAlAcomodo } from '../ui/generador-acomodo';

interface DisenoCaja { id: number; nombre: string; datos: ParamsCaja; actualizadoEn: string }

/** Generador de cajas dentro de Grabix: sin límite de descargas, diseños guardados y cotización. */
@Component({
  selector: 'app-cajas',
  imports: [FormsModule, GeneradorCajas, Hoja, Icono, FechaPipe],
  template: `
    <div class="encabezado">
      <div class="titulo">
        <span class="icono-modulo"><app-icono nombre="cajas" /></span>
        <div>
          <h1>Generador de cajas</h1>
          <p>{{ actual() ? actual()!.nombre : 'Diseña, descarga el archivo de corte y cotiza' }}</p>
        </div>
      </div>
      <div class="fila">
        <button class="btn" (click)="verLista.set(true)"><app-icono nombre="inventario" />Mis diseños @if (disenos().length) { <span class="pill acc">{{ disenos().length }}</span> }</button>
        <button class="btn" (click)="abrirGuardar()"><app-icono nombre="ok" />Guardar</button>
        <button class="btn" (click)="alAcomodo()"><app-icono nombre="acomodo" />Acomodar en hoja</button>
        @if (puedeCotizar()) { <button class="btn pri" (click)="abrirCotizar()" [disabled]="!!gen.r().errores.length"><app-icono nombre="cotizaciones" />Cotizar</button> }
      </div>
    </div>

    <form class="tarjeta mb-4 flex flex-col gap-2.5 p-3.5 sm:p-4" (submit)="$event.preventDefault(); crearConIA()">
      <label for="ia-t" class="flex items-center gap-2 text-sm font-semibold"><app-icono nombre="chispa" class="text-marca" />Describe tu caja y la armo por ti</label>
      <div class="flex flex-col gap-2 sm:flex-row">
        <input id="ia-t" name="ia" class="flex-1" maxlength="500" [(ngModel)]="pide" [disabled]="pensando()"
          placeholder="Ej. caja para 6 tazas con tapa en MDF de 3 mm">
        <button class="btn pri min-h-11 shrink-0" [disabled]="pensando() || pide.trim().length < 4">
          @if (pensando()) { <span class="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true"></span>Armando… } @else { <app-icono nombre="chispa" />Crear con IA }
        </button>
      </div>
      @if (nota()) { <p class="text-sm text-tenue">{{ nota() }}</p> }
      @else { <p class="text-xs text-tenue">Dime qué va adentro, cuántos objetos o las medidas. Si ya tienes una caja, pídele cambios: "más alta" o "con 4 divisiones".</p> }
    </form>

    <app-generador-cajas #gen (cambio)="p.set($event)" />

    @if (verLista()) {
      <app-hoja titulo="Mis diseños" ancho="560px" (cerrar)="verLista.set(false)">
        @if (disenos().length) {
          <div class="lista -mx-4 -my-4">
            @for (d of disenos(); track d.id) {
              <div class="con-acciones">
                <button class="renglon" (click)="abrir(d)">
                  <span class="t">{{ d.nombre }}</span>
                  <span class="d text-sm text-tenue">{{ d.actualizadoEn | fecha }}</span>
                  <span class="m col-span-2">{{ resumen(d.datos) }}</span>
                </button>
                <div class="acciones"><button class="ico peligro" (click)="eliminar(d)" [attr.aria-label]="'Eliminar ' + d.nombre" title="Eliminar"><app-icono nombre="basura" /></button></div>
              </div>
            }
          </div>
        } @else {
          <p class="vacio"><b>Aún no guardas diseños</b>Arma una caja y toca Guardar para tenerla a la mano la próxima vez.</p>
        }
      </app-hoja>
    }

    @if (verGuardar()) {
      <app-hoja titulo="Guardar diseño" ancho="460px" (cerrar)="verGuardar.set(false)">
        <div class="campo">
          <label for="g-n">Nombre</label>
          <input id="g-n" name="nombre" required minlength="2" maxlength="80" [(ngModel)]="nombre" placeholder="Ej. Caja para tazas con tapa">
        </div>
        <ng-container pie>
          <button class="btn" (click)="verGuardar.set(false)">Cancelar</button>
          <span class="flex-1"></span>
          @if (actual()) { <button class="btn" sin-validar (click)="guardar(true)" [disabled]="ocupado()">Guardar como nuevo</button> }
          <button class="btn pri" (click)="guardar(false)" [disabled]="ocupado()">{{ actual() ? 'Actualizar' : 'Guardar' }}</button>
        </ng-container>
      </app-hoja>
    }

    @if (verCotizar()) {
      <app-hoja titulo="Cotizar esta caja" ancho="560px" (cerrar)="verCotizar.set(false)">
        <p class="text-sm text-tenue">{{ gen.descripcion() }}</p>
        <div class="campos">
          <div class="campo"><label for="q-c">Cantidad de cajas</label><input id="q-c" name="cantidad" type="number" inputmode="numeric" min="1" required [ngModel]="cot().cantidad" (ngModelChange)="setCot('cantidad', $event)"></div>
          <div class="campo"><label for="q-h">Costo de la hoja</label><input id="q-h" type="number" inputmode="decimal" min="0" [ngModel]="cot().costoHoja" (ngModelChange)="setCot('costoHoja', $event)"></div>
          <div class="campo"><label for="q-v">Velocidad de corte (mm/s)</label><input id="q-v" type="number" inputmode="decimal" min="1" [ngModel]="cot().velocidad" (ngModelChange)="setCot('velocidad', $event)"></div>
          <div class="campo"><label for="q-t">Costo por minuto</label><input id="q-t" type="number" inputmode="decimal" min="0" [ngModel]="cot().tarifa" (ngModelChange)="setCot('tarifa', $event)"></div>
          <div class="campo"><label for="q-e">Extra por caja (armado, empaque)</label><input id="q-e" type="number" inputmode="decimal" min="0" [ngModel]="cot().extra" (ngModelChange)="setCot('extra', $event)"></div>
          <div class="campo"><label for="q-m">Margen: {{ cot().margen }}%</label><input id="q-m" type="range" min="10" max="85" step="5" [ngModel]="cot().margen" (ngModelChange)="setCot('margen', $event)"></div>
        </div>
        @let c = calculo();
        <div class="rounded-xl bg-superficie-2 p-3.5">
          <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm [&_dd]:num [&_dd]:text-right [&_dt]:text-tenue">
            <dt>Hojas para {{ c.cantidad }} {{ c.cantidad === 1 ? 'caja' : 'cajas' }}</dt><dd>{{ c.hojas }}</dd>
            <dt>Material</dt><dd>{{ $(c.material) }}</dd>
            <dt>Corte: {{ c.metros }} m por caja, {{ c.minutos }} min</dt><dd>{{ $(c.maquina) }}</dd>
            @if (c.extras) { <dt>Extras</dt><dd>{{ $(c.extras) }}</dd> }
            <dt>Costo por caja</dt><dd>{{ $(c.costoPieza) }}</dd>
            <dt class="font-semibold !text-tinta">Precio por caja</dt><dd class="text-lg font-semibold text-marca">{{ $(c.precio) }}</dd>
            <dt>Total</dt><dd class="font-semibold">{{ $(c.precio * c.cantidad) }}</dd>
          </dl>
        </div>
        <p class="text-xs text-tenue">Puedes cambiar el precio en la cotización antes de mandarla.</p>
        <ng-container pie>
          <button class="btn" (click)="verCotizar.set(false)">Cancelar</button>
          <span class="flex-1"></span>
          <button class="btn pri" (click)="cotizar()">Crear cotización</button>
        </ng-container>
      </app-hoja>
    }
  `,
})
export class Cajas implements OnInit {
  private api = inject(Api);
  private aviso = inject(AvisoService);
  private confirmar = inject(ConfirmarService);
  private router = inject(Router);
  private s = inject(SesionService);
  private ruta = inject(ActivatedRoute);
  gen = viewChild<GeneradorCajas>('gen');

  p = signal<ParamsCaja | null>(null);
  disenos = signal<DisenoCaja[]>([]);
  actual = signal<DisenoCaja | null>(null);
  verLista = signal(false);
  verGuardar = signal(false);
  verCotizar = signal(false);
  ocupado = signal(false);
  nombre = '';
  pide = '';
  pensando = signal(false);
  nota = signal('');
  puedeCotizar = computed(() => ['dueno', 'admin', 'encargado', 'vendedor'].includes(this.s.rol() ?? ''));

  cot = signal({ cantidad: 10, costoHoja: 45, velocidad: 15, tarifa: 6, extra: 0, margen: 50 });
  setCot(k: string, v: number) { this.cot.update((x) => ({ ...x, [k]: Number(v) || 0 })); }
  calculo = computed(() => {
    const p = this.p(), c = this.cot();
    const cantidad = Math.max(1, Math.min(200, Math.floor(+c.cantidad || 1)));
    if (!p) return { cantidad, hojas: 0, material: 0, maquina: 0, extras: 0, costoPieza: 0, precio: 0, metros: '0', minutos: '0' };
    const r = generarCaja(p), u = MM[p.unidad];
    const todas = Array.from({ length: cantidad }, () => r.piezas).flat();
    const hojas = acomodar(todas, p.hojaAncho * u, p.hojaAlto * u, p.separacion).hojas.length;
    const mm = r.piezas.reduce((s, x) => s + x.perimetro, 0);
    const minutos = mm / Math.max(1, +c.velocidad || 1) / 60;
    const material = hojas * (+c.costoHoja || 0);
    const maquina = minutos * cantidad * (+c.tarifa || 0);
    const extras = (+c.extra || 0) * cantidad;
    const costoPieza = (material + maquina + extras) / cantidad;
    const m = Math.min(0.95, Math.max(0, (+c.margen || 0) / 100));
    return { cantidad, hojas, material, maquina, extras, costoPieza, precio: Math.ceil(costoPieza / (1 - m)), metros: (mm / 1000).toFixed(2), minutos: (minutos * cantidad).toFixed(1) };
  });

  ngOnInit() {
    void this.cargarLista();
    // /app/cajas/<datos>: caja que armó el asistente, en base64url.
    this.ruta.paramMap.subscribe((m) => {
      const d = m.get('datos');
      if (!d) return;
      try {
        const json = atob(d.replace(/-/g, '+').replace(/_/g, '/'));
        const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0)))) as Partial<ParamsCaja>;
        setTimeout(() => { this.aplicar(p); this.actual.set(null); });
      } catch { this.aviso.error('Ese enlace de caja no es válido.'); }
    });
  }

  /** Cambia solo lo que propone la IA y respeta la hoja y la separación que ya tenías. */
  private aplicar(p: Partial<ParamsCaja>) {
    const g = this.gen();
    if (g) g.cargar({ ...g.p(), ...p });
  }

  async crearConIA() {
    const texto = this.pide.trim(), g = this.gen();
    if (texto.length < 4 || !g || this.pensando()) return;
    this.pensando.set(true);
    try {
      const x = g.p();
      const actual = this.nota() || this.actual() ? { tipo: x.tipo, unidad: x.unidad, medida: x.medida, ancho: x.ancho, fondo: x.fondo, alto: x.alto, altoTapa: x.altoTapa, divAncho: x.divAncho, divFondo: x.divFondo, material: x.material, grosor: x.grosor } : undefined;
      const r = await this.api.post<{ params: Partial<ParamsCaja>; nombre: string; nota: string; restantes: number }>('/asistente/disenar-caja', { texto, actual });
      this.aplicar(r.params);
      this.nota.set(r.nota + (r.restantes <= 3 ? ` Te quedan ${r.restantes} consultas de IA hoy.` : ''));
      if (!this.actual()) this.nombre = r.nombre;
      this.pide = '';
    } catch (e) {
      this.aviso.error(mensajeError(e));
    } finally {
      this.pensando.set(false);
    }
  }

  async cargarLista() {
    try { this.disenos.set(await this.api.get<DisenoCaja[]>('/cajas')); } catch { /* la lista no es indispensable */ }
  }

  resumen(d: ParamsCaja) {
    const tipos: Record<string, string> = { abierta: 'Sin tapa', cerrada: 'Cerrada', tapa: 'Con tapa', divisiones: 'Con divisiones', cajon: 'Cajón' };
    return `${tipos[d.tipo] ?? ''} · ${d.ancho} × ${d.fondo} × ${d.alto} ${d.unidad} · ${d.grosor} mm`;
  }

  abrir(d: DisenoCaja) {
    this.gen()?.cargar(d.datos);
    this.actual.set(d);
    this.verLista.set(false);
  }

  abrirGuardar() {
    this.nombre = this.actual()?.nombre ?? (this.nombre || this.gen()?.descripcion().split(',')[0] || '');
    this.verGuardar.set(true);
  }

  async guardar(comoNuevo: boolean) {
    const datos = this.p();
    if (!datos) return;
    this.ocupado.set(true);
    try {
      const a = this.actual();
      const body = { nombre: this.nombre.trim(), datos };
      const d = a && !comoNuevo ? await this.api.put<DisenoCaja>(`/cajas/${a.id}`, body) : await this.api.post<DisenoCaja>('/cajas', body);
      this.actual.set(d);
      this.verGuardar.set(false);
      this.aviso.ok('Diseño guardado');
      void this.cargarLista();
    } catch (e) {
      this.aviso.error(mensajeError(e));
    } finally {
      this.ocupado.set(false);
    }
  }

  async eliminar(d: DisenoCaja) {
    if (!(await this.confirmar.preguntar({ titulo: `¿Eliminar "${d.nombre}"?`, texto: 'El diseño se borra de la lista. Los archivos que ya descargaste no cambian.', accion: 'Eliminar', peligro: true }))) return;
    try {
      await this.api.del(`/cajas/${d.id}`);
      if (this.actual()?.id === d.id) this.actual.set(null);
      this.disenos.update((l) => l.filter((x) => x.id !== d.id));
    } catch (e) {
      this.aviso.error(mensajeError(e));
    }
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
    void this.router.navigate(['/app/cotizaciones/nueva'], { state: { renglon: { descripcion: g.descripcion(), cantidad: c.cantidad, precio: c.precio } } });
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
