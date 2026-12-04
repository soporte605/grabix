/**
 * La IA no dibuja las piezas: solo propone los datos de la caja (tipo, medidas, material) y el
 * generador del frontend (core/cajas.ts) dibuja las uniones con kerf y holgura. Así siempre encaja.
 */

export const TIPOS_CAJA = ['abierta', 'cerrada', 'tapa', 'divisiones', 'cajon'] as const;
export const MATERIALES_CAJA = ['mdf', 'triplay', 'acrilico', 'carton', 'otro'] as const;

const NUM = { type: 'number' } as const;
const INT = { type: 'integer' } as const;

/** Esquema de salida (y de entrada de la herramienta del asistente). */
export const FORMATO_CAJA = {
  type: 'object' as const,
  properties: {
    nombre: { type: 'string', description: 'Nombre corto para guardar el diseño, p. ej. "Caja para 6 tazas"' },
    tipo: { type: 'string', enum: [...TIPOS_CAJA], description: 'abierta = sin tapa (charola); cerrada = 6 caras fijas; tapa = caja con tapa que entra por encima; divisiones = sin tapa con compartimentos; cajon = mueble con cajón' },
    unidad: { type: 'string', enum: ['mm', 'cm', 'in'] },
    medida: { type: 'string', enum: ['exterior', 'interior'], description: 'interior si las medidas son el espacio útil para meter algo (tazas, botellas, joyería)' },
    ancho: { ...NUM, description: 'En la unidad elegida' },
    fondo: NUM,
    alto: NUM,
    altoTapa: { ...NUM, description: 'Alto de la tapa (tipo tapa); entre un cuarto y un tercio del alto' },
    divAncho: { ...INT, description: 'Divisiones paralelas a los lados (0-12); compartimentos a lo ancho = divAncho + 1' },
    divFondo: { ...INT, description: 'Divisiones paralelas al frente (0-12); compartimentos a lo fondo = divFondo + 1' },
    material: { type: 'string', enum: [...MATERIALES_CAJA] },
    grosor: { ...NUM, description: 'Grosor del material en mm (MDF y triplay 3 mm es lo más común; acrílico 3 mm; cartón 2 mm)' },
    nota: { type: 'string', description: 'Una o dos frases en español sencillo: qué medidas usaste y por qué' },
  },
  required: ['nombre', 'tipo', 'unidad', 'medida', 'ancho', 'fondo', 'alto', 'altoTapa', 'divAncho', 'divFondo', 'material', 'grosor', 'nota'],
  additionalProperties: false,
};

export const GUIA_CAJA = `Diseñas cajas para corte láser con uniones dentadas (finger joints) para talleres en México.
Te describen la caja que quieren (para qué es, qué va adentro, medidas o material) y devuelves sus datos; un generador dibuja las piezas.
- Si van a guardar objetos, usa medida "interior" y suma holgura: 3 a 5 mm por lado para objetos rígidos, más si son irregulares.
- Medidas típicas: taza 11 oz = 8.2 cm de diámetro, 9.5 cm de alto y 12 cm con el asa; termo 600 ml = 7.5 × 26 cm; botella de vino = 8 × 32 cm; celular = 8 × 16 × 1 cm; tarjeta de presentación = 9 × 5 cm; hoja carta = 21.6 × 27.9 cm.
- Para varios objetos iguales usa tipo "divisiones" (o "tapa" si piden tapa) y calcula el espacio de cada compartimento; con tapa no hay divisiones.
- Si no dan medidas, propón unas razonables para el uso. Si dan medidas, respétalas.
- Usa cm salvo que hablen en mm o pulgadas. Cada medida entre 2 y 100 cm.
- Material por omisión: MDF de 3 mm. Para cajas grandes (más de 40 cm) sugiere 5 o 6 mm.
- divAncho y divFondo en 0 si el tipo no es "divisiones". altoTapa solo cuenta en tipo "tapa".
- No diseñes otra cosa que no sea una caja; si piden otra cosa, haz la caja más cercana y dilo en la nota.`;

export interface CajaIA {
  nombre: string; tipo: (typeof TIPOS_CAJA)[number]; unidad: 'mm' | 'cm' | 'in'; medida: 'exterior' | 'interior';
  ancho: number; fondo: number; alto: number; altoTapa: number; divAncho: number; divFondo: number;
  material: (typeof MATERIALES_CAJA)[number]; grosor: number; nota: string;
}

const KERF: Record<string, number> = { mdf: 0.15, triplay: 0.15, acrilico: 0.12, carton: 0.2, otro: 0.15 };
const MM: Record<string, number> = { mm: 1, cm: 10, in: 25.4 };

/** Limpia lo que propone la IA y lo deja como parámetros del generador. */
export function limpiarCaja(x: Partial<CajaIA>) {
  const unidad = x.unidad && MM[x.unidad] ? x.unidad : 'cm';
  const u = MM[unidad];
  const dim = (v: unknown, def: number) => {
    const n = Number(v);
    const mm = Number.isFinite(n) && n > 0 ? n * u : def * 10;
    return +(Math.min(1000, Math.max(20, mm)) / u).toFixed(unidad === 'mm' ? 0 : 2);
  };
  const tipo = TIPOS_CAJA.includes(x.tipo as CajaIA['tipo']) ? (x.tipo as CajaIA['tipo']) : 'tapa';
  const material = MATERIALES_CAJA.includes(x.material as CajaIA['material']) ? (x.material as CajaIA['material']) : 'mdf';
  const div = (v: unknown) => (tipo === 'divisiones' ? Math.min(12, Math.max(0, Math.round(Number(v) || 0))) : 0);
  const grosor = Math.min(12, Math.max(1, Number(x.grosor) || 3));
  const alto = dim(x.alto, 8);
  return {
    params: {
      tipo, unidad, medida: x.medida === 'interior' ? 'interior' : 'exterior',
      ancho: dim(x.ancho, 15), fondo: dim(x.fondo, 10), alto,
      altoTapa: tipo === 'tapa' ? dim(x.altoTapa, alto / 3 / 10 * u) : +(alto / 3).toFixed(2),
      divAncho: div(x.divAncho), divFondo: div(x.divFondo),
      material, grosor, kerf: KERF[material], holgura: 0.1, dedo: 0,
    },
    nombre: String(x.nombre || 'Caja').slice(0, 80),
    nota: String(x.nota || '').slice(0, 400),
  };
}

/** Enlace a /app/cajas con el diseño (base64url, para que el asistente lo pueda escribir como enlace interno). */
export function enlaceCaja(params: Record<string, unknown>) {
  return '/app/cajas/' + Buffer.from(JSON.stringify(params)).toString('base64url');
}
