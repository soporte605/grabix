/**
 * Generador de llaveros de nombre para corte láser. Todo en milímetros, con Y hacia arriba.
 *
 * Las letras salen de la fuente (opentype.js) y se convierten en polígonos; la base se arma
 * con operaciones de polígonos (Clipper): silueta que sigue las letras, rectángulo, óvalo o círculo,
 * más la argolla con su agujero. Tres estilos: letras encima (soldadas en una pieza, con guía marcada en la base),
 * embutidas (fondo + marco calado + letras al ras) o grabadas.
 */
import ClipperLib from 'clipper-lib';
import type { Font } from 'opentype.js';

export type Pt = [number, number];
export interface Forma { contorno: Pt[]; agujeros: Pt[][] }
export type FormaLlavero = 'silueta' | 'rectangulo' | 'ovalo' | 'circulo';
export type EstiloLlavero = 'capas' | 'embutido' | 'grabado';
export type Argolla = 'izquierda' | 'arriba' | 'ninguna';

export interface ParamsLlavero {
  /** Un nombre por renglón. */
  nombres: string;
  fuente: string;
  forma: FormaLlavero;
  estilo: EstiloLlavero;
  /** Letras encima: unir letras, acentos y puntos en una sola pieza. */
  unir: boolean;
  /** Alto de las letras (de lo más alto a lo más bajo del texto). */
  alto: number;
  /** Ancho máximo de las letras; si el nombre es largo se reduce. */
  anchoMax: number;
  /** Borde de la base alrededor de las letras. */
  margen: number;
  argolla: Argolla;
  /** Diámetro del agujero para la argolla. */
  agujero: number;
  material: string;
  grosor: number;
  grosorLetras: number;
  colorLetras: string;
  kerf: number;
  hojaAncho: number;
  hojaAlto: number;
  separacion: number;
}

export const FUENTES: { id: string; nombre: string; archivo: string; detalle: string }[] = [
  { id: 'pacifico', nombre: 'Pacifico', archivo: 'Pacifico-Regular.ttf', detalle: 'Manuscrita, letras unidas' },
  { id: 'lobster', nombre: 'Lobster', archivo: 'Lobster-Regular.ttf', detalle: 'Manuscrita gruesa' },
  { id: 'courgette', nombre: 'Courgette', archivo: 'Courgette-Regular.ttf', detalle: 'Cursiva delgada' },
  { id: 'luckiest', nombre: 'Luckiest Guy', archivo: 'LuckiestGuy-Regular.ttf', detalle: 'Bloque divertido' },
  { id: 'archivo', nombre: 'Archivo Black', archivo: 'ArchivoBlack-Regular.ttf', detalle: 'Bloque moderno' },
];

export const FORMAS: { id: FormaLlavero; nombre: string; dibujo: string }[] = [
  { id: 'silueta', nombre: 'Silueta', dibujo: '<path d="M5 22c0-6 4-9 8-9 2 0 3 1 4 2 1-3 4-5 7-5 3 0 5 2 6 4 1-1 3-2 5-2 3 0 4 3 4 6 0 4-3 6-6 6H11c-4 0-6-1-6-2z" fill="currentColor" opacity=".2"/><path d="M5 22c0-6 4-9 8-9 2 0 3 1 4 2 1-3 4-5 7-5 3 0 5 2 6 4 1-1 3-2 5-2 3 0 4 3 4 6 0 4-3 6-6 6H11c-4 0-6-1-6-2z"/><circle cx="9" cy="20" r="1.6"/>' },
  { id: 'rectangulo', nombre: 'Placa', dibujo: '<rect x="4" y="12" width="32" height="16" rx="4" fill="currentColor" opacity=".2"/><rect x="4" y="12" width="32" height="16" rx="4"/><circle cx="9" cy="20" r="1.6"/>' },
  { id: 'ovalo', nombre: 'Óvalo', dibujo: '<ellipse cx="20" cy="20" rx="16" ry="9" fill="currentColor" opacity=".2"/><ellipse cx="20" cy="20" rx="16" ry="9"/><circle cx="8" cy="20" r="1.6"/>' },
  { id: 'circulo', nombre: 'Círculo', dibujo: '<circle cx="20" cy="20" r="13" fill="currentColor" opacity=".2"/><circle cx="20" cy="20" r="13"/><circle cx="20" cy="10.5" r="1.6"/>' },
];

export const MATERIALES_LLAVERO: { id: string; nombre: string; grosor: number; kerf: number; color: string; transparente?: boolean }[] = [
  { id: 'mdf', nombre: 'MDF', grosor: 3, kerf: 0.15, color: '#c49a6c' },
  { id: 'triplay', nombre: 'Triplay', grosor: 3, kerf: 0.15, color: '#dcb985' },
  { id: 'acrilico', nombre: 'Acrílico', grosor: 3, kerf: 0.12, color: '#8fc6e8', transparente: true },
  { id: 'otro', nombre: 'Otro', grosor: 3, kerf: 0.15, color: '#c9b08f' },
];

/** Colores para las letras encima (solo para la vista 3D). */
export const COLORES_LETRAS: { id: string; nombre: string }[] = [
  { id: '#c49a6c', nombre: 'Natural' },
  { id: '#f4f1ea', nombre: 'Blanco' },
  { id: '#1f1f22', nombre: 'Negro' },
  { id: '#e0b54a', nombre: 'Dorado' },
  { id: '#c8303a', nombre: 'Rojo' },
  { id: '#e78fb3', nombre: 'Rosa' },
  { id: '#2f6fd6', nombre: 'Azul' },
];

export const HOJAS_LLAVERO: { nombre: string; ancho: number; alto: number }[] = [
  { nombre: '60 × 40 cm', ancho: 600, alto: 400 },
  { nombre: '40 × 40 cm', ancho: 400, alto: 400 },
  { nombre: '30 × 30 cm', ancho: 300, alto: 300 },
  { nombre: '90 × 60 cm', ancho: 900, alto: 600 },
  { nombre: '30 × 20 cm', ancho: 300, alto: 200 },
];

export const PARAMS_LLAVERO: ParamsLlavero = {
  nombres: 'Sofía\nMateo\nValentina', fuente: 'pacifico', forma: 'silueta', estilo: 'capas', unir: true,
  alto: 16, anchoMax: 60, margen: 3, argolla: 'izquierda', agujero: 4.5,
  material: 'mdf', grosor: 3, grosorLetras: 3, colorLetras: '#f4f1ea', kerf: 0.15,
  hojaAncho: 300, hojaAlto: 200, separacion: 2,
};

export const MAX_NOMBRES = 80;

/* ------------------------------------------------------------------ */
/* Fuentes                                                             */
/* ------------------------------------------------------------------ */

const cargadas = new Map<string, Promise<Font>>();

/** Carga la fuente una sola vez (archivos en /fuentes). */
export function cargarFuente(id: string): Promise<Font> {
  const f = FUENTES.find((x) => x.id === id) ?? FUENTES[0];
  let p = cargadas.get(f.id);
  if (!p) {
    p = Promise.all([import('opentype.js'), fetch(`/fuentes/${f.archivo}`).then((r) => {
      if (!r.ok) throw new Error('No se pudo cargar la letra');
      return r.arrayBuffer();
    })]).then(([ot, buf]) => (ot.default ?? ot).parse(buf));
    p.catch(() => cargadas.delete(f.id));
    cargadas.set(f.id, p);
  }
  return p;
}

/* ------------------------------------------------------------------ */
/* Polígonos                                                           */
/* ------------------------------------------------------------------ */

const S = 1000;
const C = ClipperLib;
type CPaths = { X: number; Y: number }[][];
const aC = (r: Pt[][]): CPaths => r.map((a) => a.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) })));
const deC = (r: CPaths): Pt[][] => r.filter((a) => a.length > 2).map((a) => a.map((p) => [p.X / S, p.Y / S] as Pt));

function operar(tipo: number, a: Pt[][], b: Pt[][] = [], relleno = C.PolyFillType.pftNonZero): Pt[][] {
  const c = new C.Clipper();
  c.AddPaths(aC(a), C.PolyType.ptSubject, true);
  if (b.length) c.AddPaths(aC(b), C.PolyType.ptClip, true);
  const sol: CPaths = [];
  c.Execute(tipo, sol, relleno, C.PolyFillType.pftNonZero);
  return deC(sol);
}
const unir = (a: Pt[][], b: Pt[][] = []) => operar(C.ClipType.ctUnion, a, b);
const restar = (a: Pt[][], b: Pt[][]) => operar(C.ClipType.ctDifference, a, b);

/** Agranda (d > 0) o adelgaza los polígonos con esquinas redondas. */
function desplazar(r: Pt[][], d: number): Pt[][] {
  if (!d) return r;
  const o = new C.ClipperOffset(2, 0.03 * S);
  o.AddPaths(aC(r), C.JoinType.jtRound, C.EndType.etClosedPolygon);
  const sol: CPaths = [];
  o.Execute(sol, d * S);
  return deC(C.Clipper.CleanPolygons(sol, 0.01 * S));
}

/** Separa contornos y huecos (para la vista 3D). */
function formas(r: Pt[][]): Forma[] {
  const c = new C.Clipper();
  c.AddPaths(aC(r), C.PolyType.ptSubject, true);
  const arbol = new C.PolyTree();
  c.Execute(C.ClipType.ctUnion, arbol, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  const out: Forma[] = [];
  const pt = (a: { X: number; Y: number }[]) => a.map((p) => [p.X / S, p.Y / S] as Pt);
  const recorrer = (n: ReturnType<typeof arbol.Childs>[number]) => {
    out.push({ contorno: pt(n.Contour()), agujeros: n.Childs().map((h) => pt(h.Contour())) });
    for (const h of n.Childs()) for (const x of h.Childs()) recorrer(x);
  };
  for (const n of arbol.Childs()) recorrer(n);
  return out;
}

function caja(r: Pt[][]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const a of r) for (const [x, y] of a) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x0 === Infinity ? { x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0 } : { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

function area(a: Pt[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) { const [x1, y1] = a[i], [x2, y2] = a[(i + 1) % a.length]; s += x1 * y2 - x2 * y1; }
  return s / 2;
}
const perimetro = (r: Pt[][]) => r.reduce((s, a) => s + a.reduce((t, p, i) => { const q = a[(i + 1) % a.length]; return t + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0), 0);

function circulo(cx: number, cy: number, r: number, n = 48): Pt[] {
  return Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)] as Pt);
}
function elipse(cx: number, cy: number, a: number, b: number, n = 96): Pt[] {
  return Array.from({ length: n }, (_, i) => [cx + a * Math.cos((i / n) * Math.PI * 2), cy + b * Math.sin((i / n) * Math.PI * 2)] as Pt);
}
function rectRedondo(x: number, y: number, w: number, h: number, r: number): Pt[] {
  r = Math.max(0.1, Math.min(r, w / 2, h / 2));
  const out: Pt[] = [];
  const esq: [number, number, number][] = [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]];
  for (const [cx, cy, a0] of esq) for (let i = 0; i <= 8; i++) { const a = ((a0 + (i / 8) * 90) * Math.PI) / 180; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}

function rect(x: number, y: number, w: number, h: number): Pt[] {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

/** Dónde cruza una línea los anillos: eje 1 = línea horizontal y = v (da las x); eje 0 = vertical x = v (da las y). */
function cortes(r: Pt[][], v: number, eje: 0 | 1): number[] {
  const out: number[] = [], o = 1 - eje;
  for (const a of r) for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length];
    if ((p[eje] <= v) !== (q[eje] <= v)) out.push(p[o] + ((v - p[eje]) / (q[eje] - p[eje])) * (q[o] - p[o]));
  }
  return out.sort((x, y) => x - y);
}

/**
 * Suelda las letras en una sola pieza: las engorda un poco y agrega puentes finos
 * hacia las que no se tocan (letras sueltas, acentos, puntos de la i, palabras separadas).
 */
export function soldar(letras: Pt[][], H: number): Pt[][] {
  let r = desplazar(letras, Math.min(0.45, Math.max(0.25, H * 0.02)));
  const g = Math.max(1.2, H * 0.1);
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    const comps = formas(r).map((f) => ({ an: [f.contorno, ...f.agujeros], b: caja([f.contorno]), a: Math.abs(area(f.contorno)) })).sort((x, y) => y.a - x.a);
    if (comps.length <= 1) break;
    const main = comps[0];
    const puentes: Pt[][] = [];
    // Una por vuelta: la más cercana a la pieza principal, para que el puente no cruce otras letras.
    const dist = (c: (typeof comps)[number]) => Math.max(0, c.b.x0 - main.b.x1, main.b.x0 - c.b.x1) + Math.max(0, c.b.y0 - main.b.y1, main.b.y0 - c.b.y1);
    const c = comps.slice(1).reduce((x, y) => (dist(y) < dist(x) ? y : x));
    {
      const solape = Math.min(c.b.x1, main.b.x1) - Math.max(c.b.x0, main.b.x0);
      let hecho = false;
      if (solape > c.b.w * 0.4) {
        // Encima o debajo (acentos, puntos): puente vertical.
        const w = Math.min(1.6, Math.max(0.9, c.b.w * 0.5));
        const x = (Math.max(c.b.x0, main.b.x0) + Math.min(c.b.x1, main.b.x1)) / 2;
        const ym = cortes(main.an, x, 0), yc = cortes(c.an, x, 0);
        const cy = (c.b.y0 + c.b.y1) / 2;
        const bajo = ym.filter((y) => y < cy), sobre = ym.filter((y) => y > cy);
        if (yc.length && bajo.length) { const y1 = Math.max(...bajo), y2 = Math.min(...yc); puentes.push(rect(x - w / 2, y1 - 0.5, w, y2 - y1 + 1)); hecho = true; }
        else if (yc.length && sobre.length) { const y1 = Math.min(...sobre), y2 = Math.max(...yc); puentes.push(rect(x - w / 2, y2 - 0.5, w, y1 - y2 + 1)); hecho = true; }
      } else {
        // A un lado (letras sueltas o palabras): puente horizontal donde las dos tienen material.
        const izq = c.b.x0 + c.b.x1 < main.b.x0 + main.b.x1;
        const y0 = Math.max(c.b.y0, main.b.y0), y1 = Math.min(c.b.y1, main.b.y1);
        for (const f of [0.45, 0.3, 0.6, 0.2, 0.75]) {
          if (y1 <= y0) break;
          const y = y0 + (y1 - y0) * f;
          const xm = cortes(main.an, y, 1), xc = cortes(c.an, y, 1);
          if (!xm.length || !xc.length) continue;
          const xa = izq ? Math.max(...xc) : Math.max(...xm.filter((x) => x < Math.min(...xc)), -Infinity);
          const xb = izq ? Math.min(...xm.filter((x) => x > xa), Infinity) : Math.min(...xc);
          if (!Number.isFinite(xa) || !Number.isFinite(xb) || xb <= xa) continue;
          puentes.push(rect(xa - 0.5, y - g / 2, xb - xa + 1, g));
          hecho = true;
          break;
        }
      }
      if (!hecho) {
        // Último recurso: barra entre los centros.
        const ax = (c.b.x0 + c.b.x1) / 2, bx = (main.b.x0 + main.b.x1) / 2, y = H * 0.42;
        puentes.push(rect(Math.min(ax, bx), y - g / 2, Math.abs(bx - ax) + 0.01, g), rect(ax - g / 2, Math.min(y, (c.b.y0 + c.b.y1) / 2), g, Math.abs((c.b.y0 + c.b.y1) / 2 - y) + 0.01));
      }
    }
    r = unir(r, puentes);
  }
  return r;
}

/** Contornos de un texto (en unidades de la fuente escaladas a `tam`), con Y hacia abajo como en la fuente. */
function anillosTexto(font: Font, texto: string, tam: number): Pt[][] {
  const out: Pt[][] = [];
  let act: Pt[] = [];
  let px = 0, py = 0;
  const paso = (x: number, y: number) => Math.max(2, Math.min(16, Math.ceil(Math.hypot(x - px, y - py) / (tam * 0.02))));
  for (const c of font.getPath(texto, 0, 0, tam, { kerning: true }).commands) {
    if (c.type === 'M') { if (act.length > 2) out.push(act); act = [[c.x, c.y]]; px = c.x; py = c.y; }
    else if (c.type === 'L') { act.push([c.x, c.y]); px = c.x; py = c.y; }
    else if (c.type === 'Q') {
      const n = paso(c.x, c.y);
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; act.push([u * u * px + 2 * u * t * c.x1 + t * t * c.x, u * u * py + 2 * u * t * c.y1 + t * t * c.y]); }
      px = c.x; py = c.y;
    } else if (c.type === 'C') {
      const n = paso(c.x, c.y);
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        act.push([u * u * u * px + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x, u * u * u * py + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y]);
      }
      px = c.x; py = c.y;
    } else if (c.type === 'Z') { if (act.length > 2) out.push(act); act = []; }
  }
  if (act.length > 2) out.push(act);
  return out;
}

/* ------------------------------------------------------------------ */
/* Llaveros                                                            */
/* ------------------------------------------------------------------ */

export interface Llavero {
  texto: string;
  /** Base con su agujero (para la vista 3D). */
  base: Forma[];
  letras: Forma[];
  /** Líneas de corte con kerf. */
  corteBase: Pt[][];
  corteLetras: Pt[][];
  /** Letras sin kerf, para grabar. */
  grabado: Pt[][];
  /** Embutido: marco con las letras caladas (va sobre la base). */
  marco: Forma[];
  corteMarco: Pt[][];
  /** Guía marcada en la base, un poco más chica que las letras para que quede tapada. */
  guia: Pt[][];
  ancho: number;
  alto: number;
  /** Centro del agujero (para poner la argolla en 3D). */
  argolla: { x: number; y: number; r: number; arriba: boolean } | null;
}

export interface PiezaLlavero { nombre: string; grupo: 'base' | 'letras'; corte: Pt[][]; grabado: Pt[][]; marcado: Pt[][]; ancho: number; alto: number; area: number; perimetro: number }

export interface ResultadoLlaveros {
  llaveros: Llavero[];
  piezas: PiezaLlavero[];
  errores: string[];
  avisos: string[];
}

export function listaNombres(p: ParamsLlavero) {
  return p.nombres.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, MAX_NOMBRES);
}

function unLlavero(font: Font, texto: string, p: ParamsLlavero): Llavero | null {
  const crudo = unir(anillosTexto(font, texto, 100));
  const b0 = caja(crudo);
  if (!b0.w || !b0.h) return null;
  const alto = Math.max(4, +p.alto || 16), anchoMax = Math.max(10, +p.anchoMax || 60);
  let s = Math.min(alto / b0.h, anchoMax / b0.w);
  // En círculo, el círculo completo (no solo las letras) cabe en el ancho máximo.
  if (p.forma === 'circulo') s = Math.min(s, Math.max(2, anchoMax / 2 - Math.max(0.5, +p.margen || 0)) / Math.hypot(b0.w / 2, b0.h / 2));
  // Escala y voltea (la fuente tiene Y hacia abajo); las letras quedan con su esquina en (0, 0).
  const letras = crudo.map((a) => a.map(([x, y]) => [(x - b0.x0) * s, (b0.y1 - y) * s] as Pt));
  const W = b0.w * s, H = b0.h * s;
  const m = Math.max(0.5, +p.margen || 0);

  let base: Pt[][];
  if (p.forma === 'rectangulo') base = [rectRedondo(-m, -m, W + 2 * m, H + 2 * m, Math.min(m * 1.8, (H + 2 * m) / 2))];
  else if (p.forma === 'ovalo') {
    const a = W / 2 + m + H * 0.35;
    const b = (H / 2 + m) / Math.sqrt(Math.max(0.2, 1 - (W / 2 / a) ** 2));
    base = [elipse(W / 2, H / 2, a, b)];
  } else if (p.forma === 'circulo') base = [circulo(W / 2, H / 2, Math.hypot(W / 2, H / 2) + m, 96)];
  else {
    // Silueta: las letras engordadas, con un puente por en medio para que salga en una sola pieza.
    const puente = rectRedondo(H * 0.1, H * 0.32, Math.max(0.2, W - H * 0.2), H * 0.36, H * 0.18);
    const gorda = formas(desplazar(unir(letras, [puente]), m));
    const mayor = gorda.sort((x, y) => Math.abs(area(y.contorno)) - Math.abs(area(x.contorno)))[0];
    base = mayor ? [mayor.contorno] : [rectRedondo(-m, -m, W + 2 * m, H + 2 * m, m)];
  }

  let argolla: Llavero['argolla'] = null;
  if (p.argolla !== 'ninguna') {
    const r = Math.max(1, (+p.agujero || 4.5) / 2);
    const R = r + Math.max(2.2, m * 0.8);
    const bb = caja(base);
    const arriba = p.argolla === 'arriba';
    // El agujero queda fuera de las letras, con al menos 1.5 mm de material.
    const cx = arriba ? W / 2 : Math.min(bb.x0 - R * 0.15, -(r + 1.5));
    const cy = arriba ? Math.max(bb.y1 + R * 0.15, H + r + 1.5) : H / 2;
    const puente = arriba ? rectRedondo(cx - R * 0.8, cy - R * 1.6, R * 1.6, R * 1.6, R * 0.3) : rectRedondo(cx, cy - R * 0.8, R * 1.6, R * 1.6, R * 0.3);
    base = restar(unir(base, [circulo(cx, cy, R), puente]), [circulo(cx, cy, r)]);
    argolla = { x: cx, y: cy, r, arriba };
  }

  const k = Math.max(0, +p.kerf || 0) / 2;
  const bb = caja(base);
  const mover = (r: Pt[][]) => r.map((a) => a.map(([x, y]) => [x - bb.x0, y - bb.y0] as Pt));
  // Letras encima (si se pide) y embutidas salen soldadas en una pieza.
  const soldadas = p.estilo === 'embutido' || (p.estilo === 'capas' && p.unir !== false);
  const baseN = mover(base), letrasN = mover(letras), piezaLetras = soldadas ? soldar(letrasN, H) : letrasN;
  if (argolla) { argolla.x -= bb.x0; argolla.y -= bb.y0; }
  const marco = p.estilo === 'embutido' ? restar(baseN, piezaLetras) : [];
  return {
    texto, argolla,
    base: formas(baseN), letras: formas(p.estilo === 'grabado' ? letrasN : piezaLetras),
    corteBase: desplazar(baseN, k), corteLetras: desplazar(piezaLetras, k), grabado: letrasN,
    marco: formas(marco), corteMarco: desplazar(marco, k),
    guia: p.estilo === 'capas' ? desplazar(piezaLetras, -0.5) : [],
    ancho: bb.w, alto: bb.h,
  };
}

export function generarLlaveros(font: Font | null, p: ParamsLlavero): ResultadoLlaveros {
  const errores: string[] = [], avisos: string[] = [];
  const nombres = listaNombres(p);
  if (!nombres.length) errores.push('Escribe al menos un nombre.');
  if (!font) return { llaveros: [], piezas: [], errores, avisos };
  if (p.nombres.split('\n').filter((x) => x.trim()).length > MAX_NOMBRES) avisos.push(`Se toman los primeros ${MAX_NOMBRES} nombres.`);
  if (+p.alto < 9) avisos.push('Letras de menos de 9 mm de alto pueden quebrarse; súbele al alto o usa una letra gruesa.');
  if (p.argolla !== 'ninguna' && +p.agujero < 3) avisos.push('Un agujero de menos de 3 mm es difícil de usar con argolla.');

  const llaveros: Llavero[] = [];
  const piezas: PiezaLlavero[] = [];
  for (const t of nombres) {
    const l = unLlavero(font, t, p);
    if (!l) continue;
    llaveros.push(l);
    const ab = Math.abs, ar = (r: Pt[][]) => ab(r.reduce((s, a) => s + area(a), 0));
    const emb = p.estilo === 'embutido';
    piezas.push({ nombre: emb ? `${t} (fondo)` : t, grupo: 'base', corte: l.corteBase, grabado: p.estilo === 'grabado' ? l.grabado : [], marcado: l.guia, ancho: l.ancho, alto: l.alto, area: ar(l.corteBase), perimetro: perimetro(l.corteBase) + perimetro(l.guia) * 0.3 });
    if (emb) piezas.push({ nombre: `${t} (marco)`, grupo: 'base', corte: l.corteMarco, grabado: [], marcado: [], ancho: l.ancho, alto: l.alto, area: ar(l.corteMarco), perimetro: perimetro(l.corteMarco) });
    if (p.estilo !== 'grabado') {
      const b = caja(l.corteLetras);
      const corte = l.corteLetras.map((a) => a.map(([x, y]) => [x - b.x0, y - b.y0] as Pt));
      piezas.push({ nombre: `${t} (letras)`, grupo: 'letras', corte, grabado: [], marcado: [], ancho: b.w, alto: b.h, area: ar(corte), perimetro: perimetro(corte) });
    }
  }
  if (nombres.length && !llaveros.length) errores.push('Esa letra no tiene esos caracteres. Prueba con otra.');
  return { llaveros, piezas, errores, avisos };
}

/* ------------------------------------------------------------------ */
/* Acomodo y archivos                                                  */
/* ------------------------------------------------------------------ */

export interface ColocadaL { pieza: PiezaLlavero; x: number; y: number; girada: boolean }
export interface HojaL { grupo: 'base' | 'letras'; colocadas: ColocadaL[] }
export interface AcomodoL { hojas: HojaL[]; noCaben: PiezaLlavero[]; ancho: number; alto: number; aprovechamiento: number }

/** Acomodo por renglones; las bases y las letras van en hojas distintas (pueden ser de otro material). */
export function acomodarLlaveros(piezas: PiezaLlavero[], W: number, H: number, sep: number): AcomodoL {
  const hojas: HojaL[] = [];
  const noCaben: PiezaLlavero[] = [];
  for (const grupo of ['base', 'letras'] as const) {
    const items = piezas.filter((p) => p.grupo === grupo).map((p) => {
      const gira = p.ancho + 2 * sep > W && p.alto + 2 * sep <= W;
      return { p, w: gira ? p.alto : p.ancho, h: gira ? p.ancho : p.alto, gira };
    }).sort((a, b) => b.h - a.h || b.w - a.w);
    let hoja: HojaL | null = null;
    let x = sep, y = sep, renglon = 0;
    for (const it of items) {
      if (it.w + 2 * sep > W || it.h + 2 * sep > H) { noCaben.push(it.p); continue; }
      if (hoja && x + it.w + sep > W) { x = sep; y += renglon + sep; renglon = 0; }
      if (!hoja || y + it.h + sep > H) { hoja = { grupo, colocadas: [] }; hojas.push(hoja); x = sep; y = sep; renglon = 0; }
      hoja.colocadas.push({ pieza: it.p, x, y, girada: it.gira });
      x += it.w + sep;
      renglon = Math.max(renglon, it.h);
    }
  }
  const area = piezas.filter((p) => !noCaben.includes(p)).reduce((s, p) => s + p.area, 0);
  return { hojas, noCaben, ancho: W, alto: H, aprovechamiento: hojas.length ? area / (hojas.length * W * H) : 0 };
}

/** Contornos de una pieza colocada, con Y hacia abajo (como en el SVG). */
function colocar(c: ColocadaL, r: Pt[][]): Pt[][] {
  const h = c.pieza.alto;
  return r.map((a) => a.map(([x, y]) => (c.girada ? [c.x + y, c.y + x] : [c.x + x, c.y + (h - y)]) as Pt));
}

const n3 = (n: number) => +n.toFixed(3);
const d = (r: Pt[][]) => r.map((a) => 'M' + a.map(([x, y]) => `${n3(x)} ${n3(y)}`).join(' L') + 'Z').join(' ');

/** SVG en mm: corte en rojo de 0.1 mm, marcado (guía, poca potencia) en azul y grabado en negro relleno. */
export function svgLlaveros(a: AcomodoL, i: number, vista = false): string {
  const { ancho: W, alto: H } = a;
  const hoja = a.hojas[i];
  const corte = hoja.colocadas.map((c) => `<path d="${d(colocar(c, c.pieza.corte))}"/>`).join('\n');
  const grab = hoja.colocadas.filter((c) => c.pieza.grabado.length).map((c) => `<path d="${d(colocar(c, c.pieza.grabado))}"/>`).join('\n');
  const marca = hoja.colocadas.filter((c) => c.pieza.marcado.length).map((c) => `<path d="${d(colocar(c, c.pieza.marcado))}"/>`).join('\n');
  if (vista) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><rect width="${W}" height="${H}" class="hoja"/><g class="piezas" fill-rule="evenodd">${corte}</g>${grab ? `<g class="grabado" fill-rule="evenodd">${grab}</g>` : ''}${marca ? `<g class="marcado" fill="none">${marca}</g>` : ''}</svg>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n`
    + (grab ? `<g id="grabado" fill="#000000" fill-rule="evenodd" stroke="none">\n${grab}\n</g>\n` : '')
    + (marca ? `<g id="marcado" fill="none" stroke="#0000ff" stroke-width="0.1">\n${marca}\n</g>\n` : '')
    + `<g id="corte" fill="none" stroke="#ff0000" stroke-width="0.1">\n${corte}\n</g>\n</svg>\n`;
}

/** DXF R12 con capas CORTE (rojo), MARCADO (azul) y GRABADO (negro). Y hacia arriba. */
export function dxfLlaveros(a: AcomodoL, i: number): string {
  const H = a.alto;
  const o: string[] = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '3',
    '0', 'LAYER', '2', 'CORTE', '70', '0', '62', '1', '6', 'CONTINUOUS', '0', 'LAYER', '2', 'GRABADO', '70', '0', '62', '7', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'MARCADO', '70', '0', '62', '5', '6', 'CONTINUOUS',
    '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  const lineas = (r: Pt[][], capa: string) => {
    for (const an of r) an.forEach((p, j) => {
      const q = an[(j + 1) % an.length];
      o.push('0', 'LINE', '8', capa, '10', `${n3(p[0])}`, '20', `${n3(H - p[1])}`, '30', '0', '11', `${n3(q[0])}`, '21', `${n3(H - q[1])}`, '31', '0');
    });
  };
  for (const c of a.hojas[i].colocadas) {
    if (c.pieza.grabado.length) lineas(colocar(c, c.pieza.grabado), 'GRABADO');
    if (c.pieza.marcado.length) lineas(colocar(c, c.pieza.marcado), 'MARCADO');
    lineas(colocar(c, c.pieza.corte), 'CORTE');
  }
  o.push('0', 'ENDSEC', '0', 'EOF');
  return o.join('\r\n') + '\r\n';
}

export function descripcionLlaveros(p: ParamsLlavero, r: ResultadoLlaveros) {
  const f = FUENTES.find((x) => x.id === p.fuente)?.nombre ?? '';
  const forma = FORMAS.find((x) => x.id === p.forma)?.nombre.toLowerCase() ?? '';
  const mat = MATERIALES_LLAVERO.find((m) => m.id === p.material)?.nombre ?? 'MDF';
  const n = r.llaveros.length;
  const medida = n ? `${Math.round(Math.max(...r.llaveros.map((l) => l.ancho)))} × ${Math.round(Math.max(...r.llaveros.map((l) => l.alto)))} mm` : '';
  return `Llavero de nombre ${p.estilo === 'capas' ? 'con letras encima' : p.estilo === 'embutido' ? 'con letras embutidas' : 'grabado'}, ${forma}, letra ${f}, ${medida}, ${mat} ${p.grosor} mm`;
}
