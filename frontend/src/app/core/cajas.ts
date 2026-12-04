/**
 * Generador de cajas para corte láser.
 *
 * Todo se calcula en milímetros. Cada caja se arma con tableros a la medida exterior; en cada arista
 * dos tableros se encajan con dedos complementarios (uno "macho" con dedos en los extremos y otro "hembra").
 * La esquina donde se juntan tres tableros pertenece solo a uno, el de mayor prioridad (frente/atrás >
 * laterales > fondo/tapa), así nunca chocan las piezas.
 *
 * El contorno para cortar se agranda medio kerf hacia afuera (y los agujeros se achican) para que las
 * piezas queden a la medida después de que el láser se coma el material. La holgura afloja cada dedo.
 */

export type TipoCaja = 'abierta' | 'cerrada' | 'tapa' | 'divisiones' | 'cajon';
export type Unidad = 'mm' | 'cm' | 'in';
export type Medida = 'exterior' | 'interior';
export type Pt = [number, number];

export interface ParamsCaja {
  tipo: TipoCaja;
  unidad: Unidad;
  medida: Medida;
  /** Medidas de la caja en `unidad`. */
  ancho: number;
  fondo: number;
  alto: number;
  /** Alto de la tapa (tipo `tapa`), en `unidad`. */
  altoTapa: number;
  /** Divisiones a lo ancho (paralelas a los lados) y a lo fondo (paralelas al frente). */
  divAncho: number;
  divFondo: number;
  /** Material, en milímetros. */
  material: string;
  grosor: number;
  kerf: number;
  holgura: number;
  /** Ancho de cada dedo en mm; 0 = automático. */
  dedo: number;
  /** Hoja en `unidad`. */
  hojaAncho: number;
  hojaAlto: number;
  /** Separación entre piezas en la hoja, en mm. */
  separacion: number;
}

export const TIPOS: { id: TipoCaja; nombre: string; detalle: string }[] = [
  { id: 'abierta', nombre: 'Sin tapa', detalle: 'Charola o caja abierta' },
  { id: 'cerrada', nombre: 'Cerrada', detalle: 'Seis caras encajadas' },
  { id: 'tapa', nombre: 'Con tapa', detalle: 'Tapa que entra por encima' },
  { id: 'divisiones', nombre: 'Con divisiones', detalle: 'Compartimentos por dentro' },
  { id: 'cajon', nombre: 'Cajón', detalle: 'Mueble con cajón deslizable' },
];

export const MATERIALES: { id: string; nombre: string; grosor: number; kerf: number; color: string; transparente?: boolean }[] = [
  { id: 'mdf', nombre: 'MDF', grosor: 3, kerf: 0.15, color: '#c49a6c' },
  { id: 'triplay', nombre: 'Triplay', grosor: 3, kerf: 0.15, color: '#dcb985' },
  { id: 'acrilico', nombre: 'Acrílico', grosor: 3, kerf: 0.12, color: '#8fc6e8', transparente: true },
  { id: 'carton', nombre: 'Cartón gris', grosor: 2, kerf: 0.2, color: '#a99a86' },
  { id: 'otro', nombre: 'Otro', grosor: 3, kerf: 0.15, color: '#c9b08f' },
];

export const HOJAS: { nombre: string; ancho: number; alto: number }[] = [
  { nombre: '60 × 40 cm', ancho: 600, alto: 400 },
  { nombre: '40 × 40 cm', ancho: 400, alto: 400 },
  { nombre: '90 × 60 cm', ancho: 900, alto: 600 },
  { nombre: '122 × 61 cm', ancho: 1220, alto: 610 },
  { nombre: '30 × 30 cm', ancho: 300, alto: 300 },
];

/** Dibujo pequeño de cada tipo de caja para los botones. */
export const DIBUJOS_CAJA: Record<TipoCaja, string> = {
  abierta: '<path d="M6 14l14-6 14 6v14l-14 6-14-6z" opacity=".18" fill="currentColor"/><path d="M6 14l14 6 14-6M20 20v14M6 14v14l14 6 14-6V14"/><path d="M6 14l14-6 14 6" stroke-dasharray="2 2"/>',
  cerrada: '<path d="M6 14l14-6 14 6v14l-14 6-14-6z" opacity=".18" fill="currentColor"/><path d="M6 14l14-6 14 6-14 6zM20 20v14M6 14v14l14 6 14-6V14"/>',
  tapa: '<path d="M6 17l14-6 14 6v11l-14 6-14-6z" opacity=".18" fill="currentColor"/><path d="M6 17l14 6 14-6M20 23v11M6 17v11l14 6 14-6V17"/><path d="M5 10l15-6 15 6-15 6zM5 10v3l15 6 15-6v-3"/>',
  divisiones: '<path d="M6 14l14-6 14 6v14l-14 6-14-6z" opacity=".18" fill="currentColor"/><path d="M6 14l14 6 14-6M20 20v14M6 14v14l14 6 14-6V14M13 11l14 6M27 11l-14 6"/>',
  cajon: '<path d="M6 12l14-6 14 6v16l-14 6-14-6z" opacity=".18" fill="currentColor"/><path d="M6 12l14-6 14 6-14 6zM6 12v16l14 6 14-6V12M20 18v16"/><path d="M9 20l9 4v7l-9-4z"/><circle cx="13.5" cy="25.5" r="1"/>',
};

export const MM: Record<Unidad, number> = { mm: 1, cm: 10, in: 25.4 };

export const PARAMS_INICIALES: ParamsCaja = {
  tipo: 'tapa', unidad: 'cm', medida: 'exterior',
  ancho: 15, fondo: 10, alto: 8, altoTapa: 2.5, divAncho: 2, divFondo: 1,
  material: 'mdf', grosor: 3, kerf: 0.15, holgura: 0.1, dedo: 0,
  hojaAncho: 60, hojaAlto: 40, separacion: 3,
};

/** Colocación en 3D: origen y ejes (u = x de la pieza, v = y de la pieza, n = hacia donde crece el grosor). */
export interface Colocacion { o: [number, number, number]; u: [number, number, number]; v: [number, number, number]; n: [number, number, number]; grupo: 'caja' | 'tapa' | 'cajon' | 'division' }

export interface Circulo { x: number; y: number; r: number }

export interface Pieza {
  nombre: string;
  ancho: number;
  alto: number;
  /** Contorno a la medida (para la vista 3D). */
  contorno: Pt[];
  agujeros: Circulo[];
  /** Contorno y agujeros compensados con el kerf (para cortar). */
  corte: Pt[];
  agujerosCorte: Circulo[];
  area: number;
  perimetro: number;
  pos: Colocacion;
}

export interface ResultadoCaja {
  piezas: Pieza[];
  /** Medidas de la caja principal en mm. */
  exterior: { x: number; y: number; z: number };
  interior: { x: number; y: number; z: number };
  dedo: number;
  errores: string[];
  avisos: string[];
}

/* ------------------------------------------------------------------ */
/* Bordes con dedos                                                    */
/* ------------------------------------------------------------------ */

type Cara = 'fondo' | 'tapa' | 'frente' | 'atras' | 'izq' | 'der';
type TipoBorde = 'M' | 'F' | 'libre';
interface Borde { tipo: TipoBorde; n: number }

const PRIORIDAD: Record<Cara, number> = { frente: 3, atras: 3, izq: 2, der: 2, fondo: 1, tapa: 1 };
/** Vecino de cada borde de la pieza, en orden abajo, derecha, arriba, izquierda. */
const VECINOS: Record<Cara, [Cara, Cara, Cara, Cara]> = {
  fondo: ['frente', 'der', 'atras', 'izq'],
  tapa: ['frente', 'der', 'atras', 'izq'],
  frente: ['fondo', 'der', 'tapa', 'izq'],
  atras: ['fondo', 'der', 'tapa', 'izq'],
  izq: ['fondo', 'atras', 'tapa', 'frente'],
  der: ['fondo', 'atras', 'tapa', 'frente'],
};

/** Número impar de dedos para una arista de largo L. */
function dedos(L: number, f: number) {
  let n = Math.floor(L / f);
  if (n % 2 === 0) n -= 1;
  return Math.max(3, n);
}

/** Tramos del borde con su profundidad (0 = orilla, t = hundido). La holgura angosta cada dedo. */
function tramos(L: number, b: Borde, t: number, h: number) {
  if (b.tipo === 'libre') return [{ a: 0, b: L, d: 0 }];
  const w = L / b.n;
  const prof = (i: number) => ((i % 2 === 0) === (b.tipo === 'M') ? 0 : t);
  const r: { a: number; b: number; d: number }[] = [];
  for (let i = 0; i < b.n; i++) r.push({ a: i * w, b: (i + 1) * w, d: prof(i) });
  for (let i = 0; i < r.length - 1; i++) {
    // El dedo (profundidad 0) cede h/2 a su vecino hundido.
    const mov = r[i].d === 0 ? -h / 2 : h / 2;
    r[i].b += mov;
    r[i + 1].a += mov;
  }
  return r;
}

const casi = (a: number, b: number) => Math.abs(a - b) < 1e-6;

function limpiar(p: Pt[]): Pt[] {
  let q = p.filter((x, i) => i === 0 || !(casi(x[0], p[i - 1][0]) && casi(x[1], p[i - 1][1])));
  if (q.length > 1 && casi(q[0][0], q[q.length - 1][0]) && casi(q[0][1], q[q.length - 1][1])) q.pop();
  // Quita puntos intermedios en línea recta.
  let cambio = true;
  while (cambio && q.length > 3) {
    cambio = false;
    for (let i = 0; i < q.length; i++) {
      const a = q[(i - 1 + q.length) % q.length], b = q[i], c = q[(i + 1) % q.length];
      if ((casi(a[0], b[0]) && casi(b[0], c[0])) || (casi(a[1], b[1]) && casi(b[1], c[1]))) {
        q.splice(i, 1);
        cambio = true;
        break;
      }
    }
  }
  return q;
}

/** Contorno de un tablero w×h con sus cuatro bordes (abajo, derecha, arriba, izquierda), en sentido antihorario. */
function tablero(w: number, h: number, bordes: Borde[], t: number, holg: number): Pt[] {
  const lados = [
    { s: [0, 0], d: [1, 0], i: [0, 1], L: w },
    { s: [w, 0], d: [0, 1], i: [-1, 0], L: h },
    { s: [w, h], d: [-1, 0], i: [0, -1], L: w },
    { s: [0, h], d: [0, -1], i: [1, 0], L: h },
  ];
  const quitada = (k: number) => bordes[k].tipo === 'F' || bordes[(k + 3) % 4].tipo === 'F';
  const pts: Pt[] = [];
  lados.forEach((l, k) => {
    const P = (s: number, d: number): Pt => [l.s[0] + l.d[0] * s + l.i[0] * d, l.s[1] + l.d[1] * s + l.i[1] * d];
    const ini = quitada(k), fin = quitada((k + 1) % 4);
    const s0 = ini ? t : 0, s1 = fin ? l.L - t : l.L;
    if (ini) pts.push(P(t, t));
    for (const tr of tramos(l.L, bordes[k], t, holg)) {
      if (tr.b <= s0 || tr.a >= s1) continue;
      pts.push(P(Math.max(tr.a, s0), tr.d), P(Math.min(tr.b, s1), tr.d));
    }
    if (fin) pts.push(P(l.L - t, t));
  });
  return limpiar(pts);
}

/** Agranda un contorno ortogonal (antihorario) d mm hacia afuera. */
function desplazar(p: Pt[], d: number): Pt[] {
  if (!d) return p.map((x) => [x[0], x[1]] as Pt);
  const n = p.length;
  return p.map((v, i) => {
    const a = p[(i - 1 + n) % n], c = p[(i + 1) % n];
    const u = unit([v[0] - a[0], v[1] - a[1]]), w = unit([c[0] - v[0], c[1] - v[1]]);
    // Normal exterior de cada lado (antihorario): girar el sentido -90°.
    return [v[0] + d * (u[1] + w[1]), v[1] + d * (-u[0] - w[0])] as Pt;
  });
}
function unit(v: Pt): Pt {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
}

export function areaDe(p: Pt[]) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
}
function perimetroDe(p: Pt[]) {
  let s = 0;
  for (let i = 0; i < p.length; i++) s += Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
  return s;
}

/* ------------------------------------------------------------------ */
/* Cajas                                                               */
/* ------------------------------------------------------------------ */

interface Ctx { t: number; k: number; h: number; f: number }

function pieza(nombre: string, w: number, h: number, contorno: Pt[], pos: Colocacion, c: Ctx, agujeros: Circulo[] = []): Pieza {
  const corte = desplazar(contorno, c.k / 2);
  const agujerosCorte = agujeros.map((a) => ({ ...a, r: Math.max(0.1, a.r - c.k / 2) }));
  const area = areaDe(contorno) - agujeros.reduce((s, a) => s + Math.PI * a.r * a.r, 0);
  const perimetro = perimetroDe(corte) + agujerosCorte.reduce((s, a) => s + 2 * Math.PI * a.r, 0);
  return { nombre, ancho: w, alto: h, contorno, agujeros, corte, agujerosCorte, area, perimetro, pos };
}

const NOMBRES: Record<Cara, string> = { fondo: 'Fondo', tapa: 'Tapa', frente: 'Frente', atras: 'Atrás', izq: 'Lado izquierdo', der: 'Lado derecho' };

/**
 * Caja de X×Y×Z exteriores con las caras indicadas. `o` desplaza la caja en 3D.
 * `extra` permite agregar agujeros a una cara (el jalador del cajón).
 */
function caja(X: number, Y: number, Z: number, caras: Cara[], c: Ctx, o: [number, number, number], grupo: Colocacion['grupo'], prefijo = '', extra: Partial<Record<Cara, Circulo[]>> = {}): Pieza[] {
  const hay = new Set(caras);
  const largo = (cara: Cara, k: number) => {
    // Largo de cada borde según la cara.
    const [w, h] = medidas(cara);
    return k % 2 === 0 ? w : h;
  };
  function medidas(cara: Cara): [number, number] {
    if (cara === 'fondo' || cara === 'tapa') return [X, Y];
    if (cara === 'frente' || cara === 'atras') return [X, Z];
    return [Y, Z];
  }
  return caras.map((cara) => {
    const [w, h] = medidas(cara);
    const bordes: Borde[] = VECINOS[cara].map((v, k) => {
      if (!hay.has(v)) return { tipo: 'libre', n: 0 };
      return { tipo: PRIORIDAD[cara] > PRIORIDAD[v] ? 'M' : 'F', n: dedos(largo(cara, k), c.f) };
    });
    const contorno = tablero(w, h, bordes, c.t, c.h);
    const [ox, oy, oz] = o;
    const pos: Record<Cara, Colocacion> = {
      fondo: { o: [ox, oy, oz], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], grupo },
      tapa: { o: [ox, oy, oz + Z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, -1], grupo },
      frente: { o: [ox, oy, oz], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0], grupo },
      atras: { o: [ox, oy + Y, oz], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0], grupo },
      izq: { o: [ox, oy, oz], u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0], grupo },
      der: { o: [ox + X, oy, oz], u: [0, 1, 0], v: [0, 0, 1], n: [-1, 0, 0], grupo },
    };
    return pieza(prefijo + NOMBRES[cara], w, h, contorno, pos[cara], c, extra[cara] ?? []);
  });
}

/** Rectángulo w×h con ranuras desde arriba (`arriba`) o desde abajo, centradas en las posiciones dadas. */
function division(w: number, h: number, ranuras: number[], ancho: number, prof: number, arriba: boolean): Pt[] {
  const p: Pt[] = [[0, 0]];
  const xs = [...ranuras].sort((a, b) => a - b);
  if (!arriba) for (const x of xs) p.push([x - ancho / 2, 0], [x - ancho / 2, prof], [x + ancho / 2, prof], [x + ancho / 2, 0]);
  p.push([w, 0], [w, h]);
  if (arriba) for (const x of [...xs].reverse()) p.push([x + ancho / 2, h], [x + ancho / 2, h - prof], [x - ancho / 2, h - prof], [x - ancho / 2, h]);
  p.push([0, h]);
  return limpiar(p);
}

/** Convierte lo que el usuario capturó en una caja lista para cortar. */
export function generarCaja(pr: ParamsCaja): ResultadoCaja {
  const errores: string[] = [];
  const avisos: string[] = [];
  const u = MM[pr.unidad] ?? 1;
  const t = Math.max(0.5, +pr.grosor || 0);
  const k = Math.min(1, Math.max(0, +pr.kerf || 0));
  const h = Math.min(1, Math.max(0, +pr.holgura || 0));
  const f = +pr.dedo > 0 ? Math.max(2 * t, +pr.dedo) : Math.min(20, Math.max(6, 3 * t));
  const c: Ctx = { t, k, h, f };
  let a = (+pr.ancho || 0) * u, b = (+pr.fondo || 0) * u, z = (+pr.alto || 0) * u;
  const holgCajon = 1;
  const holgTapa = 0.5;

  // Medidas interiores → exteriores de la caja principal (o del cajón, en el mueble).
  if (pr.medida === 'interior') {
    if (pr.tipo === 'cajon') {
      a = a + 2 * t + 2 * t + 2 * holgCajon;
      b = b + 2 * t + t + holgCajon;
      z = z + t + 2 * t + 2 * holgCajon;
    } else {
      a += 2 * t;
      b += 2 * t;
      z += pr.tipo === 'cerrada' ? 2 * t : t;
    }
  }

  const minimo = 6 * t;
  if (a < minimo || b < minimo || z < minimo) errores.push(`Cada medida exterior debe ser de al menos ${fmt(minimo / u, pr.unidad)} para un material de ${t} mm.`);
  if (a > 3000 || b > 3000 || z > 3000) errores.push('La caja es demasiado grande. Revisa la unidad de medida.');
  if (errores.length) return { piezas: [], exterior: { x: a, y: b, z }, interior: { x: 0, y: 0, z: 0 }, dedo: f, errores, avisos };

  const piezas: Pieza[] = [];
  let interior = { x: a - 2 * t, y: b - 2 * t, z: z - t };

  switch (pr.tipo) {
    case 'abierta':
      piezas.push(...caja(a, b, z, ['fondo', 'frente', 'atras', 'izq', 'der'], c, [0, 0, 0], 'caja'));
      break;
    case 'cerrada':
      piezas.push(...caja(a, b, z, ['fondo', 'tapa', 'frente', 'atras', 'izq', 'der'], c, [0, 0, 0], 'caja'));
      interior = { x: a - 2 * t, y: b - 2 * t, z: z - 2 * t };
      break;
    case 'tapa': {
      piezas.push(...caja(a, b, z, ['fondo', 'frente', 'atras', 'izq', 'der'], c, [0, 0, 0], 'caja'));
      const zt = Math.max(minimo, (+pr.altoTapa || 0) * u);
      if ((+pr.altoTapa || 0) * u < minimo) avisos.push(`La tapa se ajustó a ${fmt(minimo / u, pr.unidad)} de alto, lo mínimo para ese grosor.`);
      if (zt >= z) avisos.push('La tapa es tan alta como la caja. Normalmente mide entre un cuarto y un tercio del alto.');
      const d = t + holgTapa;
      piezas.push(...caja(a + 2 * d, b + 2 * d, zt, ['tapa', 'frente', 'atras', 'izq', 'der'], c, [-d, -d, z + t - zt], 'tapa', 'Tapa: '));
      break;
    }
    case 'divisiones': {
      piezas.push(...caja(a, b, z, ['fondo', 'frente', 'atras', 'izq', 'der'], c, [0, 0, 0], 'caja'));
      const nx = Math.min(12, Math.max(0, Math.floor(+pr.divAncho || 0)));
      const ny = Math.min(12, Math.max(0, Math.floor(+pr.divFondo || 0)));
      const ix = a - 2 * t, iy = b - 2 * t, hd = z - t;
      const juego = 0.5;
      const cx = (ix - nx * t) / (nx + 1), cy = (iy - ny * t) / (ny + 1);
      if (cx < 2 * t || cy < 2 * t) { errores.push('Son demasiadas divisiones para esa caja.'); break; }
      // Centros de cada división, medidos desde la cara interior.
      const xs = Array.from({ length: nx }, (_, i) => (i + 1) * cx + i * t + t / 2);
      const ys = Array.from({ length: ny }, (_, i) => (i + 1) * cy + i * t + t / 2);
      const ancho = t + h;
      // Divisiones paralelas al frente: largo = ancho interior, ranuras desde arriba.
      ys.forEach((y, i) => {
        const w = ix - juego;
        const cont = division(w, hd, xs.map((x) => x - juego / 2), ancho, hd / 2, true);
        piezas.push(pieza(`División a lo ancho ${i + 1}`, w, hd, cont, { o: [t + juego / 2, t + y - t / 2, t], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0], grupo: 'division' }, c));
      });
      // Divisiones paralelas a los lados: largo = fondo interior, ranuras desde abajo.
      xs.forEach((x, i) => {
        const w = iy - juego;
        const cont = division(w, hd, ys.map((y) => y - juego / 2), ancho, hd / 2, false);
        piezas.push(pieza(`División a lo fondo ${i + 1}`, w, hd, cont, { o: [t + x - t / 2, t + juego / 2, t], u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0], grupo: 'division' }, c));
      });
      if (!nx && !ny) avisos.push('Indica al menos una división.');
      break;
    }
    case 'cajon': {
      // Mueble abierto al frente y cajón que entra con 1 mm de juego por lado.
      piezas.push(...caja(a, b, z, ['fondo', 'tapa', 'atras', 'izq', 'der'], c, [0, 0, 0], 'caja', 'Mueble: '));
      const dx = a - 2 * t - 2 * holgCajon, dy = b - t - holgCajon, dz = z - 2 * t - 2 * holgCajon;
      if (dx < minimo || dy < minimo || dz < minimo) { errores.push('El mueble es muy chico para que quepa el cajón.'); break; }
      const r = Math.max(4, Math.min(12, dz / 5, dx / 6));
      const jalador: Circulo = { x: dx / 2, y: dz * 0.62, r };
      piezas.push(...caja(dx, dy, dz, ['fondo', 'frente', 'atras', 'izq', 'der'], c, [t + holgCajon, 0, t + holgCajon], 'cajon', 'Cajón: ', { frente: [jalador] }));
      interior = { x: dx - 2 * t, y: dy - 2 * t, z: dz - t };
      break;
    }
  }

  const hojaW = (+pr.hojaAncho || 0) * u, hojaH = (+pr.hojaAlto || 0) * u;
  const grande = piezas.filter((p) => !cabe(p, hojaW, hojaH, pr.separacion));
  if (grande.length) avisos.push(`${grande.length === 1 ? 'Una pieza no cabe' : grande.length + ' piezas no caben'} en la hoja de ${fmt(hojaW / u, pr.unidad)} × ${fmt(hojaH / u, pr.unidad)}.`);
  if (f < 2.5 * t) avisos.push('Los dedos son angostos para ese grosor; con 3 veces el grosor quedan más firmes.');

  return { piezas, exterior: { x: a, y: b, z }, interior, dedo: f, errores, avisos };
}

function cabe(p: Pieza, W: number, H: number, sep: number) {
  const { w, h } = caja2d(p.corte);
  const ww = w + 2 * sep, hh = h + 2 * sep;
  return (ww <= W && hh <= H) || (hh <= W && ww <= H);
}

export function fmt(mm: number, unidad: Unidad) {
  const dec = unidad === 'mm' ? 1 : unidad === 'cm' ? 2 : 3;
  return `${+mm.toFixed(dec)} ${unidad === 'in' ? 'in' : unidad}`;
}

/* ------------------------------------------------------------------ */
/* Acomodo en la hoja                                                  */
/* ------------------------------------------------------------------ */

function caja2d(p: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

export interface Colocada { pieza: Pieza; x: number; y: number; w: number; h: number; girada: boolean }
export interface Hoja { colocadas: Colocada[] }
export interface Acomodo { hojas: Hoja[]; noCaben: Pieza[]; ancho: number; alto: number; aprovechamiento: number }

/** Acomodo por renglones (primero las piezas más altas), girando 90° cuando conviene. Medidas en mm. */
export function acomodar(piezas: Pieza[], W: number, H: number, sep: number): Acomodo {
  const items = piezas.map((p) => {
    const b = caja2d(p.corte);
    let w = b.w, h = b.h, girada = false;
    // Acostada (más ancha que alta) si cabe; si no, parada.
    if ((h > w && h + 2 * sep <= W) || w + 2 * sep > W) { [w, h] = [h, w]; girada = true; }
    return { pieza: p, w, h, girada };
  }).sort((a, b) => b.h - a.h || b.w - a.w);

  type Renglon = { y: number; h: number; x: number };
  const hojas: { renglones: Renglon[]; colocadas: Colocada[] }[] = [];
  const noCaben: Pieza[] = [];
  for (const it of items) {
    const op = [{ w: it.w, h: it.h, g: it.girada }, { w: it.h, h: it.w, g: !it.girada }];
    if (!op.some((o) => o.w + 2 * sep <= W && o.h + 2 * sep <= H)) { noCaben.push(it.pieza); continue; }
    let puesto = false;
    for (const hoja of hojas) {
      for (const r of hoja.renglones) {
        const o = op.find((o) => o.h <= r.h && r.x + o.w + sep <= W);
        if (o) { hoja.colocadas.push({ pieza: it.pieza, x: r.x, y: r.y, w: o.w, h: o.h, girada: o.g }); r.x += o.w + sep; puesto = true; break; }
      }
      if (puesto) break;
      const ult = hoja.renglones[hoja.renglones.length - 1];
      const y = ult ? ult.y + ult.h + sep : sep;
      const o = op.find((o) => y + o.h + sep <= H && o.w + 2 * sep <= W);
      if (o) {
        hoja.renglones.push({ y, h: o.h, x: sep + o.w + sep });
        hoja.colocadas.push({ pieza: it.pieza, x: sep, y, w: o.w, h: o.h, girada: o.g });
        puesto = true;
        break;
      }
    }
    if (!puesto) {
      const o = op.find((o) => o.w + 2 * sep <= W && o.h + 2 * sep <= H)!;
      hojas.push({ renglones: [{ y: sep, h: o.h, x: sep + o.w + sep }], colocadas: [{ pieza: it.pieza, x: sep, y: sep, w: o.w, h: o.h, girada: o.g }] });
    }
  }
  const area = piezas.filter((p) => !noCaben.includes(p)).reduce((s, p) => s + p.area, 0);
  // Los renglones se acomodaron desde abajo; se reflejan para que empiecen arriba a la izquierda en el archivo.
  for (const h of hojas) for (const c of h.colocadas) c.y = H - c.y - c.h;
  return { hojas: hojas.map((h) => ({ colocadas: h.colocadas })), noCaben, ancho: W, alto: H, aprovechamiento: hojas.length ? area / (hojas.length * W * H) : 0 };
}

/** Contorno de corte y agujeros de una pieza ya colocada en la hoja (y hacia arriba, en mm). */
export function enHoja(c: Colocada): { contorno: Pt[]; agujeros: Circulo[] } {
  const b = caja2d(c.pieza.corte);
  const tr = ([x, y]: Pt): Pt => {
    const lx = x - b.x0, ly = y - b.y0;
    return c.girada ? [c.x + ly, c.y + (b.w - lx)] : [c.x + lx, c.y + ly];
  };
  return {
    contorno: c.pieza.corte.map(tr),
    agujeros: c.pieza.agujerosCorte.map((a) => { const [x, y] = tr([a.x, a.y]); return { x, y, r: a.r }; }),
  };
}

/* ------------------------------------------------------------------ */
/* Archivos                                                            */
/* ------------------------------------------------------------------ */

const n3 = (n: number) => +n.toFixed(3);

/** SVG en milímetros, líneas rojas de 0.1 mm (corte en LightBurn, RDWorks, LaserGRBL…). */
export function svgHoja(a: Acomodo, i: number, vista = false): string {
  const { ancho: W, alto: H } = a;
  const partes = a.hojas[i].colocadas.map((c) => {
    const { contorno, agujeros } = enHoja(c);
    const d = 'M' + contorno.map(([x, y]) => `${n3(x)} ${n3(H - y)}`).join(' L') + ' Z';
    const cs = agujeros.map((g) => `<circle cx="${n3(g.x)}" cy="${n3(H - g.y)}" r="${n3(g.r)}"/>`).join('');
    return `<path d="${d}"/>${cs}`;
  }).join('\n');
  if (vista) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><rect width="${W}" height="${H}" class="hoja"/><g class="piezas">${partes}</g></svg>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n<g fill="none" stroke="#ff0000" stroke-width="0.1">\n${partes}\n</g>\n</svg>\n`;
}

/** DXF R12 en milímetros con líneas y círculos, lo que abren todos los programas de corte. */
export function dxfHoja(a: Acomodo, i: number): string {
  const o: string[] = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '9', '$MEASUREMENT', '70', '1', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '1', '0', 'LAYER', '2', 'CORTE', '70', '0', '62', '1', '6', 'CONTINUOUS', '0', 'ENDTAB', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES'];
  for (const c of a.hojas[i].colocadas) {
    const { contorno, agujeros } = enHoja(c);
    contorno.forEach((p, j) => {
      const q = contorno[(j + 1) % contorno.length];
      o.push('0', 'LINE', '8', 'CORTE', '10', `${n3(p[0])}`, '20', `${n3(p[1])}`, '30', '0', '11', `${n3(q[0])}`, '21', `${n3(q[1])}`, '31', '0');
    });
    for (const g of agujeros) o.push('0', 'CIRCLE', '8', 'CORTE', '10', `${n3(g.x)}`, '20', `${n3(g.y)}`, '30', '0', '40', `${n3(g.r)}`);
  }
  o.push('0', 'ENDSEC', '0', 'EOF');
  return o.join('\r\n') + '\r\n';
}

/** Lista de piezas agrupando las iguales. */
export function listaPiezas(piezas: Pieza[]) {
  const m = new Map<string, { nombre: string; ancho: number; alto: number; cantidad: number }>();
  for (const p of piezas) {
    const base = p.nombre.replace(/ \d+$/, '');
    const clave = `${base}|${p.ancho.toFixed(2)}|${p.alto.toFixed(2)}`;
    const x = m.get(clave);
    if (x) x.cantidad++;
    else m.set(clave, { nombre: base, ancho: p.ancho, alto: p.alto, cantidad: 1 });
  }
  return [...m.values()];
}

/** Texto corto para una cotización: "Caja con tapa 15 × 10 × 8 cm, MDF 3 mm". */
export function descripcionCaja(p: ParamsCaja, r: ResultadoCaja) {
  const nombres: Record<TipoCaja, string> = { abierta: 'Caja sin tapa', cerrada: 'Caja cerrada', tapa: 'Caja con tapa', divisiones: 'Caja con divisiones', cajon: 'Mueble con cajón' };
  const u = MM[p.unidad];
  const m = (x: number) => +(x / u).toFixed(p.unidad === 'mm' ? 0 : p.unidad === 'cm' ? 1 : 2);
  const mat = MATERIALES.find((x) => x.id === p.material);
  const material = mat && mat.id !== 'otro' ? `${mat.nombre} ${p.grosor} mm` : `material de ${p.grosor} mm`;
  const div = p.tipo === 'divisiones' ? `, ${(p.divAncho + 1) * (p.divFondo + 1)} compartimentos` : '';
  return `${nombres[p.tipo]} ${m(r.exterior.x)} × ${m(r.exterior.y)} × ${m(r.exterior.z)} ${p.unidad}, ${material}${div}`;
}
