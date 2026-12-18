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

// Utilitários de conversão Banco Supabase <-> Tipos MEDgama
function toMedicineDbRow(m: Medicine, userId: string, includeExtendedSchedule: boolean = true) {
  const base: Record<string, any> = {
    id: m.id,
    user_id: userId,
    name: m.name,
    dosage: m.dosage,
    type: m.type,
    color: m.color,
    instructions: m.instructions || '',
    current_stock: m.currentStock,
    dose_quantity: m.doseQuantity,
    unit: m.unit,
    min_stock_alert: m.minStockAlert,
    schedules: m.schedules,
    first_dose_time: m.firstDoseTime || null,
    frequency_interval_hours: m.frequencyIntervalHours || null,
    active: m.active !== false,
    is_continuous_treatment: Boolean(m.isContinuousTreatment),
    origin: m.origin || 'private',
    last_dispensed_date: m.lastDispensedDate || null,
    dispense_cycle_days: m.dispenseCycleDays || 30,
    next_dispense_date: m.nextDispenseDate || null,
    prescription_expiration_date: m.prescriptionExpirationDate || null,
    created_at: m.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (includeExtendedSchedule) {
    base.frequency = m.frequency || (m.frequencyIntervalHours && m.frequencyIntervalHours < 24 ? 'interval' : 'daily');
    base.start_date = m.startDate || null;
  }

  return base;
}

async function upsertMedicinesToSupabase(medicines: Medicine[], userId: string): Promise<{ error?: string }> {
  const rows = medicines.map(m => toMedicineDbRow({ ...m, user_id: userId }, userId, true));
  const { error } = await supabase.from('medicines').upsert(rows, { onConflict: 'id' });

  if (error) {
    // Fallback automático para tabelas antigas que ainda não possuem colunas frequency / start_date
    if (
      error.code === 'PGRST204' ||
      error.message?.includes('frequency') ||
      error.message?.includes('start_date')
    ) {
      const legacyRows = medicines.map(m => toMedicineDbRow({ ...m, user_id: userId }, userId, false));
      const retry = await supabase.from('medicines').upsert(legacyRows, { onConflict: 'id' });
      if (retry.error) return { error: retry.error.message };
      return {};
    }
    return { error: error.message };
  }
  return {};
}

function fromMedicineDbRow(row: any): Medicine {
  return {
    id: String(row.id),
    user_id: row.user_id,
    name: row.name,
    dosage: row.dosage,
    type: row.type || row.form || 'pill',
    color: row.color || '#0284C7',
    instructions: row.instructions || row.notes || '',
    currentStock: Number(row.current_stock ?? row.stock_current ?? row.currentStock ?? 0),
    doseQuantity: Number(row.dose_quantity ?? row.doseQuantity ?? 1),
    unit: row.unit || 'comprimidos',
    minStockAlert: Number(row.min_stock_alert ?? row.stock_minimum ?? row.minStockAlert ?? 5),
    schedules: Array.isArray(row.schedules)
      ? row.schedules
      : (row.times ? (Array.isArray(row.times) ? row.times : JSON.parse(row.times)) : ['08:00']),
    frequency: row.frequency || undefined,
    startDate: row.start_date || row.startDate || undefined,
    firstDoseTime: row.first_dose_time || row.firstDoseTime,
    frequencyIntervalHours: row.frequency_interval_hours ? Number(row.frequency_interval_hours) : (row.frequencyIntervalHours ? Number(row.frequencyIntervalHours) : undefined),
    active: row.active !== false,
    isContinuousTreatment: Boolean(row.is_continuous_treatment ?? row.isContinuousTreatment),
    origin: row.origin || row.medicine_origin || 'private',
    lastDispensedDate: row.last_dispensed_date || row.lastDispensedDate,
    dispenseCycleDays: row.dispense_cycle_days ? Number(row.dispense_cycle_days) : (row.dispenseCycleDays ? Number(row.dispenseCycleDays) : 30),
    nextDispenseDate: row.next_dispense_date || row.nextDispenseDate,
    prescriptionExpirationDate: row.prescription_expiration_date || row.prescriptionExpirationDate,
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt,
  };
}

function toAppointmentDbRow(a: Appointment, userId: string) {
  return {
    id: a.id,
    user_id: userId,
    type: a.type,
    title: a.title,
    doctor_or_specialist: a.doctorOrSpecialist || '',
    location: a.location,
    date: a.date,
    time: a.time,
    prep_notes: a.prepNotes || '',
    notify_24h: a.notify24h,
    notify_2h: a.notify2h,
    completed: a.completed,
    created_at: a.createdAt || new Date().toISOString(),
  };
}

function fromAppointmentDbRow(row: any): Appointment {
  return {
    id: String(row.id),
    user_id: row.user_id,
    type: row.type || 'consultation',
    title: row.title,
    doctorOrSpecialist: row.doctor_or_specialist || row.doctor_or_facility || '',
    location: row.location || '',
    date: row.date,
    time: row.time,
    prepNotes: row.prep_notes || row.preparation_notes || '',
    notify24h: row.notify_24h !== false,
    notify2h: row.notify_2h !== false,
    completed: Boolean(row.completed),
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

export const StorageService = {
  // --- SINCRONIZAÇÃO EM NUVEM (SUPABASE <-> LOCAL) ---
  async syncAllWithCloud(userId: string): Promise<{ medicines: Medicine[]; appointments: Appointment[]; doseRecords: DoseRecord[] }> {
    if (!isSupabaseConfigured || !userId || userId.includes('guest')) {
      const [m, a, r] = await Promise.all([
        this.getMedicines(),
        this.getAppointments(),
        this.getDoseRecords(),
      ]);
      return { medicines: m, appointments: a, doseRecords: r };
    }

    try {
      const [cloudMeds, cloudApps, cloudRecords] = await Promise.all([
        this.syncMedicinesFromCloud(userId),
        this.syncAppointmentsFromCloud(userId),
        this.syncDoseRecordsFromCloud(userId),
      ]);
      return { medicines: cloudMeds, appointments: cloudApps, doseRecords: cloudRecords };
    } catch (err) {
      console.warn('Erro ao sincronizar com Supabase:', err);
      const [m, a, r] = await Promise.all([
        this.getMedicines(),
        this.getAppointments(),
        this.getDoseRecords(),
      ]);
      return { medicines: m, appointments: a, doseRecords: r };
    }
  },

  async syncMedicinesFromCloud(userId: string): Promise<Medicine[]> {
    if (!isSupabaseConfigured || !userId) return await this.getMedicines();
    try {
      const { data, error } = await supabase
        .from('medicines')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.warn('Supabase medicines query:', error.message);
        return await this.getMedicines();
      }

      if (data && data.length > 0) {
        const cloudList = data.map(fromMedicineDbRow);
        await this.saveMedicines(cloudList);
        return cloudList;
      } else {
        // Se a nuvem estiver vazia mas houver dados locais, envia os locais para a nuvem
        const localList = await this.getMedicines();
        if (localList.length > 0) {
          await upsertMedicinesToSupabase(localList, userId);
        }
        return localList;
      }
    } catch (e) {
      console.warn('Aviso sincronização medicamentos:', e);
      return await this.getMedicines();
    }
  },

  async syncDoseRecordsFromCloud(userId: string): Promise<DoseRecord[]> {
    if (!isSupabaseConfigured || !userId) return await this.getDoseRecords();
    try {
      const { data, error } = await supabase
        .from('dose_records')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        return await this.getDoseRecords();
      }

      if (data && data.length > 0) {
        const cloudRecords: DoseRecord[] = data.map((row: any) => ({
          id: String(row.id),
          user_id: row.user_id,
          medicineId: String(row.medicine_id ?? row.medicineId),
          scheduledTime: row.scheduled_time ?? row.scheduledTime,
          scheduledDate: row.scheduled_date ?? row.scheduledDate,
          status: row.status,
          takenAt: row.taken_at ?? row.takenAt,
          realTakenTime: row.real_taken_time ?? row.realTakenTime,
        }));
        await this.saveDoseRecords(cloudRecords);
        return cloudRecords;
      }
      return await this.getDoseRecords();
    } catch {
      return await this.getDoseRecords();
    }
  },

  async syncAppointmentsFromCloud(userId: string): Promise<Appointment[]> {
    if (!isSupabaseConfigured || !userId) return await this.getAppointments();
    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.warn('Supabase appointments query:', error.message);
        return await this.getAppointments();
      }

      if (data && data.length > 0) {
        const cloudApps = data.map(fromAppointmentDbRow);
        await this.saveAppointments(cloudApps);
        return cloudApps;
      } else {
        const localApps = await this.getAppointments();
        if (localApps.length > 0) {
          const rows = localApps.map(a => toAppointmentDbRow({ ...a, user_id: userId }, userId));
          await supabase.from('appointments').upsert(rows, { onConflict: 'id' });
        }
        return localApps;
      }
    } catch (e) {
      console.warn('Aviso sincronização agenda:', e);
      return await this.getAppointments();
    }
  },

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

  async addOrUpdateMedicine(medicine: Medicine, currentUserId?: string): Promise<Medicine[]> {
    const targetUserId = currentUserId || medicine.user_id;
    const sanitized: Medicine = {
      id: Sanitizer.cleanText(medicine.id, 60) || `med-${Date.now()}`,
      user_id: targetUserId,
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
      frequency: medicine.frequency || (medicine.frequencyIntervalHours && medicine.frequencyIntervalHours < 24 ? 'interval' : 'daily'),
      startDate: medicine.startDate && Sanitizer.isValidDate(medicine.startDate)
        ? medicine.startDate
        : (medicine.createdAt ? medicine.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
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
    if (isSupabaseConfigured && targetUserId && !targetUserId.includes('guest')) {
      try {
        const res = await upsertMedicinesToSupabase([sanitized], targetUserId);
        if (res.error) {
          console.warn('Erro ao sincronizar medicamento no Supabase:', res.error);
        }
      } catch (err) {
        console.warn('Erro ao sincronizar medicamento no Supabase:', err);
      }
    }

    return updated;
  },

  async updateMedicineSchedules(medicineId: string, newSchedules: string[], currentUserId?: string): Promise<Medicine[]> {
    const list = await this.getMedicines();
    const index = list.findIndex(m => m.id === medicineId);
    if (index >= 0) {
      const sanitized = newSchedules.filter(t => Sanitizer.isValidTime(t)).map(t => Sanitizer.formatTime(t)).sort();
      list[index] = {
        ...list[index],
        schedules: sanitized,
        updatedAt: new Date().toISOString(),
      };
      await this.saveMedicines(list);

      const userId = currentUserId || list[index].user_id;
      if (isSupabaseConfigured && userId && !userId.includes('guest')) {
        try {
          await supabase.from('medicines').update({ schedules: sanitized }).eq('id', medicineId);
        } catch {}
      }
    }
    return list;
  },

  async deleteMedicine(id: string, currentUserId?: string): Promise<{ medicines: Medicine[]; cloudError?: string }> {
    const list = await this.getMedicines();
    const updated = list.filter(m => m.id !== id);
    await this.saveMedicines(updated);

    let cloudError: string | undefined;
    if (isSupabaseConfigured && (!currentUserId || !currentUserId.includes('guest'))) {
      try {
        const { error } = await supabase.from('medicines').delete().eq('id', id);
        if (error) {
          cloudError = error.message;
          console.warn('Erro ao deletar medicamento no Supabase:', error.message);
        }
      } catch (err: any) {
        cloudError = err?.message || 'Falha de rede ao remover na nuvem.';
        console.warn('Erro ao deletar medicamento no Supabase:', err);
      }
    }

    return { medicines: updated, cloudError };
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
    realTakenTime?: string,
    currentUserId?: string
  ): Promise<{ medicines: Medicine[]; doseRecords: DoseRecord[]; medicine: Medicine | undefined }> {
    const medicines = await this.getMedicines();
    const records = await this.getDoseRecords();
    const id = `${medicineId}_${scheduledDate}_${scheduledTime}`;

    const medIndex = medicines.findIndex(m => m.id === medicineId);
    let updatedMed = medIndex >= 0 ? { ...medicines[medIndex] } : undefined;
    const userId = currentUserId || updatedMed?.user_id;

    if (updatedMed) {
      const doseQty = updatedMed.doseQuantity || 1;
      const newStock = Math.max(0, updatedMed.currentStock - doseQty);
      updatedMed.currentStock = newStock;
      medicines[medIndex] = updatedMed;
      await this.saveMedicines(medicines);

      await this.addStockLog({
        id: `log-${Date.now()}`,
        user_id: userId,
        medicineId: updatedMed.id,
        medicineName: updatedMed.name,
        type: 'dose_taken',
        quantityChange: -doseQty,
        balanceAfter: newStock,
        timestamp: new Date().toISOString(),
        note: `Dose tomada referente ao horário ${scheduledTime}${realTakenTime ? ` (tomado às ${realTakenTime})` : ''}`,
      }, userId);

      // Atualiza estoque no Supabase
      if (isSupabaseConfigured && userId && !userId.includes('guest')) {
        try {
          await supabase.from('medicines').update({ current_stock: newStock }).eq('id', updatedMed.id);
        } catch {}
      }
    }

    const existingRecordIndex = records.findIndex(r => r.id === id);
    const newRecord: DoseRecord = {
      id,
      user_id: userId,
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

    // Salva registro de dose no Supabase
    if (isSupabaseConfigured && userId && !userId.includes('guest')) {
      try {
        await supabase.from('dose_records').upsert({
          id: newRecord.id,
          user_id: userId,
          medicine_id: newRecord.medicineId,
          medicine_name: updatedMed?.name || '',
          scheduled_time: newRecord.scheduledTime,
          scheduled_date: newRecord.scheduledDate,
          taken_at: newRecord.takenAt,
          real_taken_time: newRecord.realTakenTime,
          status: newRecord.status,
          created_at: new Date().toISOString(),
        }, { onConflict: 'id' });
      } catch {}
    }

    return { medicines, doseRecords: updatedRecords, medicine: updatedMed };
  },

  async markDoseSkipped(medicineId: string, scheduledDate: string, scheduledTime: string, currentUserId?: string): Promise<DoseRecord[]> {
    const records = await this.getDoseRecords();
    const id = `${medicineId}_${scheduledDate}_${scheduledTime}`;
    const existingIndex = records.findIndex(r => r.id === id);

    const newRecord: DoseRecord = {
      id,
      user_id: currentUserId,
      medicineId,
      scheduledDate,
      scheduledTime,
      status: 'skipped',
      takenAt: undefined,
    };

    let updated: DoseRecord[];
    if (existingIndex >= 0) {
      updated = [...records];
      updated[existingIndex] = newRecord;
    } else {
      updated = [newRecord, ...records];
    }
    await this.saveDoseRecords(updated);
    return updated;
  },

  async undoDoseTaken(medicineId: string, scheduledDate: string, scheduledTime: string, currentUserId?: string): Promise<{ medicines: Medicine[]; doseRecords: DoseRecord[] }> {
    const medicines = await this.getMedicines();
    const records = await this.getDoseRecords();
    const id = `${medicineId}_${scheduledDate}_${scheduledTime}`;

    const existingRecord = records.find(r => r.id === id);
    if (existingRecord && existingRecord.status === 'taken') {
      const medIndex = medicines.findIndex(m => m.id === medicineId);
      if (medIndex >= 0) {
        const med = medicines[medIndex];
        const doseQty = med.doseQuantity || 1;
        const newStock = med.currentStock + doseQty;
        medicines[medIndex] = { ...med, currentStock: newStock };
        await this.saveMedicines(medicines);

        await this.addStockLog({
          id: `log-${Date.now()}`,
          user_id: currentUserId || med.user_id,
          medicineId: med.id,
          medicineName: med.name,
          type: 'dose_undone',
          quantityChange: doseQty,
          balanceAfter: newStock,
          timestamp: new Date().toISOString(),
          note: `Desfeita confirmação de dose (${scheduledTime})`,
        }, currentUserId);

        if (isSupabaseConfigured && med.user_id && !med.user_id.includes('guest')) {
          try {
            await supabase.from('medicines').update({ current_stock: newStock }).eq('id', med.id);
          } catch {}
        }
      }
    }

    const updatedRecords = records.filter(r => r.id !== id);
    await this.saveDoseRecords(updatedRecords);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('dose_records').delete().eq('id', id);
      } catch {}
    }

    return { medicines, doseRecords: updatedRecords };
  },

  // --- REPOSIÇÃO / RETIRADA NA FARMÁCIA (SUS) ---
  async restockMedicine(
    medicineId: string,
    amountToAdd: number,
    note?: string,
    isSusDispense: boolean = false,
    currentUserId?: string
  ): Promise<Medicine[]> {
    const medicines = await this.getMedicines();
    const index = medicines.findIndex(m => m.id === medicineId);
    if (index >= 0) {
      const med = medicines[index];
      const sanitizedAmount = Sanitizer.cleanPositiveInt(amountToAdd, 1, 100000, 1);
      const sanitizedNote = note ? Sanitizer.cleanInstructions(note) : undefined;
      const newStock = med.currentStock + sanitizedAmount;
      const today = new Date().toISOString().split('T')[0];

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

      const userId = currentUserId || med.user_id;

      await this.addStockLog({
        id: `log-${Date.now()}`,
        user_id: userId,
        medicineId: med.id,
        medicineName: med.name,
        type: isSusDispense ? 'sus_dispense' : 'restock',
        quantityChange: sanitizedAmount,
        balanceAfter: newStock,
        timestamp: new Date().toISOString(),
        note: sanitizedNote || (isSusDispense ? `Retirada na Farmácia/SUS (+${sanitizedAmount} ${med.unit})` : `Reposição de estoque (+${sanitizedAmount} ${med.unit})`),
      }, userId);

      if (isSupabaseConfigured && userId && !userId.includes('guest')) {
        try {
          await supabase.from('medicines').update({
            current_stock: newStock,
            last_dispensed_date: medicines[index].lastDispensedDate,
            next_dispense_date: medicines[index].nextDispenseDate,
          }).eq('id', med.id);
        } catch {}
      }
    }
    return medicines;
  },

  // --- AUDITORIA DE ESTOQUE ---
  async getStockLogs(): Promise<StockLog[]> {
    return await CryptoStorage.getSecureItem<StockLog[]>(STOCK_LOGS_KEY, []);
  },

  async addStockLog(log: StockLog, currentUserId?: string): Promise<void> {
    const logs = await this.getStockLogs();
    const updated = [log, ...logs.slice(0, 100)];
    await CryptoStorage.setSecureItem(STOCK_LOGS_KEY, updated);

    const userId = currentUserId || log.user_id;
    if (isSupabaseConfigured && userId && !userId.includes('guest')) {
      try {
        await supabase.from('stock_logs').upsert({
          id: log.id,
          user_id: userId,
          medicine_id: log.medicineId,
          medicine_name: log.medicineName,
          type: log.type,
          quantity: log.quantityChange,
          previous_stock: log.balanceAfter - log.quantityChange,
          new_stock: log.balanceAfter,
          date: log.timestamp,
          notes: log.note || '',
        }, { onConflict: 'id' });
      } catch {}
    }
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

  async addOrUpdateAppointment(app: Appointment, currentUserId?: string): Promise<Appointment[]> {
    const targetUserId = currentUserId || app.user_id;
    const sanitized: Appointment = {
      id: Sanitizer.cleanText(app.id, 60) || `app-${Date.now()}`,
      user_id: targetUserId,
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

    if (isSupabaseConfigured && targetUserId && !targetUserId.includes('guest')) {
      try {
        const row = toAppointmentDbRow(sanitized, targetUserId);
        await supabase.from('appointments').upsert(row, { onConflict: 'id' });
      } catch (err) {
        console.warn('Erro ao salvar consulta no Supabase:', err);
      }
    }

    return updated;
  },

  async deleteAppointment(id: string, currentUserId?: string): Promise<{ appointments: Appointment[]; cloudError?: string }> {
    const list = await this.getAppointments();
    const updated = list.filter(a => a.id !== id);
    await this.saveAppointments(updated);

    let cloudError: string | undefined;
    if (isSupabaseConfigured && (!currentUserId || !currentUserId.includes('guest'))) {
      try {
        const { error } = await supabase.from('appointments').delete().eq('id', id);
        if (error) {
          cloudError = error.message;
          console.warn('Erro ao deletar agendamento no Supabase:', error.message);
        }
      } catch (err: any) {
        cloudError = err?.message || 'Falha de rede ao remover na nuvem.';
        console.warn('Erro ao deletar consulta no Supabase:', err);
      }
    }

    return { appointments: updated, cloudError };
  },

  async toggleAppointmentCompleted(id: string, currentUserId?: string): Promise<Appointment[]> {
    const list = await this.getAppointments();
    const index = list.findIndex(a => a.id === id);
    if (index >= 0) {
      list[index] = {
        ...list[index],
        completed: !list[index].completed,
      };
      await this.saveAppointments(list);

      const target = list[index];
      const userId = currentUserId || target.user_id;
      if (isSupabaseConfigured && userId && !userId.includes('guest')) {
        try {
          await supabase.from('appointments').update({ completed: target.completed }).eq('id', id);
        } catch {}
      }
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
