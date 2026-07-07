import { Injectable } from '@nestjs/common';
import { PartyRole } from '@prisma/client';
import { CryptoService } from '../../common/crypto/crypto.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PiiType, TokenEntry, TYPE_PREFIX, reidentify, tokenize } from './domain/pii-tokenizer';

const ROLE_PREFIX: Record<PartyRole, string> = {
  denunciante: 'DENUNCIANTE',
  denunciado: 'DENUNCIADO',
  testigo: 'TESTIGO',
  agraviado: 'AGRAVIADO',
  imputado: 'IMPUTADO',
  interviniente: 'INTERVINIENTE',
  otro: 'PERSONA',
};

interface Source {
  value: string;
  type: PiiType;
  fixedToken?: string; // para persona/fiscal/instructor (no usan contador)
}

export interface PseudonymizeResult {
  text: string;
  /** token → valor real (para re-identificar). Nunca sale del backend. */
  map: Record<string, string>;
}

/**
 * Seudonimización con estado por caso (plan/06 §3). Construye el diccionario desde
 * las partes registradas + fiscal + perfil del instructor, aplica regex residual y
 * persiste los tokens en `pii_token_maps` (valor cifrado + HMAC para estabilidad).
 * El mapa token↔PII jamás sale del backend.
 */
@Injectable()
export class TokenizerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  reidentify(text: string, map: Record<string, string>): string {
    return reidentify(text, map);
  }

  async pseudonymize(caseId: string, userId: string, text: string): Promise<PseudonymizeResult> {
    // 1) Mapa existente del caso (estabilidad + reverso).
    const existingRows = await this.prisma.piiTokenMap.findMany({ where: { caseId } });
    const hashToToken = new Map<string, string>();
    const tokenToValue = new Map<string, string>();
    const counters: Record<string, number> = {};
    for (const row of existingRows) {
      hashToToken.set(row.valueHash, row.token);
      tokenToValue.set(row.token, this.crypto.decrypt(row.valueEnc));
      this.bumpCounter(counters, row.token);
    }

    const newEntries: { token: string; type: PiiType; value: string; hash: string }[] = [];
    const resolve = (value: string, type: PiiType, fixedToken?: string): string => {
      const clean = value.trim();
      if (!clean) return '';
      const hash = this.crypto.hash(clean);
      const existing = hashToToken.get(hash);
      if (existing) return existing;
      const token = fixedToken ?? `${TYPE_PREFIX[type]}_${(counters[TYPE_PREFIX[type]] = (counters[TYPE_PREFIX[type]] ?? 0) + 1)}`;
      hashToToken.set(hash, token);
      tokenToValue.set(token, clean);
      newEntries.push({ token, type, value: clean, hash });
      return token;
    };

    // 2) Fuentes conocidas (diccionario).
    const sources = await this.collectSources(caseId, userId);
    const dictionary: TokenEntry[] = [];
    for (const s of sources) {
      const token = resolve(s.value, s.type, s.fixedToken);
      if (token) dictionary.push({ value: s.value.trim(), token, type: s.type });
    }

    // 3) Tokeniza (diccionario + regex residual, que asigna tokens estables).
    const { text: tokenized } = tokenize(text, dictionary, (value, type) => resolve(value, type));

    // 4) Persiste los tokens nuevos (fuente = party/regex).
    if (newEntries.length > 0) {
      await this.prisma.piiTokenMap.createMany({
        data: newEntries.map((e) => ({
          caseId,
          token: e.token,
          piiType: e.type,
          valueEnc: this.crypto.encrypt(e.value),
          valueHash: e.hash,
          source: 'ner', // party|regex|manual|ner — aquí party/regex mezclados; simplificado
        })),
        skipDuplicates: true,
      });
    }

    return { text: tokenized, map: Object.fromEntries(tokenToValue) };
  }

  /** Reúne los valores de PII conocidos del caso (partes, fiscal) y del perfil. */
  private async collectSources(caseId: string, userId: string): Promise<Source[]> {
    const sources: Source[] = [];

    const parties = await this.prisma.caseParty.findMany({
      where: { caseId },
      orderBy: [{ partyRole: 'asc' }, { ordinal: 'asc' }],
    });
    for (const p of parties) {
      const prefix = ROLE_PREFIX[p.partyRole];
      sources.push({
        value: this.crypto.decrypt(p.fullNameEnc),
        type: 'persona',
        fixedToken: `${prefix}_${p.ordinal}`,
      });
      if (p.dniEnc) sources.push({ value: this.crypto.decrypt(p.dniEnc), type: 'dni' });
      if (p.phoneEnc) sources.push({ value: this.crypto.decrypt(p.phoneEnc), type: 'telefono' });
      if (p.addressEnc) sources.push({ value: this.crypto.decrypt(p.addressEnc), type: 'direccion' });
    }

    const kase = await this.prisma.case.findUnique({ where: { id: caseId } });
    if (kase?.fiscalNameEnc) {
      sources.push({ value: this.crypto.decrypt(kase.fiscalNameEnc), type: 'persona', fixedToken: 'FISCAL_1' });
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      sources.push({
        value: `${user.firstName} ${user.lastName}`,
        type: 'persona',
        fixedToken: 'INSTRUCTOR_1',
      });
      if (user.dniEnc) sources.push({ value: this.crypto.decrypt(user.dniEnc), type: 'dni' });
      if (user.phoneEnc) sources.push({ value: this.crypto.decrypt(user.phoneEnc), type: 'telefono' });
    }

    // Valores más largos primero para que el diccionario reemplace lo más específico.
    return sources.filter((s) => s.value?.trim()).sort((a, b) => b.value.length - a.value.length);
  }

  private bumpCounter(counters: Record<string, number>, token: string): void {
    const m = /^([A-Z]+)_(\d+)$/.exec(token);
    if (m) counters[m[1]] = Math.max(counters[m[1]] ?? 0, Number(m[2]));
  }
}
