import { Injectable } from '@nestjs/common';

/**
 * Servicio de dominio PURO para el formato de correlativos (plan/03 §3.2).
 * Ejemplo: `CITACION N° 02-2025-REGPOL.LL/DIVINCRI.T/DEPINCRI.PMYO`.
 * La asignación atómica del número vive en el repositorio (contador bloqueante).
 */
@Injectable()
export class CorrelativeService {
  /** Deriva la denominación en mayúsculas sin acentos desde el nombre del formato. */
  denominationFromName(name: string): string {
    const first = name.trim().split(/\s+/)[0] ?? name;
    return this.stripAccents(first).toUpperCase();
  }

  /** Formatea el correlativo completo. `number` se rellena a 2 dígitos mínimo. */
  format(denomination: string, num: number, year: number, sigla: string): string {
    const n = String(num).padStart(2, '0');
    return `${denomination} N° ${n}-${year}-${sigla}`;
  }

  private stripAccents(s: string): string {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
}
