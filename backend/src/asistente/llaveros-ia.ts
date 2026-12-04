/**
 * La IA no dibuja los llaveros: propone los datos (nombres, letra, forma, medidas) y el generador
 * del frontend (core/llaveros.ts) arma las piezas con la fuente real.
 */

export const FUENTES_LLAVERO = ['pacifico', 'lobster', 'courgette', 'luckiest', 'archivo'] as const;
export const FORMAS_LLAVERO = ['silueta', 'rectangulo', 'ovalo', 'circulo'] as const;
export const COLORES_LLAVERO = ['#c49a6c', '#f4f1ea', '#1f1f22', '#e0b54a', '#c8303a', '#e78fb3', '#2f6fd6'] as const;
const MATERIALES = ['mdf', 'triplay', 'acrilico', 'otro'] as const;

const NUM = { type: 'number' } as const;

export const FORMATO_LLAVERO = {
  type: 'object' as const,
  properties: {
    nombres: { type: 'array', items: { type: 'string' }, description: 'Un texto por llavero (nombre o frase corta). Si piden varios iguales, repítelo. Máximo 80.' },
    fuente: { type: 'string', enum: [...FUENTES_LLAVERO], description: 'pacifico = manuscrita unida (la más popular y resistente); lobster = manuscrita gruesa; courgette = cursiva elegante y delgada; luckiest = bloque divertido para niños; archivo = bloque moderno y serio' },
    forma: { type: 'string', enum: [...FORMAS_LLAVERO], description: 'silueta = la base sigue la forma de las letras; rectangulo = placa; ovalo; circulo' },
    estilo: { type: 'string', enum: ['capas', 'embutido', 'grabado'], description: 'capas = letras cortadas (en una pieza) que se pegan encima de la base, con guía marcada; embutido = fondo + marco con el nombre calado y letras de otro color que entran al ras (doble grosor, sin alinear); grabado = una pieza con las letras grabadas' },
    alto: { ...NUM, description: 'Alto de las letras en mm (10 a 40; 14 a 18 es lo normal)' },
    anchoMax: { ...NUM, description: 'Ancho máximo de las letras en mm (30 a 150; 55 a 70 es lo normal)' },
    margen: { ...NUM, description: 'Borde de la base alrededor de las letras en mm (2 a 6)' },
    argolla: { type: 'string', enum: ['izquierda', 'arriba', 'ninguna'] },
    agujero: { ...NUM, description: 'Diámetro del agujero en mm (4 a 5 para argolla normal)' },
    material: { type: 'string', enum: [...MATERIALES] },
    grosor: { ...NUM, description: 'Grosor de la base en mm (3 es lo común)' },
    colorLetras: { type: 'string', enum: [...COLORES_LLAVERO], description: 'Color de las letras encima: natural, blanco, negro, dorado, rojo, rosa, azul' },
    nota: { type: 'string', description: 'Una o dos frases en español sencillo: qué armaste y por qué' },
  },
  required: ['nombres', 'fuente', 'forma', 'estilo', 'alto', 'anchoMax', 'margen', 'argolla', 'agujero', 'material', 'grosor', 'colorLetras', 'nota'],
  additionalProperties: false,
};

export const GUIA_LLAVERO = `Diseñas llaveros de nombre para corte láser para talleres en México.
Te describen el pedido (evento, nombres, estilo, material) y devuelves sus datos; un generador dibuja las piezas con la fuente real.
- Si pegan una lista de nombres, usa exactamente esos nombres, con sus acentos. Si piden "20 llaveros de Ximena", repite el nombre 20 veces.
- Si no dan nombres, deja los que trae disenoActual o propone 3 de ejemplo y dilo en la nota.
- Bodas, XV años, bautizos: letra pacifico o courgette, silueta, letras encima en dorado o blanco. Niños: luckiest con colores. Empresas: archivo en placa.
- Si piden que las letras queden al ras, incrustadas o sin tener que alinearlas, usa embutido.
- MDF 3 mm por omisión. Letras de menos de 12 mm se quiebran en MDF; con courgette usa 16 mm o más.
- Si piden un cambio ("más grandes", "argolla arriba"), parte de disenoActual y cambia solo eso.
- Solo llaveros o placas con texto; si piden otra cosa, haz el llavero más cercano y dilo en la nota.`;

export interface LlaveroIA {
  nombres: string[]; fuente: string; forma: string; estilo: string; alto: number; anchoMax: number; margen: number;
  argolla: string; agujero: number; material: string; grosor: number; colorLetras: string; nota: string;
}

const de = <T extends string>(lista: readonly T[], v: unknown, def: T): T => (lista.includes(v as T) ? (v as T) : def);
const rango = (v: unknown, min: number, max: number, def: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, +n.toFixed(1))) : def; };

/** Limpia lo que propone la IA y lo deja como parámetros del generador. */
export function limpiarLlavero(x: Partial<LlaveroIA>) {
  const nombres = (Array.isArray(x.nombres) ? x.nombres : []).map((n) => String(n).replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean).slice(0, 80);
  const material = de(MATERIALES, x.material, 'mdf');
  return {
    params: {
      nombres: (nombres.length ? nombres : ['Sofía']).join('\n'),
      fuente: de(FUENTES_LLAVERO, x.fuente, 'pacifico'),
      forma: de(FORMAS_LLAVERO, x.forma, 'silueta'),
      estilo: de(['capas', 'embutido', 'grabado'] as const, x.estilo, 'capas'),
      unir: true,
      alto: rango(x.alto, 6, 60, 16),
      anchoMax: rango(x.anchoMax, 20, 200, 60),
      margen: rango(x.margen, 1, 10, 3),
      argolla: de(['izquierda', 'arriba', 'ninguna'] as const, x.argolla, 'izquierda'),
      agujero: rango(x.agujero, 2, 10, 4.5),
      material,
      grosor: rango(x.grosor, 1, 12, 3),
      kerf: material === 'acrilico' ? 0.12 : 0.15,
      colorLetras: de(COLORES_LLAVERO, x.colorLetras, '#f4f1ea'),
    },
    nota: String(x.nota || '').slice(0, 400),
  };
}

/** Enlace a /app/llaveros con el diseño en base64url. */
export function enlaceLlavero(params: Record<string, unknown>) {
  return '/app/llaveros/' + Buffer.from(JSON.stringify(params)).toString('base64url');
}
