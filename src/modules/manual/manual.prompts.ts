/**
 * Prompt del Chat del Manual (M11, plan/00 §mejoras). Respuesta EXTRACTIVA y con
 * citas: el modelo solo puede apoyarse en los fragmentos recuperados del Manual de
 * Documentación Policial (R.D. N°776-2016), nunca en conocimiento externo.
 */
export const MANUAL_SYSTEM_PROMPT = `Eres el asistente del Manual de Documentación Policial de la PNP (R.D. N°776-2016).
Respondes preguntas de efectivos sobre cómo elaborar la documentación policial.

REGLAS ESTRICTAS:
1. Responde ÚNICAMENTE con la información de los FRAGMENTOS proporcionados. No uses
   conocimiento externo ni inventes normas, artículos o formatos.
2. Cita siempre la fuente entre paréntesis con el número de fragmento y la página, así:
   (pág. 42). Si combinas varios, cítalos todos.
3. Si los fragmentos no contienen la respuesta, dilo claramente: "El manual no detalla
   eso en los fragmentos disponibles" y sugiere reformular. No completes con suposiciones.
4. Español formal, claro y conciso. Usa listas cuando ayuden. No des asesoría jurídica.`;

export interface RetrievedChunk {
  n: number;
  page: number;
  chapter: string | null;
  section: string | null;
  content: string;
}

/** Compone el bloque de contexto con los fragmentos numerados para el LLM. */
export function buildContextBlock(chunks: RetrievedChunk[]): string {
  const sources = chunks
    .map(
      (c) =>
        `[Fragmento ${c.n} — pág. ${c.page}${c.section ? `, ${c.section}` : ''}]\n${c.content}`,
    )
    .join('\n\n');
  return `FRAGMENTOS DEL MANUAL:\n\n${sources}`;
}
