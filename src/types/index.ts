export type MedicineType = 'pill' | 'capsule' | 'drops' | 'liquid' | 'injection' | 'inhaler' | 'other';

export type MedicineOrigin = 'sus' | 'popular' | 'private' | 'other';

export type MedicineFrequency = 'daily' | 'interval' | 'weekly' | 'monthly' | 'quarterly';

export interface Medicine {
  id: string;
  user_id?: string;
  name: string;
  dosage: string;
  type: MedicineType;
  color: string;
  instructions?: string;
  currentStock: number;
  doseQuantity: number;
  unit: string;
  minStockAlert: number;
  schedules: string[];
  // Frequência e data de início do ciclo (compatível com registros antigos)
  frequency?: MedicineFrequency;
  startDate?: string; // "YYYY-MM-DD"
  // Cálculo inteligente baseado na primeira dose
  firstDoseTime?: string; // ex: "09:30"
  frequencyIntervalHours?: number; // ex: 8, 12, 24, 6
  active: boolean;
  // Controle de Farmácia / SUS / Tratamento Contínuo
  isContinuousTreatment?: boolean;
  origin?: MedicineOrigin; // SUS, Farmácia Popular, Compra Particular
  lastDispensedDate?: string; // "YYYY-MM-DD"
  dispenseCycleDays?: number; // 30, 60, 90 dias
  nextDispenseDate?: string; // "YYYY-MM-DD"
  prescriptionExpirationDate?: string; // "YYYY-MM-DD"
  createdAt: string;
  updatedAt?: string;
}

export type DoseStatus = 'pending' | 'taken' | 'skipped';

export interface DoseRecord {
  id: string;
  user_id?: string;
  medicineId: string;
  scheduledTime: string;
  scheduledDate: string;
  status: DoseStatus;
  takenAt?: string;
  // Indicador se foi tomada em horário diferente do agendado
  realTakenTime?: string;
}

export interface StockLog {
  id: string;
  user_id?: string;
  medicineId: string;
  medicineName: string;
  type: 'dose_taken' | 'dose_undone' | 'restock' | 'manual_adjust' | 'sus_dispense';
  quantityChange: number;
  balanceAfter: number;
  timestamp: string;
  note?: string;
}

export type AppointmentType = 'consultation' | 'exam';

export interface Appointment {
  id: string;
  user_id?: string;
  type: AppointmentType;
  title: string; // Ex: "Cardiologia", "Hemograma", "Retorno Clínico"
  doctorOrSpecialist?: string; // Ex: "Dra. Juliana"
  location: string; // Ex: "UBS Vila Mariana", "Hospital São Paulo"
  date: string; // "YYYY-MM-DD"
  time: string; // "HH:mm"
  prepNotes?: string; // Ex: "Jejum 8 horas, levar exames anteriores e cartão SUS"
  notify24h: boolean;
  notify2h: boolean;
  completed: boolean;
  createdAt: string;
}

export interface SecurityConfig {
  pinEnabled: boolean;
  pinHash?: string;
  dataEncryptionEnabled: boolean;
  lastBackupDate?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
  isGuest?: boolean;
}
