/**
 * Módulo de Sanitização e Validação de Segurança - MedGama
 * Protege contra injeção de scripts (XSS), caracteres maliciosos,
 * estouro de buffer e corrupção de dados.
 */

export const Sanitizer = {
  // Limpa strings de texto (remove tags HTML, caracteres de controle e limita tamanho)
  cleanText(input: unknown, maxLength = 100): string {
    if (typeof input !== 'string') return '';
    return input
      .replace(/<[^>]*>?/gm, '') // Remove tags HTML/scripts
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, '') // Remove caracteres de controle ASCII perigosos
      .replace(/[<>'";&]/g, '') // Remove caracteres comuns de injeção
      .trim()
      .slice(0, maxLength);
  },

  // Valida e sanitiza dosagem (ex: 50mg, 10ml, 1 cp)
  cleanDosage(input: unknown): string {
    return this.cleanText(input, 30);
  },

  // Valida e sanitiza instruções de uso
  cleanInstructions(input: unknown): string {
    return this.cleanText(input, 250);
  },

  // Valida e limita números inteiros positivos (estoque, doses)
  cleanPositiveInt(input: unknown, min = 0, max = 100000, fallback = 0): number {
    const num = typeof input === 'number' ? input : parseInt(String(input), 10);
    if (isNaN(num)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(num)));
  },

  // Valida estritamente formato de horário HH:mm (00:00 a 23:59)
  isValidTime(timeStr: unknown): boolean {
    if (typeof timeStr !== 'string') return false;
    const regex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return regex.test(timeStr.trim());
  },

  // Normaliza horário para formato de 5 dígitos (08:00)
  formatTime(timeStr: string): string {
    const trimmed = timeStr.trim();
    return trimmed.length === 4 ? `0${trimmed}` : trimmed;
  },

  // Valida formato de data YYYY-MM-DD
  isValidDate(dateStr: unknown): boolean {
    if (typeof dateStr !== 'string') return false;
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    return regex.test(dateStr);
  },
};
