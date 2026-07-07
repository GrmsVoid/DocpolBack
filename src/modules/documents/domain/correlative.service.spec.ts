import { CorrelativeService } from './correlative.service';

describe('CorrelativeService', () => {
  const svc = new CorrelativeService();

  describe('denominationFromName', () => {
    it('toma la primera palabra en mayúsculas sin acentos', () => {
      expect(svc.denominationFromName('Citación Policial')).toBe('CITACION');
      expect(svc.denominationFromName('Notificación Policial')).toBe('NOTIFICACION');
      expect(svc.denominationFromName('Oficio')).toBe('OFICIO');
      expect(svc.denominationFromName('Memorándum')).toBe('MEMORANDUM');
    });
  });

  describe('format', () => {
    it('reproduce el formato del manual con relleno a 2 dígitos', () => {
      expect(svc.format('CITACION', 2, 2025, 'REGPOL.LL/DIVINCRI.T/DEPINCRI.PMYO')).toBe(
        'CITACION N° 02-2025-REGPOL.LL/DIVINCRI.T/DEPINCRI.PMYO',
      );
    });

    it('no trunca números de 3 dígitos', () => {
      expect(svc.format('OFICIO', 123, 2025, 'PNP')).toBe('OFICIO N° 123-2025-PNP');
    });

    it('rellena el 1 a 01', () => {
      expect(svc.format('PARTE', 1, 2024, 'X')).toBe('PARTE N° 01-2024-X');
    });
  });
});
