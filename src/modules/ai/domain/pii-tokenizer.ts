// Núcleo PURO del tokenizer de seudonimización (plan/06-agente-ia.md §3).
// Regla innegociable #1: ninguna PII real sale del backend hacia el LLM.
// Determinista: mismo valor → mismo token. La re-identificación es un reemplazo
// inverso estricto; los tokens desconocidos se dejan visibles (NUNCA se inventa PII).

export type PiiType = 'persona' | 'dni' | 'telefono' | 'direccion' | 'placa' | 'email' | 'otro';

export interface TokenEntry {
  value: string;
  token: string; // sin corchetes, ej. 'DENUNCIANTE_1'
  type: PiiType;
}

/** Prefijo de token por tipo (para valores detectados por regex). */
export const TYPE_PREFIX: Record<PiiType, string> = {
  persona: 'PERSONA',
  dni: 'DNI',
  telefono: 'TEL',
  direccion: 'DIR',
  placa: 'PLACA',
  email: 'EMAIL',
  otro: 'DATO',
};

/** Regex deterministas (Perú). El orden evita solapamientos (email y teléfono antes que DNI). */
const REGEXES: { type: PiiType; re: RegExp }[] = [
  { type: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { type: 'telefono', re: /\b9\d{2}[ .-]?\d{3}[ .-]?\d{3}\b/g },
  { type: 'dni', re: /\b\d{8}\b/g },
  { type: 'placa', re: /\b[A-Z]{3}-?\d{3}\b/g },
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Seudonimiza un texto.
 * @param dictionary tokens estables ya resueltos (partes, fiscal, instructor).
 * @param allocate función que asigna un token estable a un valor detectado por regex.
 * @returns el texto tokenizado y las entradas efectivamente usadas.
 */
export function tokenize(
  text: string,
  dictionary: TokenEntry[],
  allocate: (value: string, type: PiiType) => string,
): { text: string; entries: TokenEntry[] } {
  let out = text;
  const used: TokenEntry[] = [];

  // Diccionario primero, valores más largos primero (evita reemplazos parciales).
  const sorted = [...dictionary].filter((e) => e.value).sort((a, b) => b.value.length - a.value.length);
  for (const e of sorted) {
    const re = new RegExp(escapeRegex(e.value), 'g');
    if (re.test(out)) {
      out = out.replace(re, `[${e.token}]`);
      used.push(e);
    }
  }

  // Regex residual sobre lo que queda (no toca lo ya tokenizado).
  for (const { type, re } of REGEXES) {
    out = out.replace(re, (match) => {
      const token = allocate(match, type);
      used.push({ value: match, token, type });
      return `[${token}]`;
    });
  }

  return { text: out, entries: used };
}

/**
 * Re-identifica: reemplaza [TOKEN] por su valor real. Los tokens que no estén en el
 * mapa se dejan tal cual (defensa: el LLM no puede hacernos inventar PII).
 */
export function reidentify(text: string, map: Record<string, string>): string {
  return text.replace(/\[([A-Z]+_\d+)\]/g, (full, token: string) => map[token] ?? full);
}
