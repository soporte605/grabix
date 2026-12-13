/**
 * Acomodo de piezas en la hoja (nesting) para corte láser.
 *
 * - Lee archivos SVG y DXF y los convierte en trazos (polilíneas en mm, Y hacia abajo).
 * - Separa el dibujo en piezas: cada contorno de corte exterior con sus huecos y lo que lleva grabado.
 * - Acomoda las piezas con su forma real (no solo el rectángulo): cada pieza se convierte en una
 *   cuadrícula fina y se busca el primer lugar libre, arriba a la izquierda, probando giros.
 *   Las piezas chicas pueden quedar dentro de los huecos de las grandes.
 * - Exporta cada hoja en SVG o DXF conservando corte, marcado y grabado.
 */
import ClipperLib from 'clipper-lib';

export type Pt = [number, number];
export type TipoTrazo = 'corte' | 'marcado' | 'grabado';
export interface Trazo { pts: Pt[]; cerrado: boolean; tipo: TipoTrazo; color: string }

export interface UnidadArchivo { id: string; nombre: string; f: number }

/** Un archivo subido (o traído de otro generador), con sus trazos tal como venían. */
export interface ArchivoA {
  id: string;
  nombre: string;
  formato: 'svg' | 'dxf';
  /** Trazos en unidades del archivo (Y hacia abajo). */
  crudo: Trazo[];
  unidades: UnidadArchivo[];
  unidad: string;
  copias: number;
  separar: boolean;
  avisos: string[];
}

export interface PiezaA {
  nombre: string;
  trazos: Trazo[];
  ancho: number;
  alto: number;
  /** Área de material (mm²). */
  area: number;
  /** Largo de corte (mm). */
  corte: number;
  /** Silueta de material con sus huecos y solo el exterior (para acomodar). */
  huella: Pt[][];
  exterior: Pt[][];
}

/* ------------------------------------------------------------------ */
/* Utilidades geométricas                                              */
/* ------------------------------------------------------------------ */

const S = 1000;
const C = ClipperLib;
type CPaths = { X: number; Y: number }[][];
const aC = (r: Pt[][]): CPaths => r.map((a) => a.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) })));
const deC = (r: CPaths): Pt[][] => r.filter((a) => a.length > 2).map((a) => a.map((p) => [p.X / S, p.Y / S] as Pt));

export function areaDe(a: Pt[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) { const [x1, y1] = a[i], [x2, y2] = a[(i + 1) % a.length]; s += x1 * y2 - x2 * y1; }
  return s / 2;
}

function largo(t: Trazo) {
  let s = 0;
  const n = t.pts.length;
  for (let i = 1; i < n; i++) s += Math.hypot(t.pts[i][0] - t.pts[i - 1][0], t.pts[i][1] - t.pts[i - 1][1]);
  if (t.cerrado && n > 2) s += Math.hypot(t.pts[0][0] - t.pts[n - 1][0], t.pts[0][1] - t.pts[n - 1][1]);
  return s;
}

function dentro([x, y]: Pt, poli: Pt[]) {
  let c = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i], [xj, yj] = poli[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function cajaDe(r: Pt[][]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const a of r) for (const [x, y] of a) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x0 === Infinity ? { x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0 } : { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/** Une polígonos; con evenOdd los contornos dentro de otros cuentan como huecos. */
function unir(r: Pt[][], evenOdd: boolean): Pt[][] {
  if (!r.length) return [];
  const c = new C.Clipper();
  c.AddPaths(aC(r), C.PolyType.ptSubject, true);
  const sol: CPaths = [];
  const f = evenOdd ? C.PolyFillType.pftEvenOdd : C.PolyFillType.pftNonZero;
  c.Execute(C.ClipType.ctUnion, sol, f, f);
  return deC(sol);
}

/** Contornos exteriores y huecos de una silueta. */
function arbol(r: Pt[][]): { exterior: Pt[][]; todo: Pt[][] } {
  const c = new C.Clipper();
  c.AddPaths(aC(r), C.PolyType.ptSubject, true);
  const t = new C.PolyTree();
  c.Execute(C.ClipType.ctUnion, t, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  const exterior: Pt[][] = [], todo: Pt[][] = [];
  const pt = (a: { X: number; Y: number }[]) => a.map((p) => [p.X / S, p.Y / S] as Pt);
  const ir = (n: ReturnType<typeof t.Childs>[number]) => {
    const e = pt(n.Contour());
    if (e.length > 2) { exterior.push(e); todo.push(e); }
    for (const h of n.Childs()) {
      const hh = pt(h.Contour());
      if (hh.length > 2) todo.push(hh);
      for (const x of h.Childs()) ir(x);
    }
  };
  for (const n of t.Childs()) ir(n);
  return { exterior, todo };
}

function desplazar(r: Pt[][], d: number): Pt[][] {
  if (!d || !r.length) return r;
  const o = new C.ClipperOffset(2, 0.05 * S);
  o.AddPaths(aC(r), C.JoinType.jtRound, C.EndType.etClosedPolygon);
  const sol: CPaths = [];
  o.Execute(sol, d * S);
  return deC(C.Clipper.CleanPolygons(sol, 0.02 * S));
}

function engrosar(lineas: Pt[][], d: number): Pt[][] {
  if (!lineas.length) return [];
  const o = new C.ClipperOffset(2, 0.05 * S);
  o.AddPaths(aC(lineas), C.JoinType.jtRound, C.EndType.etOpenRound);
  const sol: CPaths = [];
  o.Execute(sol, d * S);
  return deC(sol);
}

/* ------------------------------------------------------------------ */
/* Colores                                                             */
/* ------------------------------------------------------------------ */

const NOMBRES: Record<string, string> = {
  black: '#000000', white: '#ffffff', red: '#ff0000', lime: '#00ff00', green: '#008000', blue: '#0000ff', yellow: '#ffff00',
  cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff', gray: '#808080', grey: '#808080', orange: '#ffa500',
  silver: '#c0c0c0', maroon: '#800000', navy: '#000080', purple: '#800080', teal: '#008080', olive: '#808000',
};

/** Color a #rrggbb; null si es "none". */
function color(v: string | null | undefined): string | null {
  if (v == null) return null;
  const s = v.trim().toLowerCase();
  if (!s || s === 'none' || s === 'transparent') return null;
  if (NOMBRES[s]) return NOMBRES[s];
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return '#' + m[1].split('').map((c) => c + c).join('');
  m = s.match(/^#([0-9a-f]{6})/);
  if (m) return '#' + m[1];
  m = s.match(/^rgba?\(([^)]*)\)/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map((x) => (x.endsWith('%') ? (parseFloat(x) * 255) / 100 : parseFloat(x)));
    if (p.length === 3 && p.every((x) => !isNaN(x))) return '#' + p.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
  }
  return '#000000'; // degradados, currentColor y otros: se toman como negro.
}

function esRojo(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return r >= 190 && g <= 90 && b <= 90;
}

/* ------------------------------------------------------------------ */
/* SVG                                                                 */
/* ------------------------------------------------------------------ */

type Mat = [number, number, number, number, number, number];
const ID: Mat = [1, 0, 0, 1, 0, 0];
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const aplicar = (m: Mat, [x, y]: Pt): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function transformacion(s: string | null): Mat {
  let m: Mat = ID;
  if (!s) return m;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let r: RegExpExecArray | null;
  while ((r = re.exec(s))) {
    const a = (r[2].match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
    let t: Mat = ID;
    switch (r[1]) {
      case 'matrix': if (a.length === 6) t = a as Mat; break;
      case 'translate': t = [1, 0, 0, 1, a[0] || 0, a[1] || 0]; break;
      case 'scale': t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0]; break;
      case 'rotate': {
        const g = ((a[0] || 0) * Math.PI) / 180, c = Math.cos(g), s2 = Math.sin(g);
        const rot: Mat = [c, s2, -s2, c, 0, 0];
        t = a.length >= 3 ? mul(mul([1, 0, 0, 1, a[1], a[2]], rot), [1, 0, 0, 1, -a[1], -a[2]]) : rot;
        break;
      }
      case 'skewX': t = [1, 0, Math.tan(((a[0] || 0) * Math.PI) / 180), 1, 0, 0]; break;
      case 'skewY': t = [1, Math.tan(((a[0] || 0) * Math.PI) / 180), 0, 1, 0, 0]; break;
    }
    m = mul(m, t);
  }
  return m;
}

/** Convierte el atributo d de un path en polilíneas. seg = largo de cada tramo al aplanar curvas. */
export function rutaD(d: string, seg: number): { pts: Pt[]; cerrado: boolean }[] {
  const tk = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? [];
  const out: { pts: Pt[]; cerrado: boolean }[] = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  let cx = 0, cy = 0, prev = '';
  let cur: Pt[] = [];
  const letra = (t: string) => /^[a-zA-Z]$/.test(t);
  const hayNum = () => i < tk.length && !letra(tk[i]);
  const num = () => parseFloat(tk[i++]);
  const fin = (cerrado: boolean) => { if (cur.length > 1) out.push({ pts: cur, cerrado }); cur = []; };
  const pasos = (L: number) => Math.min(200, Math.max(3, Math.ceil(L / seg)));
  const inicio = () => { if (!cur.length) cur = [[x, y]]; };
  const cubica = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    inicio();
    const L = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
    const n = pasos(L), x0 = x, y0 = y;
    for (let k = 1; k <= n; k++) {
      const t = k / n, u = 1 - t;
      cur.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    x = x3; y = y3;
  };
  const cuadratica = (x1: number, y1: number, x2: number, y2: number) => {
    inicio();
    const L = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1);
    const n = pasos(L), x0 = x, y0 = y;
    for (let k = 1; k <= n; k++) {
      const t = k / n, u = 1 - t;
      cur.push([u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2]);
    }
    x = x2; y = y2;
  };
  const arco = (rx: number, ry: number, rotDeg: number, grande: number, barrido: number, x2: number, y2: number) => {
    inicio();
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry || (x === x2 && y === y2)) { if (x !== x2 || y !== y2) cur.push([x2, y2]); x = x2; y = y2; return; }
    const fi = (rotDeg * Math.PI) / 180, cf = Math.cos(fi), sf = Math.sin(fi);
    const dx = (x - x2) / 2, dy = (y - y2) / 2;
    const x1p = cf * dx + sf * dy, y1p = -sf * dx + cf * dy;
    const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const num2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let co = Math.sqrt(Math.max(0, num2 / den));
    if (grande === barrido) co = -co;
    const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
    const ccx = cf * cxp - sf * cyp + (x + x2) / 2, ccy = sf * cxp + cf * cyp + (y + y2) / 2;
    const ang = (ux: number, uy: number, vx: number, vy: number) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!barrido && dt > 0) dt -= 2 * Math.PI;
    else if (barrido && dt < 0) dt += 2 * Math.PI;
    const n = pasos(Math.abs(dt) * Math.max(rx, ry));
    for (let k = 1; k <= n; k++) {
      const t = t1 + (dt * k) / n;
      const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
      cur.push([cf * ex - sf * ey + ccx, sf * ex + cf * ey + ccy]);
    }
    x = x2; y = y2;
  };

  while (i < tk.length) {
    if (letra(tk[i])) {
      cmd = tk[i++];
      if (cmd === 'Z' || cmd === 'z') {
        fin(true);
        x = sx; y = sy;
        prev = 'Z';
        continue;
      }
    } else if (!cmd || cmd === 'Z' || cmd === 'z') { i++; continue; }
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    const U = cmd.toUpperCase();
    if (!hayNum()) { cmd = ''; continue; }
    switch (U) {
      case 'M': {
        fin(false);
        x = ox + num(); y = oy + num();
        sx = x; sy = y;
        cur = [[x, y]];
        cmd = rel ? 'l' : 'L';
        break;
      }
      case 'L': { inicio(); x = ox + num(); y = oy + num(); cur.push([x, y]); break; }
      case 'H': { inicio(); x = ox + num(); cur.push([x, y]); break; }
      case 'V': { inicio(); y = (rel ? y : 0) + num(); cur.push([x, y]); break; }
      case 'C': {
        const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num(), x3 = ox + num(), y3 = oy + num();
        cubica(x1, y1, x2, y2, x3, y3); cx = x2; cy = y2;
        break;
      }
      case 'S': {
        const x1 = prev === 'C' || prev === 'S' ? 2 * x - cx : x, y1 = prev === 'C' || prev === 'S' ? 2 * y - cy : y;
        const x2 = ox + num(), y2 = oy + num(), x3 = ox + num(), y3 = oy + num();
        cubica(x1, y1, x2, y2, x3, y3); cx = x2; cy = y2;
        break;
      }
      case 'Q': {
        const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num();
        cuadratica(x1, y1, x2, y2); cx = x1; cy = y1;
        break;
      }
      case 'T': {
        const x1 = prev === 'Q' || prev === 'T' ? 2 * x - cx : x, y1 = prev === 'Q' || prev === 'T' ? 2 * y - cy : y;
        const x2 = ox + num(), y2 = oy + num();
        cuadratica(x1, y1, x2, y2); cx = x1; cy = y1;
        break;
      }
      case 'A': {
        const rx = num(), ry = num(), rot = num(), fa = num(), fs = num(), x2 = ox + num(), y2 = oy + num();
        arco(rx, ry, rot, fa ? 1 : 0, fs ? 1 : 0, x2, y2);
        break;
      }
      default: i++;
    }
    if (isNaN(x) || isNaN(y)) break;
    prev = U;
  }
  fin(false);
  return out;
}

const IGNORAR = new Set(['defs', 'clippath', 'mask', 'symbol', 'marker', 'pattern', 'metadata', 'title', 'desc', 'style', 'script', 'foreignobject', 'image', 'lineargradient', 'radialgradient', 'filter', 'namedview', 'sodipodi:namedview']);

function decls(s: string | null): Record<string, string> {
  const o: Record<string, string> = {};
  if (!s) return o;
  for (const p of s.split(';')) {
    const k = p.indexOf(':');
    if (k > 0) o[p.slice(0, k).trim().toLowerCase()] = p.slice(k + 1).replace(/!important/i, '').trim();
  }
  return o;
}

/** Reglas simples de <style> (.clase, #id, etiqueta), como las que exportan Illustrator e Inkscape. */
function reglasCss(doc: Document) {
  const clases = new Map<string, Record<string, string>>(), ids = new Map<string, Record<string, string>>(), tags = new Map<string, Record<string, string>>();
  for (const st of Array.from(doc.getElementsByTagName('style'))) {
    const txt = (st.textContent ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /([^{}]+)\{([^}]*)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(txt))) {
      const d = decls(m[2]);
      for (const sel of m[1].split(',').map((x) => x.trim())) {
        const mapa = sel.startsWith('.') ? clases : sel.startsWith('#') ? ids : /^[a-z]+$/i.test(sel) ? tags : null;
        if (!mapa) continue;
        const k = sel.replace(/^[.#]/, '');
        mapa.set(k, { ...(mapa.get(k) ?? {}), ...d });
      }
    }
  }
  return (el: Element, prop: string): string | undefined => {
    const v = decls(el.getAttribute('style'))[prop];
    if (v != null) return v;
    const id = el.getAttribute('id');
    if (id && ids.get(id)?.[prop] != null) return ids.get(id)![prop];
    for (const c of (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).reverse()) {
      if (clases.get(c)?.[prop] != null) return clases.get(c)![prop];
    }
    if (tags.get(el.localName)?.[prop] != null) return tags.get(el.localName)![prop];
    const a = el.getAttribute(prop);
    return a ?? undefined;
  };
}

function medida(v: string | null): { n: number; u: string } | null {
  if (!v) return null;
  const m = v.trim().match(/^([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)\s*([a-z%]*)$/i);
  return m ? { n: parseFloat(m[1]), u: m[2].toLowerCase() } : null;
}
const A_MM: Record<string, number> = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6, px: 25.4 / 96, '': 25.4 / 96 };

export interface Leido { trazos: Trazo[]; unidades: UnidadArchivo[]; unidad: string; avisos: string[] }

/** Lee un SVG. Rojo se toma como corte; otros colores de línea, marcado; rellenos sin línea, grabado. */
export function leerSvg(texto: string): Leido {
  const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
  const raiz = doc.documentElement;
  if (!raiz || raiz.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('El archivo no es un SVG válido.');
  const avisos: string[] = [];
  const prop = reglasCss(doc);

  // Milímetros por unidad del dibujo.
  const vb = (raiz.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const tieneVb = vb.length === 4 && vb.every((n) => !isNaN(n)) && vb[2] > 0 && vb[3] > 0;
  const w = medida(raiz.getAttribute('width'));
  let auto = 25.4 / 96, dudosa = false;
  if (tieneVb && w && w.u !== '%' && A_MM[w.u] != null) auto = (w.n * A_MM[w.u]) / vb[2];
  else if (!tieneVb && w && w.u !== '%' && A_MM[w.u] != null) auto = 25.4 / 96;
  else dudosa = true;
  if (dudosa && /Adobe Illustrator/i.test(texto)) auto = 25.4 / 72;
  const unidades: UnidadArchivo[] = [
    { id: 'auto', nombre: 'Según el archivo', f: auto },
    { id: 'mm', nombre: 'Milímetros', f: 1 },
    { id: 'px', nombre: 'Píxeles (96 ppp)', f: 25.4 / 96 },
    { id: 'pt', nombre: 'Puntos (Illustrator, 72 ppp)', f: 25.4 / 72 },
    { id: 'in', nombre: 'Pulgadas', f: 25.4 },
  ];
  const seg = 0.6 / auto;

  const crudos: { pts: Pt[]; cerrado: boolean; linea: string | null; relleno: string | null }[] = [];
  let textos = 0;
  const visible = (el: Element) => prop(el, 'display') !== 'none' && prop(el, 'visibility') !== 'hidden';
  const heredado = (el: Element | null, p: string, def: string | null): string | null => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const v = prop(e, p);
      if (v != null && v !== 'inherit') return v;
    }
    return def;
  };

  const recorrer = (el: Element, m: Mat, prof: number) => {
    if (prof > 40) return;
    const tag = el.localName.toLowerCase();
    if (IGNORAR.has(tag) || !visible(el)) return;
    const mm = el === raiz ? m : mul(m, transformacion(el.getAttribute('transform')));
    if (tag === 'text') { textos++; return; }
    if (tag === 'use') {
      const href = el.getAttribute('href') ?? el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? '';
      const ref = href.startsWith('#') ? doc.getElementById(href.slice(1)) : null;
      if (ref) {
        const t: Mat = [1, 0, 0, 1, parseFloat(el.getAttribute('x') ?? '0') || 0, parseFloat(el.getAttribute('y') ?? '0') || 0];
        const sim = ref.localName.toLowerCase() === 'symbol';
        const m2 = mul(mm, t);
        if (sim) for (const h of Array.from(ref.children)) recorrer(h, m2, prof + 1);
        else recorrer(ref, m2, prof + 1);
      }
      return;
    }
    const d = dDe(el, tag);
    if (d != null) {
      const linea = color(heredado(el, 'stroke', null));
      const relleno = tag === 'line' || tag === 'polyline' && !linea ? null : color(heredado(el, 'fill', '#000'));
      if (!linea && !relleno) return;
      for (const r of rutaD(d, seg)) {
        const pts = r.pts.map((p) => aplicar(mm, p));
        crudos.push({ pts, cerrado: r.cerrado, linea, relleno });
      }
      return;
    }
    for (const h of Array.from(el.children)) recorrer(h, mm, prof + 1);
  };
  const base: Mat = tieneVb ? [1, 0, 0, 1, -vb[0], -vb[1]] : ID;
  recorrer(raiz, base, 0);

  if (textos) avisos.push(textos === 1 ? 'Tiene un texto sin convertir a curvas; no se tomó en cuenta.' : `Tiene ${textos} textos sin convertir a curvas; no se tomaron en cuenta.`);
  if (dudosa) avisos.push('El archivo no dice sus medidas. Revisa que el tamaño sea correcto o cambia la unidad.');

  const hayRojo = crudos.some((c) => c.linea && esRojo(c.linea));
  const hayLinea = crudos.some((c) => c.linea);
  const trazos: Trazo[] = [];
  for (const c of crudos) {
    let tipo: TipoTrazo | null;
    if (c.linea) tipo = !hayRojo || esRojo(c.linea) ? 'corte' : 'marcado';
    else tipo = hayLinea ? 'grabado' : 'corte';
    if (tipo === 'grabado' && !c.cerrado) continue;
    // Una silueta rellena sin línea: se corta su contorno.
    trazos.push({ pts: c.pts, cerrado: c.cerrado || (tipo !== 'marcado' && !c.linea), tipo, color: tipo === 'corte' ? '#ff0000' : (c.linea ?? c.relleno ?? '#000000') });
  }
  return { trazos: encadenar(trazos, 0.05 / auto), unidades, unidad: 'auto', avisos };
}

function dDe(el: Element, tag: string): string | null {
  const n = (a: string) => parseFloat(el.getAttribute(a) ?? '0') || 0;
  switch (tag) {
    case 'path': return el.getAttribute('d') ?? '';
    case 'rect': {
      const x = n('x'), y = n('y'), w = n('width'), h = n('height');
      if (w <= 0 || h <= 0) return null;
      let rx = el.hasAttribute('rx') ? n('rx') : NaN, ry = el.hasAttribute('ry') ? n('ry') : NaN;
      if (isNaN(rx)) rx = isNaN(ry) ? 0 : ry;
      if (isNaN(ry)) ry = rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    case 'circle': {
      const cx = n('cx'), cy = n('cy'), r = n('r');
      return r > 0 ? `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z` : null;
    }
    case 'ellipse': {
      const cx = n('cx'), cy = n('cy'), rx = n('rx'), ry = n('ry');
      return rx > 0 && ry > 0 ? `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z` : null;
    }
    case 'line': return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
    case 'polyline':
    case 'polygon': {
      const p = (el.getAttribute('points') ?? '').trim();
      if (!p) return null;
      return 'M' + p + (tag === 'polygon' ? 'Z' : '');
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* DXF                                                                 */
/* ------------------------------------------------------------------ */

const DXF_UNIDAD: Record<number, number> = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 };

/** Lee un DXF (líneas, polilíneas con curvas, círculos, arcos, elipses y splines). */
export function leerDxf(texto: string): Leido {
  const ln = texto.split(/\r?\n/);
  const pares: [number, string][] = [];
  for (let i = 0; i + 1 < ln.length; i += 2) {
    const c = parseInt(ln[i].trim(), 10);
    if (isNaN(c)) { i--; continue; }
    pares.push([c, ln[i + 1].trim()]);
  }
  if (!pares.some(([c, v]) => c === 0 && v === 'SECTION')) throw new Error('El archivo no es un DXF válido.');
  const avisos: string[] = [];

  let ins = 0;
  for (let i = 0; i < pares.length; i++) {
    if (pares[i][0] === 9 && pares[i][1] === '$INSUNITS') { ins = parseInt(pares[i + 1]?.[1] ?? '0', 10); break; }
  }
  const auto = DXF_UNIDAD[ins] ?? 1;
  const unidades: UnidadArchivo[] = [
    { id: 'auto', nombre: DXF_UNIDAD[ins] ? 'Según el archivo' : 'Milímetros (el archivo no lo dice)', f: auto },
    { id: 'mm', nombre: 'Milímetros', f: 1 },
    { id: 'cm', nombre: 'Centímetros', f: 10 },
    { id: 'in', nombre: 'Pulgadas', f: 25.4 },
  ];
  const seg = 0.6 / auto;

  // Entidades de la sección ENTITIES.
  type Ent = { tipo: string; g: [number, string][] };
  const ents: Ent[] = [];
  let enEnt = false, cur: Ent | null = null;
  for (let i = 0; i < pares.length; i++) {
    const [c, v] = pares[i];
    if (c === 0 && v === 'SECTION') { const n = pares[i + 1]; enEnt = n?.[0] === 2 && n[1] === 'ENTITIES'; cur = null; continue; }
    if (!enEnt) continue;
    if (c === 0) {
      if (v === 'ENDSEC') { enEnt = false; cur = null; continue; }
      cur = { tipo: v, g: [] };
      ents.push(cur);
    } else if (cur) cur.g.push([c, v]);
  }

  const trazos: Trazo[] = [];
  let bloques = 0, otros = 0;
  const capaTipo = (capa: string): TipoTrazo => {
    const u = capa.toUpperCase();
    return /GRAB|ENGRAV|FILL|RELLENO/.test(u) ? 'grabado' : /MARC|SCORE|LINEA|PLEG/.test(u) ? 'marcado' : 'corte';
  };
  const meter = (pts: Pt[], cerrado: boolean, capa: string) => {
    if (pts.length < 2) return;
    const tipo = capaTipo(capa);
    trazos.push({ pts: pts.map(([x, y]) => [x, -y] as Pt), cerrado, tipo, color: tipo === 'corte' ? '#ff0000' : tipo === 'marcado' ? '#0000ff' : '#000000' });
  };
  const num = (e: Ent, c: number, d = 0) => { const x = e.g.find((p) => p[0] === c); return x ? parseFloat(x[1]) || 0 : d; };
  const capa = (e: Ent) => e.g.find((p) => p[0] === 8)?.[1] ?? '0';
  const arcoPts = (cx: number, cy: number, r: number, a0: number, a1: number): Pt[] => {
    const n = Math.min(360, Math.max(4, Math.ceil((Math.abs(a1 - a0) * r) / seg)));
    return Array.from({ length: n + 1 }, (_, k) => { const t = a0 + ((a1 - a0) * k) / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as Pt; });
  };
  const conBulge = (vs: { x: number; y: number; b: number }[], cerrado: boolean): Pt[] => {
    const pts: Pt[] = [];
    const n = vs.length;
    for (let k = 0; k < n; k++) {
      const a = vs[k];
      pts.push([a.x, a.y]);
      if (k === n - 1 && !cerrado) break;
      const b = vs[(k + 1) % n];
      if (Math.abs(a.b) > 1e-9) {
        const f = (1 - a.b * a.b) / (4 * a.b);
        const cx = (a.x + b.x) / 2 - f * (b.y - a.y), cy = (a.y + b.y) / 2 + f * (b.x - a.x);
        const r = Math.hypot(a.x - cx, a.y - cy), a0 = Math.atan2(a.y - cy, a.x - cx), th = 4 * Math.atan(a.b);
        const arc = arcoPts(cx, cy, r, a0, a0 + th);
        pts.push(...arc.slice(1, -1));
      }
    }
    return pts;
  };

  for (let i = 0; i < ents.length; i++) {
    const e = ents[i];
    switch (e.tipo) {
      case 'LINE': meter([[num(e, 10), num(e, 20)], [num(e, 11), num(e, 21)]], false, capa(e)); break;
      case 'LWPOLYLINE': {
        const vs: { x: number; y: number; b: number }[] = [];
        for (const [c, v] of e.g) {
          if (c === 10) vs.push({ x: parseFloat(v) || 0, y: 0, b: 0 });
          else if (c === 20 && vs.length) vs[vs.length - 1].y = parseFloat(v) || 0;
          else if (c === 42 && vs.length) vs[vs.length - 1].b = parseFloat(v) || 0;
        }
        const cerrado = (num(e, 70) & 1) === 1;
        meter(conBulge(vs, cerrado), cerrado, capa(e));
        break;
      }
      case 'POLYLINE': {
        const cerrado = (num(e, 70) & 1) === 1;
        const vs: { x: number; y: number; b: number }[] = [];
        let j = i + 1;
        for (; j < ents.length && ents[j].tipo === 'VERTEX'; j++) vs.push({ x: num(ents[j], 10), y: num(ents[j], 20), b: num(ents[j], 42) });
        if (ents[j]?.tipo === 'SEQEND') j++;
        i = j - 1;
        meter(conBulge(vs, cerrado), cerrado, capa(e));
        break;
      }
      case 'CIRCLE': { const p = arcoPts(num(e, 10), num(e, 20), num(e, 40), 0, 2 * Math.PI); p.pop(); meter(p, true, capa(e)); break; }
      case 'ARC': {
        const a0 = (num(e, 50) * Math.PI) / 180;
        let a1 = (num(e, 51) * Math.PI) / 180;
        if (a1 <= a0) a1 += 2 * Math.PI;
        meter(arcoPts(num(e, 10), num(e, 20), num(e, 40), a0, a1), false, capa(e));
        break;
      }
      case 'ELLIPSE': {
        const cx = num(e, 10), cy = num(e, 20), mx = num(e, 11), my = num(e, 21), k = num(e, 40, 1);
        const t0 = num(e, 41, 0);
        let t1 = num(e, 42, 2 * Math.PI);
        if (t1 <= t0) t1 += 2 * Math.PI;
        const r = Math.hypot(mx, my);
        const n = Math.min(360, Math.max(8, Math.ceil(((t1 - t0) * r) / seg)));
        const p: Pt[] = Array.from({ length: n + 1 }, (_, q) => { const t = t0 + ((t1 - t0) * q) / n; return [cx + mx * Math.cos(t) - my * k * Math.sin(t), cy + my * Math.cos(t) + mx * k * Math.sin(t)] as Pt; });
        const lleno = Math.abs(t1 - t0 - 2 * Math.PI) < 1e-6;
        if (lleno) p.pop();
        meter(p, lleno, capa(e));
        break;
      }
      case 'SPLINE': {
        const p = spline(e.g, seg);
        if (p) meter(p.pts, p.cerrado, capa(e));
        break;
      }
      case 'INSERT': bloques++; break;
      case 'TEXT': case 'MTEXT': case 'HATCH': case 'DIMENSION': case 'POINT': case 'VERTEX': case 'SEQEND': case 'SOLID': otros++; break;
      default: otros++;
    }
  }
  if (bloques) avisos.push(`Tiene ${bloques} bloques (INSERT) que no se leyeron. Explótalos en tu programa antes de exportar.`);
  if (!DXF_UNIDAD[ins]) avisos.push('El archivo no dice su unidad; se tomó en milímetros.');
  return { trazos: encadenar(trazos, 0.05 / auto), unidades, unidad: 'auto', avisos };
}

function spline(g: [number, string][], seg: number): { pts: Pt[]; cerrado: boolean } | null {
  const p = Math.max(1, parseInt(g.find((x) => x[0] === 71)?.[1] ?? '3', 10) || 3);
  const flags = parseInt(g.find((x) => x[0] === 70)?.[1] ?? '0', 10) || 0;
  const nudos = g.filter((x) => x[0] === 40).map((x) => parseFloat(x[1]));
  const ctrl: Pt[] = [], ajuste: Pt[] = [];
  for (const [c, v] of g) {
    if (c === 10) ctrl.push([parseFloat(v) || 0, 0]);
    else if (c === 20 && ctrl.length) ctrl[ctrl.length - 1][1] = parseFloat(v) || 0;
    else if (c === 11) ajuste.push([parseFloat(v) || 0, 0]);
    else if (c === 21 && ajuste.length) ajuste[ajuste.length - 1][1] = parseFloat(v) || 0;
  }
  const n = ctrl.length;
  let pts: Pt[];
  if (n > p && nudos.length === n + p + 1) {
    const a = nudos[p], b = nudos[n];
    let L = 0;
    for (let i = 1; i < n; i++) L += Math.hypot(ctrl[i][0] - ctrl[i - 1][0], ctrl[i][1] - ctrl[i - 1][1]);
    const m = Math.min(600, Math.max(16, Math.ceil(L / seg)));
    pts = [];
    for (let k = 0; k <= m; k++) {
      const t = Math.min(b - 1e-9, a + ((b - a) * k) / m);
      let s = p;
      while (s < n - 1 && t >= nudos[s + 1]) s++;
      const d = ctrl.slice(s - p, s + 1).map((q) => [q[0], q[1]] as Pt);
      for (let r = 1; r <= p; r++) {
        for (let j = p; j >= r; j--) {
          const den = nudos[j + 1 + s - r] - nudos[j + s - p];
          const al = den ? (t - nudos[j + s - p]) / den : 0;
          d[j] = [(1 - al) * d[j - 1][0] + al * d[j][0], (1 - al) * d[j - 1][1] + al * d[j][1]];
        }
      }
      pts.push(d[p]);
    }
  } else pts = ajuste.length > 1 ? ajuste : ctrl;
  if (pts.length < 2) return null;
  const f = pts[0], l = pts[pts.length - 1];
  const cerrado = (flags & 1) === 1 || Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6;
  if (cerrado && Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6) pts.pop();
  return { pts, cerrado };
}

/** Une tramos sueltos que se tocan en los extremos (DXF con líneas separadas) y cierra los que vuelven al inicio. */
export function encadenar(trazos: Trazo[], tol: number): Trazo[] {
  const out: Trazo[] = [];
  const abiertos = new Map<string, Trazo[]>();
  for (const t of trazos) {
    if (t.cerrado) { out.push(t); continue; }
    const k = t.tipo + t.color;
    if (!abiertos.has(k)) abiertos.set(k, []);
    abiertos.get(k)!.push(t);
  }
  const cerca = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol;
  for (const lista of abiertos.values()) {
    const celda = Math.max(tol * 4, 1e-6);
    const clave = (p: Pt) => `${Math.round(p[0] / celda)},${Math.round(p[1] / celda)}`;
    const usado = new Uint8Array(lista.length);
    const indice = new Map<string, number[]>();
    const alta = (p: Pt, i: number) => {
      const [cx, cy] = [Math.round(p[0] / celda), Math.round(p[1] / celda)];
      const k = `${cx},${cy}`;
      if (!indice.has(k)) indice.set(k, []);
      indice.get(k)!.push(i);
    };
    lista.forEach((t, i) => { alta(t.pts[0], i); alta(t.pts[t.pts.length - 1], i); });
    const buscar = (p: Pt): { i: number; alReves: boolean } | null => {
      const cx = Math.round(p[0] / celda), cy = Math.round(p[1] / celda);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const i of indice.get(`${cx + dx},${cy + dy}`) ?? []) {
          if (usado[i]) continue;
          const t = lista[i];
          if (cerca(t.pts[0], p)) return { i, alReves: false };
          if (cerca(t.pts[t.pts.length - 1], p)) return { i, alReves: true };
        }
      }
      return null;
    };
    void clave;
    for (let i = 0; i < lista.length; i++) {
      if (usado[i]) continue;
      usado[i] = 1;
      let pts = lista[i].pts.slice();
      for (let g = 0; g < 2; g++) {
        for (;;) {
          const fin = pts[pts.length - 1];
          if (pts.length > 2 && cerca(fin, pts[0])) break;
          const s = buscar(fin);
          if (!s) break;
          usado[s.i] = 1;
          const q = s.alReves ? lista[s.i].pts.slice().reverse() : lista[s.i].pts;
          pts = pts.concat(q.slice(1));
        }
        if (pts.length > 2 && cerca(pts[pts.length - 1], pts[0])) break;
        pts.reverse();
      }
      const cerrado = pts.length > 2 && cerca(pts[pts.length - 1], pts[0]);
      if (cerrado) pts.pop();
      out.push({ ...lista[i], pts, cerrado });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Piezas                                                              */
/* ------------------------------------------------------------------ */

let cuenta = 0;
export function nuevoArchivo(nombre: string, formato: 'svg' | 'dxf', texto: string): ArchivoA {
  const l = formato === 'svg' ? leerSvg(texto) : leerDxf(texto);
  if (!l.trazos.length) throw new Error('No encontré líneas ni figuras en el archivo.');
  return { id: `a${Date.now().toString(36)}${(cuenta++).toString(36)}`, nombre, formato, crudo: l.trazos, unidades: l.unidades, unidad: l.unidad, copias: 1, separar: true, avisos: l.avisos };
}

export function factor(a: ArchivoA) {
  return (a.unidades.find((u) => u.id === a.unidad) ?? a.unidades[0]).f;
}

function hacerPieza(nombre: string, trazos: Trazo[]): PiezaA {
  const b = cajaDe(trazos.map((t) => t.pts));
  const tr = trazos.map((t) => ({ ...t, pts: t.pts.map(([x, y]) => [x - b.x0, y - b.y0] as Pt) }));
  const cortes = tr.filter((t) => t.tipo === 'corte' && t.cerrado && t.pts.length > 2).map((t) => t.pts);
  const material = unir(cortes, true);
  const otros = tr.filter((t) => t.tipo !== 'corte' && t.cerrado && t.pts.length > 2).map((t) => t.pts);
  const lineas = tr.filter((t) => !t.cerrado).map((t) => t.pts);
  const todo = unir([...material, ...unir(otros, false), ...engrosar(lineas, 0.3)], false);
  const { exterior, todo: huella } = arbol(todo);
  const area = Math.abs(material.reduce((s, a) => s + areaDe(a), 0)) || Math.abs(exterior.reduce((s, a) => s + areaDe(a), 0));
  return { nombre, trazos: tr, ancho: b.w, alto: b.h, area, corte: tr.filter((t) => t.tipo === 'corte').reduce((s, t) => s + largo(t), 0), huella, exterior };
}

/** Piezas de un archivo, en mm. Si separar, cada contorno exterior de corte es una pieza con sus huecos y grabados. */
export function piezasDe(a: ArchivoA): { piezas: PiezaA[]; sueltos: number } {
  const f = factor(a);
  const trazos = a.crudo.map((t) => ({ ...t, pts: t.pts.map(([x, y]) => [x * f, y * f] as Pt) }));
  if (!a.separar) return { piezas: [hacerPieza(a.nombre, trazos)], sueltos: 0 };

  const cont = trazos.filter((t) => t.tipo === 'corte' && t.cerrado && t.pts.length > 2).map((t) => ({ t, area: Math.abs(areaDe(t.pts)), caja: cajaDe([t.pts]) }));
  if (!cont.length) return { piezas: [hacerPieza(a.nombre, trazos)], sueltos: 0 };
  cont.sort((x, y) => y.area - x.area);
  const contiene = (i: number, p: Pt) => {
    const c = cont[i].caja;
    return p[0] >= c.x0 && p[0] <= c.x1 && p[1] >= c.y0 && p[1] <= c.y1 && dentro(p, cont[i].t.pts);
  };
  // Profundidad: cuántos contornos más grandes lo contienen. Pares = pieza, nones = hueco de su padre.
  const padre = new Int32Array(cont.length).fill(-1), prof = new Int32Array(cont.length);
  for (let i = 0; i < cont.length; i++) {
    const p = cont[i].t.pts[0];
    for (let j = i - 1; j >= 0; j--) {
      if (cont[j].area > cont[i].area && contiene(j, p)) {
        prof[i]++;
        if (padre[i] < 0) padre[i] = j; // el más chico que lo contiene (se recorre de chico a grande)
      }
    }
  }
  const grupos = new Map<number, Trazo[]>();
  for (let i = 0; i < cont.length; i++) {
    if (prof[i] % 2 === 0) grupos.set(i, [cont[i].t]);
  }
  for (let i = 0; i < cont.length; i++) if (prof[i] % 2 === 1 && padre[i] >= 0) grupos.get(padre[i])?.push(cont[i].t);
  const usados = new Set(cont.map((c) => c.t));
  let sueltos = 0;
  for (const t of trazos) {
    if (usados.has(t)) continue;
    const p = t.pts[0];
    let mejor = -1;
    for (const [i] of grupos) {
      if (contiene(i, p) && (mejor < 0 || cont[i].area < cont[mejor].area)) {
        // Que no caiga dentro de un hueco de esa pieza.
        const enHueco = grupos.get(i)!.slice(1).some((h) => h.tipo === 'corte' && h.cerrado && dentro(p, h.pts));
        if (!enHueco) mejor = i;
      }
    }
    if (mejor >= 0) grupos.get(mejor)!.push(t);
    else sueltos++;
  }
  const lista = [...grupos.values()];
  const piezas = lista.map((g, k) => hacerPieza(lista.length > 1 ? `${a.nombre} · pieza ${k + 1}` : a.nombre, g));
  return { piezas, sueltos };
}

/* ------------------------------------------------------------------ */
/* Acomodo                                                             */
/* ------------------------------------------------------------------ */

export type Giro = 'no' | '90' | '45';
export interface OpcionesAcomodo { ancho: number; alto: number; separacion: number; orilla: number; giro: Giro; huecos: boolean }
export interface Entrada { pieza: PiezaA; cantidad: number; grupo: number }
export interface Puesta { e: number; ang: number; dx: number; dy: number }
export interface HojaA { puestas: Puesta[]; area: number; altoUsado: number }
export interface ResultadoAcomodo {
  hojas: HojaA[];
  noCaben: { e: number; n: number }[];
  ancho: number;
  alto: number;
  piezas: number;
  area: number;
  corte: number;
  aprovechamiento: number;
  /** Tira libre al final de la última hoja (mm). */
  sobrante: number;
}

interface Raster { nr: number; nc: number; maxB: number; filas: Int32Array[]; ox: number; oy: number; celdas: number }

function rotar(r: Pt[][], ang: number): Pt[][] {
  if (!ang) return r;
  const g = (ang * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g);
  return r.map((a) => a.map(([x, y]) => [x * c - y * s, x * s + y * c] as Pt));
}

function rasterizar(r: Pt[][], c: number): Raster {
  const b = cajaDe(r);
  const ox = Math.floor(b.x0 / c) * c, oy = Math.floor(b.y0 / c) * c;
  const nr = Math.max(1, Math.ceil((b.y1 - oy) / c)), nc = Math.max(1, Math.ceil((b.x1 - ox) / c));
  const filas: Int32Array[] = [];
  let maxB = 0, celdas = 0;
  const xs: number[] = [];
  for (let k = 0; k < nr; k++) {
    const yc = oy + (k + 0.5) * c;
    xs.length = 0;
    for (const a of r) {
      for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
        const [x1, y1] = a[j], [x2, y2] = a[i];
        if ((y1 <= yc) !== (y2 <= yc)) xs.push(x1 + ((yc - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((p, q) => p - q);
    const sp: number[] = [];
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const ka = Math.max(0, Math.ceil((xs[i] - ox) / c - 0.5)), kb = Math.min(nc - 1, Math.floor((xs[i + 1] - ox) / c - 0.5));
      if (kb < ka) continue;
      if (sp.length && ka <= sp[sp.length - 1] + 1) sp[sp.length - 1] = Math.max(sp[sp.length - 1], kb);
      else sp.push(ka, kb);
    }
    for (let i = 0; i < sp.length; i += 2) { celdas += sp[i + 1] - sp[i] + 1; if (sp[i + 1] > maxB) maxB = sp[i + 1]; }
    filas.push(Int32Array.from(sp));
  }
  return { nr, nc, maxB, filas, ox, oy, celdas };
}

class Plancha {
  ocupado: Uint8Array;
  suma: Int32Array;
  puestas: Puesta[] = [];
  area = 0;
  filaMax = 0;
  constructor(public Wc: number, public Hc: number) {
    this.ocupado = new Uint8Array(Wc * Hc);
    this.suma = new Int32Array((Wc + 1) * Hc);
  }
  cabe(r: Raster, gx: number, gy: number) {
    const W1 = this.Wc + 1;
    for (let k = 0; k < r.nr; k++) {
      const f = r.filas[k];
      if (!f.length) continue;
      const base = (gy + k) * W1 + gx;
      for (let j = 0; j < f.length; j += 2) if (this.suma[base + f[j + 1] + 1] !== this.suma[base + f[j]]) return false;
    }
    return true;
  }
  /** Primer lugar libre (renglón por renglón), empezando en el índice dado. */
  buscar(r: Raster, desde: number): number {
    const maxX = this.Wc - 1 - r.maxB, maxY = this.Hc - r.nr;
    if (maxX < 0 || maxY < 0) return -1;
    let gy = Math.floor(desde / this.Wc), gx = desde % this.Wc;
    for (; gy <= maxY; gy++, gx = 0) {
      for (; gx <= maxX; gx++) if (this.cabe(r, gx, gy)) return gy * this.Wc + gx;
    }
    return -1;
  }
  poner(r: Raster, gx: number, gy: number) {
    const W = this.Wc, W1 = W + 1;
    for (let k = 0; k < r.nr; k++) {
      const f = r.filas[k];
      if (!f.length) continue;
      const fila = gy + k;
      for (let j = 0; j < f.length; j += 2) this.ocupado.fill(1, fila * W + gx + f[j], fila * W + gx + f[j + 1] + 1);
      let s = 0;
      const o = fila * W, b = fila * W1;
      this.suma[b] = 0;
      for (let x = 0; x < W; x++) { s += this.ocupado[o + x]; this.suma[b + x + 1] = s; }
    }
    this.filaMax = Math.max(this.filaMax, gy + r.nr);
  }
}

const espera = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * Acomoda las piezas en hojas iguales. Primero las más grandes; cada una va al primer lugar libre
 * (de arriba hacia abajo y de izquierda a derecha) en la primera hoja donde quepa, probando giros.
 */
export async function acomodar(entradas: Entrada[], op: OpcionesAcomodo, avance?: (f: number) => void, cancelado?: () => boolean): Promise<ResultadoAcomodo | null> {
  const W = +op.ancho || 0, H = +op.alto || 0, sep = Math.max(0, +op.separacion || 0), ori = Math.max(0, +op.orilla || 0);
  // Tamaño de la cuadrícula: medio milímetro en hojas chicas, más grueso en las grandes para que no tarde.
  const c = Math.max(0.5, Math.ceil(Math.sqrt(Math.max(1, W * H) / 350000) * 4) / 4);
  const extra = c * 0.5;
  const g0 = Math.max(0, ori - sep / 2 - extra);
  const uw = W - 2 * g0, uh = H - 2 * g0;
  const Wc = Math.floor(uw / c), Hc = Math.floor(uh / c);
  const angulos = op.giro === 'no' ? [0] : op.giro === '90' ? [0, 90, 180, 270] : [0, 45, 90, 135, 180, 225, 270, 315];
  const total = entradas.reduce((s, e) => s + Math.max(0, Math.floor(e.cantidad)), 0);
  const res: ResultadoAcomodo = { hojas: [], noCaben: [], ancho: W, alto: H, piezas: 0, area: 0, corte: 0, aprovechamiento: 0, sobrante: 0 };
  if (!total) return res;

  // Huella de cada pieza agrandada media separación (más un margen por la cuadrícula) en cada giro.
  const rasters: (Raster | null)[][] = entradas.map((e) => {
    const base = desplazar(op.huecos ? e.pieza.huella : e.pieza.exterior, sep / 2 + extra);
    return angulos.map((a) => (base.length ? rasterizar(rotar(base, a), c) : null));
  });
  const orden: number[] = [];
  entradas.map((e, i) => ({ i, k: Math.max(...rasters[i].map((r) => r?.celdas ?? 0)) }))
    .sort((a, b) => b.k - a.k)
    .forEach(({ i }) => { for (let n = 0; n < Math.floor(entradas[i].cantidad); n++) orden.push(i); });

  const planchas: Plancha[] = [];
  const noCabe = new Map<number, number>();
  // Lo que ya se buscó no vuelve a servir (la hoja solo se llena): se sigue desde el último lugar.
  const desde = new Map<string, number>();
  const fallo = new Set<string>();
  let t0 = performance.now(), hechas = 0;

  for (const e of orden) {
    if (performance.now() - t0 > 30) {
      avance?.(hechas / total);
      await espera();
      if (cancelado?.()) return null;
      t0 = performance.now();
    }
    hechas++;
    const rs = rasters[e];
    const cabeAlguna = Wc > 0 && Hc > 0 && rs.some((r) => r && r.maxB < Wc && r.nr <= Hc);
    if (!cabeAlguna) { noCabe.set(e, (noCabe.get(e) ?? 0) + 1); continue; }
    let puesto = false;
    for (let s = 0; s <= planchas.length && !puesto; s++) {
      if (s === planchas.length) planchas.push(new Plancha(Wc, Hc));
      const pl = planchas[s];
      if (fallo.has(`${e}|${s}`)) continue;
      let mejor: { ai: number; gx: number; gy: number; score: number } | null = null;
      for (let ai = 0; ai < angulos.length; ai++) {
        const r = rs[ai];
        if (!r) continue;
        const k = `${e}|${s}|${ai}`;
        const idx = pl.buscar(r, desde.get(k) ?? 0);
        if (idx < 0) { desde.set(k, Wc * Hc); continue; }
        desde.set(k, idx);
        const gy = Math.floor(idx / Wc), gx = idx % Wc;
        const score = (gy + r.nr) * (Wc + 1) + gx;
        if (!mejor || score < mejor.score) mejor = { ai, gx, gy, score };
      }
      if (!mejor) { fallo.add(`${e}|${s}`); continue; }
      const r = rs[mejor.ai]!;
      pl.poner(r, mejor.gx, mejor.gy);
      pl.puestas.push({ e, ang: angulos[mejor.ai], dx: g0 + mejor.gx * c - r.ox, dy: g0 + mejor.gy * c - r.oy });
      pl.area += entradas[e].pieza.area;
      res.corte += entradas[e].pieza.corte;
      res.piezas++;
      puesto = true;
    }
    if (!puesto) noCabe.set(e, (noCabe.get(e) ?? 0) + 1);
  }
  const usadas = planchas.filter((p) => p.puestas.length);
  res.hojas = usadas.map((p) => ({ puestas: p.puestas, area: p.area, altoUsado: Math.min(H, g0 + p.filaMax * c) }));
  res.noCaben = [...noCabe].map(([e, n]) => ({ e, n }));
  res.area = usadas.reduce((s, p) => s + p.area, 0);
  res.aprovechamiento = usadas.length && W * H ? res.area / (usadas.length * W * H) : 0;
  const ult = res.hojas[res.hojas.length - 1];
  res.sobrante = ult ? Math.max(0, H - ult.altoUsado - g0) : 0;
  avance?.(1);
  return res;
}

/** Trazos de una pieza ya colocada en la hoja. */
export function colocar(p: PiezaA, u: Puesta): Trazo[] {
  const g = (u.ang * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g);
  return p.trazos.map((t) => ({ ...t, pts: t.pts.map(([x, y]) => [x * c - y * s + u.dx, x * s + y * c + u.dy] as Pt) }));
}

/* ------------------------------------------------------------------ */
/* Archivos de salida                                                  */
/* ------------------------------------------------------------------ */

const n3 = (n: number) => +n.toFixed(3);
const dRuta = (t: Trazo) => 'M' + t.pts.map(([x, y]) => `${n3(x)} ${n3(y)}`).join(' L') + (t.cerrado ? 'Z' : '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const COLORES_GRUPO = ['#2f7de1', '#4c9a1c', '#e0862f', '#9a55d8', '#d94f86', '#1f9e90', '#b8962c', '#5d6fd6'];

/** SVG de una hoja en mm. vista = para mostrar en pantalla (cada archivo con su color). */
export function svgAcomodo(res: ResultadoAcomodo, entradas: Entrada[], i: number, vista = false): string {
  const { ancho: W, alto: H } = res;
  const hoja = res.hojas[i];
  if (!hoja) return '';
  if (vista) {
    const partes = hoja.puestas.map((u) => {
      const e = entradas[u.e];
      const tr = colocar(e.pieza, u);
      const col = COLORES_GRUPO[e.grupo % COLORES_GRUPO.length];
      const corte = tr.filter((t) => t.tipo === 'corte' && t.cerrado).map(dRuta).join(' ');
      const abiertos = tr.filter((t) => t.tipo === 'corte' && !t.cerrado).map(dRuta).join(' ');
      const marc = tr.filter((t) => t.tipo === 'marcado').map(dRuta).join(' ');
      const grab = tr.filter((t) => t.tipo === 'grabado').map(dRuta).join(' ');
      return `<g><title>${esc(e.pieza.nombre)}</title>${corte ? `<path d="${corte}" fill="${col}" fill-opacity=".28" stroke="${col}" stroke-width="${n3(Math.max(W, H) / 600)}" fill-rule="evenodd"/>` : ''}${abiertos ? `<path d="${abiertos}" fill="none" stroke="${col}" stroke-width="${n3(Math.max(W, H) / 600)}"/>` : ''}${grab ? `<path d="${grab}" class="grabado" fill-rule="evenodd"/>` : ''}${marc ? `<path d="${marc}" fill="none" class="marcado" stroke-width="${n3(Math.max(W, H) / 900)}"/>` : ''}</g>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><rect width="${W}" height="${H}" class="hoja"/>${partes}</svg>`;
  }
  const grab: string[] = [], marc: string[] = [], corte: string[] = [];
  for (const u of hoja.puestas) {
    const tr = colocar(entradas[u.e].pieza, u);
    const porColor = new Map<string, string[]>();
    for (const t of tr) {
      if (t.tipo === 'corte') corte.push(`<path d="${dRuta(t)}"/>`);
      else if (t.tipo === 'marcado') marc.push(`<path d="${dRuta(t)}" stroke="${t.color}"/>`);
      else { if (!porColor.has(t.color)) porColor.set(t.color, []); porColor.get(t.color)!.push(dRuta(t)); }
    }
    for (const [col, ds] of porColor) grab.push(`<path d="${ds.join(' ')}" fill="${col}"/>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">
${grab.length ? `<g id="grabado" stroke="none" fill-rule="evenodd">\n${grab.join('\n')}\n</g>\n` : ''}${marc.length ? `<g id="marcado" fill="none" stroke-width="0.1">\n${marc.join('\n')}\n</g>\n` : ''}<g id="corte" fill="none" stroke="#ff0000" stroke-width="0.1">
${corte.join('\n')}
</g>
</svg>
`;
}

/** DXF R12 en mm con polilíneas en capas CORTE, MARCADO y GRABADO. */
export function dxfAcomodo(res: ResultadoAcomodo, entradas: Entrada[], i: number): string {
  const H = res.alto;
  const o: string[] = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '9', '$MEASUREMENT', '70', '1', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '3',
    '0', 'LAYER', '2', 'CORTE', '70', '0', '62', '1', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'MARCADO', '70', '0', '62', '5', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', 'GRABADO', '70', '0', '62', '7', '6', 'CONTINUOUS',
    '0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  for (const u of res.hojas[i]?.puestas ?? []) {
    for (const t of colocar(entradas[u.e].pieza, u)) {
      const capa = t.tipo === 'corte' ? 'CORTE' : t.tipo === 'marcado' ? 'MARCADO' : 'GRABADO';
      o.push('0', 'POLYLINE', '8', capa, '66', '1', '10', '0', '20', '0', '30', '0', '70', t.cerrado ? '1' : '0');
      for (const [x, y] of t.pts) o.push('0', 'VERTEX', '8', capa, '10', `${n3(x)}`, '20', `${n3(H - y)}`, '30', '0');
      o.push('0', 'SEQEND', '8', capa);
    }
  }
  o.push('0', 'ENDSEC', '0', 'EOF');
  return o.join('\r\n') + '\r\n';
}

/** Miniatura de una pieza para la lista. */
export function svgMiniatura(piezas: PiezaA[]): string {
  if (!piezas.length) return '';
  // Las piezas una junto a otra (hasta 12) para que se vea qué se separó.
  const ps = piezas.slice(0, 12);
  let x = 0;
  const gap = Math.max(...ps.map((p) => Math.max(p.ancho, p.alto))) * 0.12;
  const partes: string[] = [];
  let alto = 0;
  for (const p of ps) {
    const corte = p.trazos.filter((t) => t.tipo === 'corte').map((t) => dRuta({ ...t, pts: t.pts.map(([a, b]) => [a + x, b] as Pt) })).join(' ');
    const grab = p.trazos.filter((t) => t.tipo !== 'corte').map((t) => dRuta({ ...t, pts: t.pts.map(([a, b]) => [a + x, b] as Pt) })).join(' ');
    partes.push(`<path d="${corte}" class="pz" fill-rule="evenodd"/>${grab ? `<path d="${grab}" class="gb" fill-rule="evenodd"/>` : ''}`);
    x += p.ancho + gap;
    alto = Math.max(alto, p.alto);
  }
  const w = Math.max(1, x - gap), m = Math.max(w, alto) * 0.04;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n3(-m)} ${n3(-m)} ${n3(w + 2 * m)} ${n3(alto + 2 * m)}" preserveAspectRatio="xMidYMid meet" style="--t:${n3(Math.max(w, alto) / 80)}">${partes.join('')}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Ejemplo                                                             */
/* ------------------------------------------------------------------ */

function estrella(cx: number, cy: number, r1: number, r2: number, n: number) {
  const p: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = -Math.PI / 2 + (i * Math.PI) / n;
    p.push(`${n3(cx + r * Math.cos(a))},${n3(cy + r * Math.sin(a))}`);
  }
  return p.join(' ');
}

/** Tres diseños de ejemplo para probar la herramienta sin archivos. */
export function ejemplos(): { nombre: string; svg: string; copias: number }[] {
  const cab = (w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">`;
  return [
    {
      nombre: 'Letrero colgante',
      copias: 3,
      svg: `${cab(160, 80)}<rect x="0.5" y="0.5" width="159" height="79" rx="10" fill="none" stroke="#ff0000"/><circle cx="18" cy="18" r="4" fill="none" stroke="#ff0000"/><circle cx="142" cy="18" r="4" fill="none" stroke="#ff0000"/><rect x="30" y="34" width="100" height="14" rx="7" fill="#000"/></svg>`,
    },
    {
      nombre: 'Posavasos',
      copias: 8,
      svg: `${cab(90, 90)}<circle cx="45" cy="45" r="44" fill="none" stroke="#ff0000"/><circle cx="45" cy="45" r="36" fill="none" stroke="#0000ff"/><polygon points="${estrella(45, 45, 18, 8, 6)}" fill="#000"/></svg>`,
    },
    {
      nombre: 'Estrellas',
      copias: 10,
      svg: `${cab(70, 70)}<polygon points="${estrella(35, 37, 34, 14, 5)}" fill="none" stroke="#ff0000"/><circle cx="35" cy="14" r="2.5" fill="none" stroke="#ff0000"/></svg>`,
    },
  ];
}
