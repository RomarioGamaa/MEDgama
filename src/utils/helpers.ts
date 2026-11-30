import { Medicine, MedicineType } from '../types';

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

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateDaysRemaining(medicine: Medicine): { days: number | null; label: string; isLow: boolean } {
  if (medicine.currentStock <= 0) {
    return { days: 0, label: 'Esgotado', isLow: true };
  }

  const dosesPerDay = (medicine.schedules?.length || 1) * (medicine.doseQuantity || 1);
  if (dosesPerDay <= 0) {
    return { days: null, label: `${medicine.currentStock} em estoque`, isLow: false };
  }

  const days = Math.floor(medicine.currentStock / dosesPerDay);
  const isLow = medicine.currentStock <= medicine.minStockAlert;

  if (days === 0) {
    return { days: 0, label: 'Acaba hoje!', isLow: true };
  } else if (days === 1) {
    return { days: 1, label: 'Dura 1 dia', isLow: true };
  } else {
    return { days, label: `Dura aprox. ${days} dias`, isLow };
  }
}
