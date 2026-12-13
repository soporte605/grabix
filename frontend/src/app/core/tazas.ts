/**
 * Simulador de tazas sublimadas: medidas de las plantillas por taza y método, revisión del diseño
 * (orillas, asa, resolución) y dibujo de la plantilla lista para imprimir. Todo en milímetros.
 */

export type TipoTaza = 'recta' | 'conica' | 'magica' | 'otra';

export interface Taza {
  id: string;
  nombre: string;
  /** Diámetro de la boca y del fondo, alto del cuerpo (mm). */
  diamArriba: number;
  diamAbajo: number;
  alto: number;
  /** Plantilla de papel: ancho (a lo largo de la taza) y alto, en mm. */
  ancho: number;
  altoImp: number;
  tipo: TipoTaza;
  nota: string;
}

/** Medidas típicas de las tazas blancas para sublimar. Varían un poco por fabricante: se pueden ajustar en "Otra medida". */
export const TAZAS: Taza[] = [
  { id: '11', nombre: 'Taza de 11 oz', diamArriba: 82, diamAbajo: 82, alto: 95, ancho: 210, altoImp: 90, tipo: 'recta', nota: 'La más común. Plantilla de unos 21 × 9 cm (20 a 21 cm de largo según el fabricante).' },
  { id: '15', nombre: 'Taza de 15 oz', diamArriba: 86, diamAbajo: 86, alto: 120, ancho: 220, altoImp: 105, tipo: 'recta', nota: 'Más alta. Plantilla de unos 22 × 10.5 cm.' },
  { id: 'magica', nombre: 'Taza mágica de 11 oz', diamArriba: 82, diamAbajo: 82, alto: 95, ancho: 200, altoImp: 88, tipo: 'magica', nota: 'Cambia de negro a blanco con el calor. Su área es un poco menor, de unos 20 × 8.8 cm.' },
  { id: 'latte', nombre: 'Taza cónica / latte de 12 oz', diamArriba: 95, diamAbajo: 70, alto: 100, ancho: 215, altoImp: 90, tipo: 'conica', nota: 'Se angosta hacia abajo. Pide una plantilla para taza cónica: el papel plano estira el diseño.' },
  { id: 'otra', nombre: 'Otra medida', diamArriba: 82, diamAbajo: 82, alto: 95, ancho: 210, altoImp: 90, tipo: 'otra', nota: 'Escribe la medida de tu plantilla.' },
];

export type Metodo = 'plancha' | 'horno';

export interface MetodoInfo {
  id: Metodo;
  nombre: string;
  corto: string;
  /** Margen (mm) que se deja desde la orilla de la plantilla hasta el diseño. */
  margenLado: number;
  margenVertical: number;
  descripcion: string;
  consejos: string[];
}

export const METODOS: MetodoInfo[] = [
  {
    id: 'plancha', nombre: 'Plancha para tazas', corto: 'Plancha',
    margenLado: 4, margenVertical: 4,
    descripcion: 'La resistencia abraza la taza y calienta solo su zona. Lo que queda fuera de esa zona no se transfiere.',
    consejos: [
      'El papel se queda quieto con cinta térmica, así que las orillas salen limpias si el diseño está dentro de la zona de calor.',
      'Revisa que la resistencia de tu plancha cubra el alto del diseño: si el diseño es más alto, la orilla sale clara o sin color.',
      'Apoya la unión del papel en la parte recta de la taza, lejos del asa.',
    ],
  },
  {
    id: 'horno', nombre: 'Horno con película termoencogible', corto: 'Horno',
    margenLado: 6, margenVertical: 6,
    descripcion: 'La película aprieta el papel al calentarse. Si se arruga o el papel se mueve, la tinta se corre en las orillas.',
    consejos: [
      'Pega el papel con cinta térmica en las cuatro esquinas y estira bien la película, sin arrugas ni burbujas.',
      'Deja un margen un poco mayor: el papel puede moverse un milímetro o dos al encoger la película.',
      'Quita la película y el papel apenas salgan del horno, de un solo movimiento, para evitar manchas por vapor.',
    ],
  },
];

export interface Colocacion {
  /** Ancho del diseño sobre la taza (mm); el alto sale de la proporción de la imagen. */
  ancho: number;
  /** Desplazamiento respecto al centro de la cara (mm). Positivo: a la derecha y hacia abajo. */
  dx: number;
  dy: number;
}

export type Disposicion = 'una' | 'dos' | 'envolvente';

export const DISPOSICIONES: { id: Disposicion; nombre: string; ayuda: string }[] = [
  { id: 'una', nombre: 'Una cara', ayuda: 'El diseño va al frente, lejos del asa.' },
  { id: 'dos', nombre: 'Dos caras', ayuda: 'El mismo diseño al frente y por el otro lado.' },
  { id: 'envolvente', nombre: 'Envolvente', ayuda: 'Una sola imagen que rodea la taza, ideal para fondos y patrones.' },
];

/** Cuánto se ve de frente de la taza: unos 100° de la vuelta. */
export function anchoCara(t: Taza) { return Math.round(Math.PI * ((t.diamArriba + t.diamAbajo) / 2) * (100 / 360)); }

export function circunferencia(t: Taza) { return Math.PI * ((t.diamArriba + t.diamAbajo) / 2); }

/** Centros (mm desde la izquierda de la plantilla) donde va el diseño. */
export function centros(t: Taza, d: Disposicion): number[] {
  if (d === 'envolvente') return [t.ancho / 2];
  if (d === 'dos') return [t.ancho / 4, (t.ancho * 3) / 4];
  return [(t.ancho * 3) / 4];
}

export interface Zona { x0: number; x1: number; y0: number; y1: number }

/** Zona segura (dentro de los márgenes del método) para cada diseño. */
export function zonasSeguras(t: Taza, m: MetodoInfo, d: Disposicion): Zona[] {
  const y0 = m.margenVertical, y1 = t.altoImp - m.margenVertical;
  if (d === 'envolvente') return [{ x0: m.margenLado, x1: t.ancho - m.margenLado, y0, y1 }];
  const mitad = t.ancho / 2, hueco = 4;
  if (d === 'dos') return [
    { x0: m.margenLado, x1: mitad - hueco, y0, y1 },
    { x0: mitad + hueco, x1: t.ancho - m.margenLado, y0, y1 },
  ];
  // Una cara: lo que cabe en su mitad de la plantilla.
  return [{ x0: mitad + hueco, x1: t.ancho - m.margenLado, y0, y1 }];
}

/** Zona de papel completa por diseño (hasta donde llega la plantilla). */
export function zonasPapel(t: Taza, d: Disposicion): Zona[] {
  const y1 = t.altoImp;
  if (d === 'envolvente') return [{ x0: 0, x1: t.ancho, y0: 0, y1 }];
  const mitad = t.ancho / 2;
  if (d === 'dos') return [{ x0: 0, x1: mitad, y0: 0, y1 }, { x0: mitad, x1: t.ancho, y0: 0, y1 }];
  return [{ x0: mitad, x1: t.ancho, y0: 0, y1 }];
}

/** Parte de la imagen que realmente tiene color (sin el margen transparente), en fracciones 0 a 1. */
export interface Tinta { x0: number; y0: number; x1: number; y1: number }
export const TINTA_COMPLETA: Tinta = { x0: 0, y0: 0, x1: 1, y1: 1 };

export interface Entrada {
  taza: Taza;
  metodo: MetodoInfo;
  disposicion: Disposicion;
  col: Colocacion;
  /** Proporción alto/ancho de la imagen. */
  proporcion: number;
  tinta: Tinta;
  /** Píxeles de ancho de la imagen; null si es vectorial (SVG). */
  pixeles: number | null;
}

/** Rectángulo de tinta (mm, sobre la plantilla) para cada copia del diseño. */
export function rectosTinta(e: Entrada): { x0: number; y0: number; x1: number; y1: number }[] {
  const w = e.col.ancho, h = w * e.proporcion;
  return centros(e.taza, e.disposicion).map((cx) => {
    const ix = cx + e.col.dx - w / 2, iy = e.taza.altoImp / 2 + e.col.dy - h / 2;
    return { x0: ix + e.tinta.x0 * w, y0: iy + e.tinta.y0 * h, x1: ix + e.tinta.x1 * w, y1: iy + e.tinta.y1 * h };
  });
}

export type Nivel = 'ok' | 'aviso' | 'error' | 'info';
export interface Hallazgo { nivel: Nivel; titulo: string; detalle: string }

export interface Revision {
  estado: 'ok' | 'aviso' | 'error';
  hallazgos: Hallazgo[];
  /** ppp reales a la medida impresa; null si es vectorial. */
  ppp: number | null;
  /** Ancho recomendado (mm) para que quepa en la zona segura. */
  anchoIdeal: number;
  tintaAncho: number;
  tintaAlto: number;
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');

/** Ancho de imagen (mm) con el que la tinta cabe justo en la zona segura. */
export function anchoIdeal(e: Entrada): number {
  const z = zonasSeguras(e.taza, e.metodo, e.disposicion)[0];
  const tw = Math.max(0.05, e.tinta.x1 - e.tinta.x0), th = Math.max(0.05, e.tinta.y1 - e.tinta.y0);
  const wTinta = Math.min((z.x1 - z.x0), (z.y1 - z.y0) / (e.proporcion * th / tw));
  return Math.max(10, Math.floor((wTinta / tw) * 10) / 10);
}

/** Revisa dónde cae el diseño y avisa de lo que podría salir manchado, cortado o borroso. */
export function revisar(e: Entrada): Revision {
  const h: Hallazgo[] = [];
  const rectos = rectosTinta(e);
  const papel = zonasPapel(e.taza, e.disposicion);
  const seguras = zonasSeguras(e.taza, e.metodo, e.disposicion);
  const t = e.taza, m = e.metodo;
  const tw = (e.tinta.x1 - e.tinta.x0) * e.col.ancho, th = (e.tinta.y1 - e.tinta.y0) * e.col.ancho * e.proporcion;

  // Cuánto se sale por cada lado: del papel (no se imprime) y de la zona segura (riesgo de mancha).
  let fueraArriba = 0, fueraAbajo = 0, fueraIzq = 0, fueraDer = 0;
  let cercaArriba = 0, cercaAbajo = 0, cercaIzq = 0, cercaDer = 0;
  rectos.forEach((r, i) => {
    const p = papel[Math.min(i, papel.length - 1)], s = seguras[Math.min(i, seguras.length - 1)];
    fueraArriba = Math.max(fueraArriba, p.y0 - r.y0);
    fueraAbajo = Math.max(fueraAbajo, r.y1 - p.y1);
    fueraIzq = Math.max(fueraIzq, p.x0 - r.x0);
    fueraDer = Math.max(fueraDer, r.x1 - p.x1);
    cercaArriba = Math.max(cercaArriba, s.y0 - r.y0);
    cercaAbajo = Math.max(cercaAbajo, r.y1 - s.y1);
    cercaIzq = Math.max(cercaIzq, s.x0 - r.x0);
    cercaDer = Math.max(cercaDer, r.x1 - s.x1);
  });
  const eps = 0.3;
  const sale = (v: number) => v > eps;
  const ideal = anchoIdeal(e);
  const sugerencia = `Usa un ancho de ${f1(ideal)} mm o menos, o pulsa “Ajustar a la zona segura”.`;

  // Un fondo que llega a las orillas con hasta 3 mm de sobrante (sangrado) es normal en diseños envolventes.
  const cubreTodo = e.disposicion === 'envolvente' && fueraIzq >= -eps && fueraDer >= -eps && fueraArriba >= -eps && fueraAbajo >= -eps
    && Math.max(fueraIzq, fueraDer, fueraArriba, fueraAbajo) <= 3;

  // 1) Se pasa del papel o de la zona de calor.
  const lados: string[] = [];
  if (sale(fueraArriba)) lados.push(`arriba ${f1(fueraArriba)} mm`);
  if (sale(fueraAbajo)) lados.push(`abajo ${f1(fueraAbajo)} mm`);
  const ladosAsa: string[] = [];
  if (sale(fueraIzq)) ladosAsa.push(`izquierda ${f1(fueraIzq)} mm`);
  if (sale(fueraDer)) ladosAsa.push(`derecha ${f1(fueraDer)} mm`);
  const pasaAlgo = lados.length > 0 || ladosAsa.length > 0;
  if (pasaAlgo && !cubreTodo) {
    const partes: string[] = [];
    if (lados.length) partes.push(`Se pasa de la plantilla (${lados.join(', ')}). Esa parte llega a la orilla de la taza o a la boca y sale cortada, clara o con tinta corrida.`);
    if (ladosAsa.length) {
      partes.push(e.disposicion === 'envolvente'
        ? `Se pasa del largo de la plantilla (${ladosAsa.join(', ')}) y llega a la zona del asa: ahí el papel no abraza la taza, así que la imagen sale cortada o manchada.`
        : `Invade el espacio de la otra cara o el asa (${ladosAsa.join(', ')}): ahí el papel no pega bien y quedan bordes manchados.`);
    }
    h.push({ nivel: 'error', titulo: 'El diseño es demasiado grande', detalle: `${partes.join(' ')} ${sugerencia}` });
  } else if (!cubreTodo && (sale(cercaArriba) || sale(cercaAbajo) || sale(cercaIzq) || sale(cercaDer))) {
    const cerca: string[] = [];
    if (sale(cercaArriba)) cerca.push('arriba');
    if (sale(cercaAbajo)) cerca.push('abajo');
    if (sale(cercaIzq)) cerca.push(e.disposicion === 'envolvente' ? 'a la izquierda (lado del asa)' : 'a la izquierda');
    if (sale(cercaDer)) cerca.push(e.disposicion === 'envolvente' ? 'a la derecha (lado del asa)' : 'a la derecha');
    h.push({
      nivel: 'aviso', titulo: 'Queda muy cerca de las orillas',
      detalle: `Está pegado ${cerca.join(' y ')}. Con ${m.nombre.toLowerCase()} conviene dejar ${m.margenVertical} mm arriba y abajo y ${m.margenLado} mm a los lados para que no salga un borde manchado o sin color. ${sugerencia}`,
    });
  } else if (cubreTodo) {
    h.push({
      nivel: 'info', titulo: 'Cubre toda la plantilla',
      detalle: m.id === 'horno'
        ? 'Sirve para fondos de color. Las orillas pueden salir con una sombra ligera: pega bien el papel con cinta térmica y estira la película sin arrugas.'
        : 'Sirve para fondos de color. Las orillas pueden salir con una sombra ligera: pega el papel con cinta térmica y revisa que la resistencia cubra todo el alto.',
    });
  } else {
    h.push({
      nivel: 'ok', titulo: 'Está dentro de la zona segura',
      detalle: `Mide ${f1(tw)} × ${f1(th)} mm y queda a salvo de las orillas, de la boca y del asa.`,
    });
  }

  // 2) Texto o rostros en el borde de la cara visible.
  if (e.disposicion !== 'envolvente') {
    const cara = anchoCara(t);
    if (tw > cara + 20) h.push({ nivel: 'info', titulo: 'Parte del diseño se verá de lado', detalle: `De frente se ven unos ${cara} mm de la taza. Lo que pase de ahí se ve curvo; pon los textos importantes en el centro.` });
  }

  // 3) Resolución a la medida impresa.
  let ppp: number | null = null;
  if (e.pixeles != null) {
    ppp = Math.round(e.pixeles / (e.col.ancho / 25.4));
    if (ppp >= 250) h.push({ nivel: 'ok', titulo: `Resolución excelente (${ppp} ppp)`, detalle: 'Se imprime nítido a este tamaño.' });
    else if (ppp >= 180) h.push({ nivel: 'ok', titulo: `Buena resolución (${ppp} ppp)`, detalle: 'Se verá bien. Para detalles finos y textos chicos lo ideal es 300 ppp.' });
    else if (ppp >= 120) h.push({ nivel: 'aviso', titulo: `Resolución justa (${ppp} ppp)`, detalle: `A ${f1(e.col.ancho)} mm de ancho la imagen se puede ver suave. Usa una de al menos ${Math.ceil((e.col.ancho / 25.4) * 250)} px de ancho, o hazla más chica.` });
    else h.push({ nivel: 'error', titulo: `Resolución baja (${ppp} ppp)`, detalle: `A este tamaño se verá pixelada. Necesitas una imagen de unos ${Math.ceil((e.col.ancho / 25.4) * 300)} px de ancho para 300 ppp, o un SVG.` });
  } else {
    h.push({ nivel: 'ok', titulo: 'Imagen vectorial', detalle: 'Un SVG se imprime nítido a cualquier tamaño.' });
  }

  // 4) Notas del tipo de taza.
  if (t.tipo === 'conica') h.push({ nivel: 'aviso', titulo: 'Taza cónica', detalle: 'El papel plano se estira arriba y se arruga abajo. Si tu proveedor tiene plantilla para cono, úsala; si no, deja el diseño centrado y sin líneas rectas largas.' });
  if (t.tipo === 'magica') h.push({ nivel: 'info', titulo: 'Taza mágica', detalle: 'Usa menos tiempo y temperatura que una taza blanca (sigue las instrucciones de tu proveedor) y evita pasarte de las orillas: el recubrimiento se marca fácil.' });

  const estado: Revision['estado'] = h.some((x) => x.nivel === 'error') ? 'error' : h.some((x) => x.nivel === 'aviso') ? 'aviso' : 'ok';
  return { estado, hallazgos: h, ppp, anchoIdeal: ideal, tintaAncho: tw, tintaAlto: th };
}

/** Colocación que deja la tinta centrada y lo más grande posible dentro de la zona segura. */
export function ajustarASegura(e: Entrada): Colocacion {
  const w = anchoIdeal(e);
  const tcx = (e.tinta.x0 + e.tinta.x1) / 2 - 0.5, tcy = (e.tinta.y0 + e.tinta.y1) / 2 - 0.5;
  const z = seguras0(e);
  const cx0 = centros(e.taza, e.disposicion)[0];
  const objetivoX = (z.x0 + z.x1) / 2, objetivoY = (z.y0 + z.y1) / 2;
  return { ancho: w, dx: objetivoX - cx0 - tcx * w, dy: objetivoY - e.taza.altoImp / 2 - tcy * w * e.proporcion };
}
function seguras0(e: Entrada) { return zonasSeguras(e.taza, e.metodo, e.disposicion)[0]; }

/** Colocación centrada con la medida actual. */
export function centrar(e: Entrada): Colocacion {
  const z = seguras0(e);
  const tcx = (e.tinta.x0 + e.tinta.x1) / 2 - 0.5, tcy = (e.tinta.y0 + e.tinta.y1) / 2 - 0.5;
  const w = e.col.ancho;
  return { ancho: w, dx: (z.x0 + z.x1) / 2 - centros(e.taza, e.disposicion)[0] - tcx * w, dy: (z.y0 + z.y1) / 2 - e.taza.altoImp / 2 - tcy * w * e.proporcion };
}

export interface OpcionesDibujo {
  /** Píxeles por milímetro. */
  escala: number;
  espejo?: boolean;
}

/** Dibuja la plantilla (solo el diseño, fondo transparente) tal como se va a imprimir. */
export function dibujarPlantilla(c: HTMLCanvasElement, img: CanvasImageSource, e: Entrada, o: OpcionesDibujo) {
  const W = Math.round(e.taza.ancho * o.escala), H = Math.round(e.taza.altoImp * o.escala);
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  g.save();
  if (o.espejo) { g.translate(W, 0); g.scale(-1, 1); }
  g.imageSmoothingQuality = 'high';
  const w = e.col.ancho, h = w * e.proporcion;
  for (const cx of centros(e.taza, e.disposicion)) {
    g.drawImage(img, (cx + e.col.dx - w / 2) * o.escala, (e.taza.altoImp / 2 + e.col.dy - h / 2) * o.escala, w * o.escala, h * o.escala);
  }
  g.restore();
}

/** Agrega al PNG el tamaño de impresión (pixeles por metro) para que se abra a la medida real. */
export async function pngConPpp(canvas: HTMLCanvasElement, ppp: number): Promise<Blob> {
  const blob: Blob = await new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('png'))), 'image/png'));
  const buf = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(ppp / 0.0254);
  const datos = new Uint8Array(13);
  const v = new DataView(datos.buffer);
  v.setUint32(0, ppm); v.setUint32(4, ppm); datos[8] = 1;
  const tipo = new TextEncoder().encode('pHYs');
  const crcEntrada = new Uint8Array(4 + 9);
  crcEntrada.set(tipo, 0); crcEntrada.set(datos.subarray(0, 9), 4);
  const chunk = new Uint8Array(4 + 4 + 9 + 4);
  const cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9); chunk.set(tipo, 4); chunk.set(datos.subarray(0, 9), 8); cv.setUint32(17, crc32(crcEntrada));
  // Después del bloque IHDR (8 de firma + 25).
  const salida = new Uint8Array(buf.length + chunk.length);
  salida.set(buf.subarray(0, 33), 0); salida.set(chunk, 33); salida.set(buf.subarray(33), 33 + chunk.length);
  return new Blob([salida], { type: 'image/png' });
}

function crc32(b: Uint8Array) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < b.length; n++) {
    c = (crc ^ b[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Diseño de ejemplo (SVG) para probar sin subir nada. */
export function disenoEjemplo(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67be28"/><stop offset="1" stop-color="#0b6b8a"/></linearGradient></defs>
<circle cx="500" cy="500" r="480" fill="url(#g)"/>
<circle cx="500" cy="500" r="440" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="4 22" stroke-linecap="round"/>
<path d="M500 700C330 585 270 485 320 405c42-66 140-58 180 8 40-66 138-74 180-8 50 80-10 180-180 295z" fill="#fff" opacity=".95"/>
<text x="500" y="250" font-family="Arial, Helvetica, sans-serif" font-size="96" font-weight="700" fill="#fff" text-anchor="middle">LA MEJOR</text>
<text x="500" y="858" font-family="Arial, Helvetica, sans-serif" font-size="120" font-weight="800" fill="#fff" text-anchor="middle">MAMÁ</text>
</svg>`;
}
