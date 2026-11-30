import AsyncStorage from '@react-native-async-storage/async-storage';
import { StorageService } from './storage';
import { supabase, isSupabaseConfigured } from './supabase';
import { AuthUser } from '../types';

export const MigrationService = {
  async migrateLocalDataToCloud(user: AuthUser): Promise<{ migratedCount: number }> {
    if (user.isGuest) {
      return { migratedCount: 0 };
    }

    const migrationKey = `medgama_migrated_v1_${user.id}`;
    const alreadyMigrated = await AsyncStorage.getItem(migrationKey);
    if (alreadyMigrated === 'true') {
      return { migratedCount: 0 };
    }

    try {
      // 1. Carrega dados salvos localmente
      const [medicines, doseRecords, stockLogs, appointments] = await Promise.all([
        StorageService.getMedicines(),
        StorageService.getDoseRecords(),
        StorageService.getStockLogs(),
        StorageService.getAppointments(),
      ]);

      if (medicines.length === 0 && appointments.length === 0) {
        await AsyncStorage.setItem(migrationKey, 'true');
        return { migratedCount: 0 };
      }

      // 2. Se o Supabase estiver ativo, sincroniza no banco remoto
      if (isSupabaseConfigured) {
        if (medicines.length > 0) {
          const cloudMeds = medicines.map(m => ({ ...m, user_id: user.id }));
          await supabase.from('medicines').upsert(cloudMeds, { onConflict: 'id' });
        }

        if (doseRecords.length > 0) {
          const cloudRecords = doseRecords.map(r => ({ ...r, user_id: user.id }));
          await supabase.from('dose_records').upsert(cloudRecords, { onConflict: 'id' });
        }

        if (appointments.length > 0) {
          const cloudApps = appointments.map(a => ({ ...a, user_id: user.id }));
          await supabase.from('appointments').upsert(cloudApps, { onConflict: 'id' });
        }
      }

      // 3. Atualiza os dados locais atribuindo o user_id
      const updatedMeds = medicines.map(m => ({ ...m, user_id: user.id }));
      await StorageService.saveMedicines(updatedMeds);

      // Marca migração como concluída com sucesso para este usuário
      await AsyncStorage.setItem(migrationKey, 'true');
      return { migratedCount: medicines.length };
    } catch (e) {
      console.warn('Aviso na migração para nuvem (dados locais preservados):', e);
      return { migratedCount: 0 };
    }
  },
};
