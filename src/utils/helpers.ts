import { Medicine, MedicineFrequency, MedicineType } from '../types';

export const MEDICINE_COLORS = [
  { label: 'Azul MedGama', hex: '#0284C7' },
  { label: 'Esmeralda', hex: '#059669' },
  { label: 'Roxo', hex: '#7C3AED' },
  { label: 'Rosa', hex: '#DB2777' },
  { label: 'Laranja', hex: '#EA580C' },
  { label: 'Turquesa', hex: '#0891B2' },
  { label: 'Vermelho', hex: '#DC2626' },
  { label: 'Âmbar', hex: '#D97706' },
];

export const MEDICINE_TYPES: { type: MedicineType; label: string; icon: string; defaultUnit: string }[] = [
  { type: 'pill', label: 'Comprimido', icon: 'tablet-cellphone', defaultUnit: 'comprimidos' },
  { type: 'capsule', label: 'Cápsula', icon: 'pill', defaultUnit: 'cápsulas' },
  { type: 'drops', label: 'Gotas', icon: 'water', defaultUnit: 'gotas' },
  { type: 'liquid', label: 'Líquido / Xarope', icon: 'bottle-tonic', defaultUnit: 'ml' },
  { type: 'injection', label: 'Injeção', icon: 'needle', defaultUnit: 'doses' },
  { type: 'inhaler', label: 'Inalador', icon: 'air-filter', defaultUnit: 'inalações' },
  { type: 'other', label: 'Outro', icon: 'medical-bag', defaultUnit: 'unidades' },
];

export function formatDateToYMD(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateString(): string {
  return formatDateToYMD(new Date());
}

export function parseYMDToLocalDate(dateStr?: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function resolveMedicineFrequency(medicine: Medicine): MedicineFrequency {
  if (medicine.frequency) return medicine.frequency;
  if (medicine.frequencyIntervalHours && medicine.frequencyIntervalHours < 24) {
    return 'interval';
  }
  return 'daily';
}

export function getMedicineStartDate(medicine: Medicine): string {
  if (medicine.startDate && parseYMDToLocalDate(medicine.startDate)) {
    return medicine.startDate;
  }
  const createdYMD = medicine.createdAt ? medicine.createdAt.split('T')[0] : '';
  if (createdYMD && parseYMDToLocalDate(createdYMD)) {
    return createdYMD;
  }
  return getTodayDateString();
}

export function getFrequencyLabel(medicine: Medicine): string {
  const freq = resolveMedicineFrequency(medicine);
  switch (freq) {
    case 'weekly':
      return '1x por semana';
    case 'monthly':
      return '1x por mês';
    case 'quarterly':
      return 'A cada 3 meses';
    case 'interval':
      return medicine.frequencyIntervalHours
        ? `A cada ${medicine.frequencyIntervalHours}h`
        : 'Intervalado';
    case 'daily':
    default:
      return medicine.schedules && medicine.schedules.length > 1
        ? `${medicine.schedules.length}x ao dia`
        : 'Diário (1x ao dia)';
  }
}

/**
 * Verifica se o medicamento possui dose programada para uma data específica ("YYYY-MM-DD"),
 * respeitando a frequência (diário, intervalado, semanal, mensal, trimestral) e a data de início.
 */
export function isMedicineScheduledForDate(medicine: Medicine, targetDateStr: string): boolean {
  if (!medicine.active) return false;

  const freq = resolveMedicineFrequency(medicine);

  // Compatibilidade total com medicamentos diários/intervalados sem data de início explícita
  if (freq === 'daily' || freq === 'interval') {
    if (medicine.startDate && parseYMDToLocalDate(medicine.startDate)) {
      return targetDateStr >= medicine.startDate;
    }
    return true;
  }

  const target = parseYMDToLocalDate(targetDateStr);
  const start = parseYMDToLocalDate(getMedicineStartDate(medicine));
  if (!target || !start) return true;

  if (target.getTime() < start.getTime()) {
    return false;
  }

  if (freq === 'weekly') {
    const diffDays = Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays % 7 === 0;
  }

  const monthsDiff =
    (target.getFullYear() - start.getFullYear()) * 12 + (target.getMonth() - start.getMonth());

  if (monthsDiff < 0) return false;

  if (freq === 'monthly') {
    const expectedDay = Math.min(start.getDate(), getDaysInMonth(target.getFullYear(), target.getMonth()));
    return target.getDate() === expectedDay;
  }

  if (freq === 'quarterly') {
    if (monthsDiff % 3 !== 0) return false;
    const expectedDay = Math.min(start.getDate(), getDaysInMonth(target.getFullYear(), target.getMonth()));
    return target.getDate() === expectedDay;
  }

  return true;
}

/**
 * Retorna as próximas `count` datas ("YYYY-MM-DD") em que um medicamento será tomado a partir de `fromDateStr`.
 */
export function getNextMedicineOccurrences(
  medicine: Medicine,
  count: number = 4,
  fromDateStr: string = getTodayDateString()
): string[] {
  if (!medicine.active) return [];

  const freq = resolveMedicineFrequency(medicine);
  const fromDate = parseYMDToLocalDate(fromDateStr) || new Date();
  fromDate.setHours(0, 0, 0, 0);

  const startDate = parseYMDToLocalDate(getMedicineStartDate(medicine)) || fromDate;
  const results: string[] = [];

  if (freq === 'daily' || freq === 'interval') {
    const base = fromDate.getTime() >= startDate.getTime() ? fromDate : startDate;
    for (let i = 0; i < count; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      results.push(formatDateToYMD(d));
    }
    return results;
  }

  if (freq === 'weekly') {
    const diffDays = Math.round((fromDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const firstCycleIndex = diffDays <= 0 ? 0 : Math.ceil(diffDays / 7);
    for (let i = 0; i < count; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + (firstCycleIndex + i) * 7);
      results.push(formatDateToYMD(d));
    }
    return results;
  }

  const stepMonths = freq === 'quarterly' ? 3 : 1;
  const baseMonthsDiff =
    (fromDate.getFullYear() - startDate.getFullYear()) * 12 +
    (fromDate.getMonth() - startDate.getMonth());

  let k = baseMonthsDiff <= 0 ? 0 : Math.floor(baseMonthsDiff / stepMonths);

  while (results.length < count && k < 500) {
    const totalMonths = startDate.getFullYear() * 12 + startDate.getMonth() + k * stepMonths;
    const year = Math.floor(totalMonths / 12);
    const monthIndex = totalMonths % 12;
    const day = Math.min(startDate.getDate(), getDaysInMonth(year, monthIndex));
    const candidate = new Date(year, monthIndex, day);
    candidate.setHours(0, 0, 0, 0);

    if (candidate.getTime() >= fromDate.getTime() && candidate.getTime() >= startDate.getTime()) {
      results.push(formatDateToYMD(candidate));
    }
    k++;
  }

  return results;
}

export function calculateDaysRemaining(medicine: Medicine): { days: number | null; label: string; isLow: boolean } {
  if (medicine.currentStock <= 0) {
    return { days: 0, label: 'Esgotado', isLow: true };
  }

  const freq = resolveMedicineFrequency(medicine);
  const dosesPerCycle = (medicine.schedules?.length || 1) * (medicine.doseQuantity || 1);
  if (dosesPerCycle <= 0) {
    return { days: null, label: `${medicine.currentStock} em estoque`, isLow: false };
  }

  let cycleDays = 1;
  if (freq === 'weekly') cycleDays = 7;
  else if (freq === 'monthly') cycleDays = 30;
  else if (freq === 'quarterly') cycleDays = 90;

  const cyclesRemaining = medicine.currentStock / dosesPerCycle;
  const days = Math.floor(cyclesRemaining * cycleDays);
  const isLow = medicine.currentStock <= medicine.minStockAlert;

  if (days === 0) {
    return { days: 0, label: 'Acaba hoje!', isLow: true };
  } else if (days === 1) {
    return { days: 1, label: 'Dura 1 dia', isLow: true };
  }

  if (freq === 'weekly') {
    const weeks = Math.floor(cyclesRemaining);
    return { days, label: `Dura aprox. ${days} dias (${weeks} ${weeks === 1 ? 'semana' : 'semanas'})`, isLow };
  }

  if (freq === 'monthly') {
    const months = Math.floor(cyclesRemaining);
    return { days, label: `Dura aprox. ${days} dias (${months} ${months === 1 ? 'mês' : 'meses'})`, isLow };
  }

  if (freq === 'quarterly') {
    const quarters = Math.floor(cyclesRemaining);
    const totalMonths = quarters * 3;
    return { days, label: `Dura aprox. ${days} dias (${totalMonths} meses)`, isLow };
  }

  return { days, label: `Dura aprox. ${days} dias`, isLow };
}
