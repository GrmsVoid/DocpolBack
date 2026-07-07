import { LlmProvider, LlmRequest, LlmResult } from './llm.provider';

/**
 * Proveedor de respaldo cuando no hay OPENROUTER_API_KEY (degradación elegante,
 * plan/00 §4.3). Genera un borrador plausible en estilo policial y PRESERVA los
 * tokens del mensaje (para ejercitar la re-identificación). No consume red.
 */
export class FakeLlmProvider implements LlmProvider {
  readonly name = 'fake';

  async complete(req: LlmRequest): Promise<LlmResult> {
    const lastUser = [...req.messages].reverse().find((m) => m.role === 'user');
    const tokens = [...(lastUser?.content.match(/\[[A-Z]+_\d+\]/g) ?? [])];
    const refs = tokens.length ? ` En relación con ${tokens.join(', ')},` : '';

    const content =
      `[Borrador generado sin conexión a la IA — configura OPENROUTER_API_KEY para redacción real].${refs} ` +
      'se deja constancia de los hechos conforme al Manual de Documentación Policial, en tercera ' +
      'persona y estilo formal. [COMPLETAR: detalle los hechos específicos].';

    return {
      content,
      model: 'fake/offline',
      tokensIn: lastUser?.content.length ?? 0,
      tokensOut: content.length,
      costUsd: 0,
    };
  }
}
