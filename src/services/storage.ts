import { Medicine, DoseRecord, StockLog, Appointment } from '../types';
import { CryptoStorage } from '../security/cryptoStorage';
import { Sanitizer } from '../security/sanitizer';
import { supabase, isSupabaseConfigured } from './supabase';

const MEDICINES_KEY = 'medicines_list';
const DOSE_RECORDS_KEY = 'dose_records_list';
const STOCK_LOGS_KEY = 'stock_logs_list';
const APPOINTMENTS_KEY = 'appointments_list';

const INITIAL_MEDICINES: Medicine[] = [
  {
    id: 'med-1',
    name: 'Losartana Potássica',
    dosage: '50mg',
    type: 'pill',
    color: '#0284C7',
    instructions: 'Tomar pela manhã com um copo de água',
    currentStock: 28,
    doseQuantity: 1,
    unit: 'comprimidos',
    minStockAlert: 5,
    schedules: ['08:00'],
    firstDoseTime: '08:00',
    frequencyIntervalHours: 24,
    active: true,
    isContinuousTreatment: true,
    origin: 'sus',
    lastDispensedDate: '2026-11-10',
    dispenseCycleDays: 30,
    nextDispenseDate: '2026-12-10',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'med-2',
    name: 'Amoxicilina + Clavulanato',
    dosage: '875mg',
    type: 'capsule',
    color: '#EC4899',
    instructions: 'Tomar a cada 12 horas após as refeições',
    currentStock: 3,
    doseQuantity: 1,
    unit: 'comprimidos',
    minStockAlert: 6,
    schedules: ['08:00', '20:00'],
    firstDoseTime: '08:00',
    frequencyIntervalHours: 12,
    active: true,
    isContinuousTreatment: false,
    origin: 'private',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'med-3',
    name: 'Dipirona Gotas',
    dosage: '500mg/ml',
    type: 'drops',
    color: '#10B981',
    instructions: 'Em caso de dor ou febre (até 4x ao dia)',
    currentStock: 18,
    doseQuantity: 20,
    unit: 'gotas',
    minStockAlert: 40,
    schedules: ['14:00', '22:00'],
    firstDoseTime: '14:00',
    frequencyIntervalHours: 8,
    active: true,
    isContinuousTreatment: false,
    origin: 'popular',
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_APPOINTMENTS: Appointment[] = [
  {
    id: 'app-1',
    type: 'consultation',
    title: 'Cardiologia - Acompanhamento',
    doctorOrSpecialist: 'Dr. Roberto Mendes',
    location: 'UBS Vila Mariana - Sala 04',
    date: '2026-12-05',
    time: '09:30',
    prepNotes: 'Levar cartão SUS, exames anteriores e lista de medicamentos atuais',
    notify24h: true,
    notify2h: true,
    completed: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'app-2',
    type: 'exam',
    title: 'Exame de Sangue (Hemograma + Glicemia)',
    doctorOrSpecialist: 'Laboratório Central',
    location: 'Hospital São Paulo - Setor Coleta',
    date: '2026-12-08',
    time: '07:00',
    prepNotes: 'Jejum obrigatório de 8 a 12 horas. Ingerir apenas água.',
    notify24h: true,
    notify2h: true,
    completed: false,
    createdAt: new Date().toISOString(),
  },
];

export const StorageService = {
  // --- MEDICAMENTOS ---
  async getMedicines(): Promise<Medicine[]> {
    try {
      const list = await CryptoStorage.getSecureItem<Medicine[] | null>(MEDICINES_KEY, null);
      if (list && Array.isArray(list)) {
        return list;
      }
      await CryptoStorage.setSecureItem(MEDICINES_KEY, INITIAL_MEDICINES);
      return INITIAL_MEDICINES;
    } catch (e) {
      console.error('Erro ao ler medicamentos:', e);
      return [];
    }
  },

  async saveMedicines(medicines: Medicine[]): Promise<void> {
    try {
      await CryptoStorage.setSecureItem(MEDICINES_KEY, medicines);
    } catch (e) {
      console.error('Erro ao salvar medicamentos:', e);
    }
  },

  async addOrUpdateMedicine(medicine: Medicine): Promise<Medicine[]> {
    const sanitized: Medicine = {
      id: Sanitizer.cleanText(medicine.id, 60) || `med-${Date.now()}`,
      user_id: medicine.user_id,
      name: Sanitizer.cleanText(medicine.name, 80),
      dosage: Sanitizer.cleanDosage(medicine.dosage),
      type: medicine.type,
      color: Sanitizer.cleanText(medicine.color, 15) || '#0284C7',
      instructions: medicine.instructions ? Sanitizer.cleanInstructions(medicine.instructions) : undefined,
      currentStock: Sanitizer.cleanPositiveInt(medicine.currentStock, 0, 100000, 0),
      doseQuantity: Sanitizer.cleanPositiveInt(medicine.doseQuantity, 1, 1000, 1),
      unit: Sanitizer.cleanText(medicine.unit, 20) || 'unidades',
      minStockAlert: Sanitizer.cleanPositiveInt(medicine.minStockAlert, 0, 10000, 5),
      schedules: Array.isArray(medicine.schedules)
        ? medicine.schedules
            .filter(t => Sanitizer.isValidTime(t))
            .map(t => Sanitizer.formatTime(t))
            .sort()
        : ['08:00'],
      firstDoseTime: medicine.firstDoseTime ? Sanitizer.formatTime(medicine.firstDoseTime) : undefined,
      frequencyIntervalHours: medicine.frequencyIntervalHours,
      active: Boolean(medicine.active),
      isContinuousTreatment: Boolean(medicine.isContinuousTreatment),
      origin: medicine.origin || 'private',
      lastDispensedDate: medicine.lastDispensedDate,
      dispenseCycleDays: medicine.dispenseCycleDays || 30,
      nextDispenseDate: medicine.nextDispenseDate,
      prescriptionExpirationDate: medicine.prescriptionExpirationDate,
      createdAt: medicine.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const list = await this.getMedicines();
    const index = list.findIndex(m => m.id === sanitized.id);
    let updated: Medicine[];
    if (index >= 0) {
      updated = [...list];
      updated[index] = sanitized;
    } else {
      updated = [sanitized, ...list];
    }
    await this.saveMedicines(updated);

    // Sync com Supabase se conectado
    if (isSupabaseConfigured && sanitized.user_id) {
      supabase.from('medicines').upsert(sanitized, { onConflict: 'id' }).then();
    }

    return updated;
  },

  async deleteMedicine(id: string): Promise<Medicine[]> {
    const list = await this.getMedicines();
    const updated = list.filter(m => m.id !== id);
    await this.saveMedicines(updated);

    if (isSupabaseConfigured) {
      supabase.from('medicines').delete().eq('id', id).then();
    }

    return updated;
  },

  // --- DOSES & BAIXA AUTOMÁTICA DE ESTOQUE ---
  async getDoseRecords(): Promise<DoseRecord[]> {
    return await CryptoStorage.getSecureItem<DoseRecord[]>(DOSE_RECORDS_KEY, []);
  },

  async saveDoseRecords(records: DoseRecord[]): Promise<void> {
    await CryptoStorage.setSecureItem(DOSE_RECORDS_KEY, records);
  },

  async markDoseTaken(
    medicineId: string,
    scheduledDate: string,
    scheduledTime: string,
    realTakenTime?: string
  ): Promise<{ medicines: Medicine[]; doseRecords: DoseRecord[]; medicine: Medicine | undefined }> {
    const medicines = await this.getMedicines();
    const records = await this.getDoseRecords();
    const id = `${medicineId}_${scheduledDate}_${scheduledTime}`;

    const medIndex = medicines.findIndex(m => m.id === medicineId);
    let updatedMed = medIndex >= 0 ? { ...medicines[medIndex] } : undefined;

    if (updatedMed) {
      const doseQty = updatedMed.doseQuantity || 1;
      const newStock = Math.max(0, updatedMed.currentStock - doseQty);
      updatedMed.currentStock = newStock;
      medicines[medIndex] = updatedMed;
      await this.saveMedicines(medicines);

      await this.addStockLog({
        id: `log-${Date.now()}`,
        user_id: updatedMed.user_id,
        medicineId: updatedMed.id,
        medicineName: updatedMed.name,
        type: 'dose_taken',
        quantityChange: -doseQty,
        balanceAfter: newStock,
        timestamp: new Date().toISOString(),
        note: `Dose tomada referente ao horário ${scheduledTime}${realTakenTime ? ` (tomado às ${realTakenTime})` : ''}`,
      });
    }

    const existingRecordIndex = records.findIndex(r => r.id === id);
    const newRecord: DoseRecord = {
      id,
      medicineId,
      scheduledDate,
      scheduledTime,
      status: 'taken',
      takenAt: new Date().toISOString(),
      realTakenTime: realTakenTime || scheduledTime,
    };

    let updatedRecords: DoseRecord[];
    if (existingRecordIndex >= 0) {
      updatedRecords = [...records];
      updatedRecords[existingRecordIndex] = newRecord;
    } else {
      updatedRecords = [newRecord, ...records];
    }
    await this.saveDoseRecords(updatedRecords);

    return { medicines, doseRecords: updatedRecords, medicine: updatedMed };
  },

  async undoDoseTaken(
    medicineId: string,
    scheduledDate: string,
    scheduledTime: string
  ): Promise<{ medicines: Medicine[]; doseRecords: DoseRecord[] }> {
    const medicines = await this.getMedicines();
    const records = await this.getDoseRecords();
    const id = `${medicineId}_${scheduledDate}_${scheduledTime}`;

    const medIndex = medicines.findIndex(m => m.id === medicineId);
    if (medIndex >= 0) {
      const med = medicines[medIndex];
      const doseQty = med.doseQuantity || 1;
      const newStock = med.currentStock + doseQty;
      medicines[medIndex] = { ...med, currentStock: newStock };
      await this.saveMedicines(medicines);

      await this.addStockLog({
        id: `log-${Date.now()}`,
        user_id: med.user_id,
        medicineId: med.id,
        medicineName: med.name,
        type: 'dose_undone',
        quantityChange: doseQty,
        balanceAfter: newStock,
        timestamp: new Date().toISOString(),
        note: `Dose desfeita referente ao horário ${scheduledTime}`,
      });
    }

    const updatedRecords = records.filter(r => r.id !== id);
    await this.saveDoseRecords(updatedRecords);

    return { medicines, doseRecords: updatedRecords };
  },

  async markDoseSkipped(
    medicineId: string,
    scheduledDate: string,
    scheduledTime: string
  ): Promise<DoseRecord[]> {
    const records = await this.getDoseRecords();
    const id = `${medicineId}_${scheduledDate}_${scheduledTime}`;

    const newRecord: DoseRecord = {
      id,
      medicineId,
      scheduledDate,
      scheduledTime,
      status: 'skipped',
    };

    const existingIndex = records.findIndex(r => r.id === id);
    let updatedRecords: DoseRecord[];
    if (existingIndex >= 0) {
      updatedRecords = [...records];
      updatedRecords[existingIndex] = newRecord;
    } else {
      updatedRecords = [newRecord, ...records];
    }
    await this.saveDoseRecords(updatedRecords);
    return updatedRecords;
  },

  // Atualiza horários de um medicamento (útil no recálculo dinâmico)
  async updateMedicineSchedules(medicineId: string, newSchedules: string[]): Promise<Medicine[]> {
    const medicines = await this.getMedicines();
    const index = medicines.findIndex(m => m.id === medicineId);
    if (index >= 0) {
      medicines[index] = {
        ...medicines[index],
        schedules: newSchedules.sort(),
        updatedAt: new Date().toISOString(),
      };
      await this.saveMedicines(medicines);
    }
    return medicines;
  },

  // --- REPOSIÇÃO DE ESTOQUE ---
  async restockMedicine(
    medicineId: string,
    amountToAdd: number,
    note?: string,
    isSusDispense?: boolean
  ): Promise<Medicine[]> {
    const sanitizedAmount = Sanitizer.cleanPositiveInt(amountToAdd, 1, 10000, 1);
    const sanitizedNote = note ? Sanitizer.cleanInstructions(note) : undefined;

    const medicines = await this.getMedicines();
    const index = medicines.findIndex(m => m.id === medicineId);
    if (index >= 0) {
      const med = medicines[index];
      const newStock = med.currentStock + sanitizedAmount;
      const today = new Date().toISOString().split('T')[0];

      // Se for retirada de farmácia/SUS, atualiza data de última e próxima retirada
      let nextDispense = med.nextDispenseDate;
      if (isSusDispense) {
        const cycle = med.dispenseCycleDays || 30;
        const nextD = new Date();
        nextD.setDate(nextD.getDate() + cycle);
        nextDispense = nextD.toISOString().split('T')[0];
      }

      medicines[index] = {
        ...med,
        currentStock: newStock,
        lastDispensedDate: isSusDispense ? today : med.lastDispensedDate,
        nextDispenseDate: nextDispense,
      };
      await this.saveMedicines(medicines);

      await this.addStockLog({
        id: `log-${Date.now()}`,
        user_id: med.user_id,
        medicineId: med.id,
        medicineName: med.name,
        type: isSusDispense ? 'sus_dispense' : 'restock',
        quantityChange: sanitizedAmount,
        balanceAfter: newStock,
        timestamp: new Date().toISOString(),
        note: sanitizedNote || (isSusDispense ? `Retirada na Farmácia/SUS (+${sanitizedAmount} ${med.unit})` : `Reposição de estoque (+${sanitizedAmount} ${med.unit})`),
      });
    }
    return medicines;
  },

  // --- AUDITORIA DE ESTOQUE ---
  async getStockLogs(): Promise<StockLog[]> {
    return await CryptoStorage.getSecureItem<StockLog[]>(STOCK_LOGS_KEY, []);
  },

  async addStockLog(log: StockLog): Promise<void> {
    const logs = await this.getStockLogs();
    const updated = [log, ...logs.slice(0, 100)];
    await CryptoStorage.setSecureItem(STOCK_LOGS_KEY, updated);
  },

  // --- AGENDA DE CONSULTAS E EXAMES ---
  async getAppointments(): Promise<Appointment[]> {
    try {
      const list = await CryptoStorage.getSecureItem<Appointment[] | null>(APPOINTMENTS_KEY, null);
      if (list && Array.isArray(list)) {
        return list;
      }
      await CryptoStorage.setSecureItem(APPOINTMENTS_KEY, INITIAL_APPOINTMENTS);
      return INITIAL_APPOINTMENTS;
    } catch {
      return [];
    }
  },

  async saveAppointments(appointments: Appointment[]): Promise<void> {
    await CryptoStorage.setSecureItem(APPOINTMENTS_KEY, appointments);
  },

  async addOrUpdateAppointment(app: Appointment): Promise<Appointment[]> {
    const sanitized: Appointment = {
      id: Sanitizer.cleanText(app.id, 60) || `app-${Date.now()}`,
      user_id: app.user_id,
      type: app.type,
      title: Sanitizer.cleanText(app.title, 80),
      doctorOrSpecialist: app.doctorOrSpecialist ? Sanitizer.cleanText(app.doctorOrSpecialist, 80) : undefined,
      location: Sanitizer.cleanText(app.location, 120),
      date: app.date,
      time: Sanitizer.isValidTime(app.time) ? Sanitizer.formatTime(app.time) : '08:00',
      prepNotes: app.prepNotes ? Sanitizer.cleanInstructions(app.prepNotes) : undefined,
      notify24h: Boolean(app.notify24h),
      notify2h: Boolean(app.notify2h),
      completed: Boolean(app.completed),
      createdAt: app.createdAt || new Date().toISOString(),
    };

    const list = await this.getAppointments();
    const index = list.findIndex(a => a.id === sanitized.id);
    let updated: Appointment[];
    if (index >= 0) {
      updated = [...list];
      updated[index] = sanitized;
    } else {
      updated = [sanitized, ...list];
    }
    await this.saveAppointments(updated);
    return updated;
  },

  async deleteAppointment(id: string): Promise<Appointment[]> {
    const list = await this.getAppointments();
    const updated = list.filter(a => a.id !== id);
    await this.saveAppointments(updated);
    return updated;
  },

  async toggleAppointmentCompleted(id: string): Promise<Appointment[]> {
    const list = await this.getAppointments();
    const index = list.findIndex(a => a.id === id);
    if (index >= 0) {
      list[index] = {
        ...list[index],
        completed: !list[index].completed,
      };
      await this.saveAppointments(list);
    }
    return list;
  },

  // --- BACKUP SEGURO ---
  async exportBackup(): Promise<string> {
    const [medicines, doseRecords, stockLogs, appointments] = await Promise.all([
      this.getMedicines(),
      this.getDoseRecords(),
      this.getStockLogs(),
      this.getAppointments(),
    ]);

    const backupObject = {
      app: 'MEDgama',
      schemaVersion: '2.0',
      exportedAt: new Date().toISOString(),
      medicines,
      doseRecords,
      stockLogs,
      appointments,
    };

    const rawJson = JSON.stringify(backupObject);
    const signature = await CryptoStorage.hash(rawJson);

    return JSON.stringify({
      payload: rawJson,
      signature,
    });
  },

  async importBackup(backupString: string): Promise<{ success: boolean; message: string }> {
    try {
      const parsed = JSON.parse(backupString);
      if (!parsed.payload || !parsed.signature) {
        return { success: false, message: 'Arquivo de backup inválido ou formato incompatível.' };
      }

      const computed = await CryptoStorage.hash(parsed.payload);
      if (computed !== parsed.signature) {
        return { success: false, message: 'Alerta de integridade: o backup foi adulterado.' };
      }

      const data = JSON.parse(parsed.payload);
      if (!Array.isArray(data.medicines)) {
        return { success: false, message: 'Estrutura de dados inválida para o MEDgama.' };
      }

      await this.saveMedicines(data.medicines);
      if (Array.isArray(data.doseRecords)) await this.saveDoseRecords(data.doseRecords);
      if (Array.isArray(data.stockLogs)) await CryptoStorage.setSecureItem(STOCK_LOGS_KEY, data.stockLogs);
      if (Array.isArray(data.appointments)) await this.saveAppointments(data.appointments);

      return { success: true, message: 'Dados restaurados com sucesso!' };
    } catch {
      return { success: false, message: 'Erro ao processar backup.' };
    }
  },
};
