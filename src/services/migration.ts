import AsyncStorage from '@react-native-async-storage/async-storage';
import { StorageService } from './storage';
import { AuthUser } from '../types';

export const MigrationService = {
  async migrateLocalDataToCloud(user: AuthUser): Promise<{ migratedCount: number }> {
    if (user.isGuest || !user.id || user.id.includes('guest')) {
      return { migratedCount: 0 };
    }

    const migrationKey = `medgama_migrated_v1_${user.id}`;
    const alreadyMigrated = await AsyncStorage.getItem(migrationKey);
    if (alreadyMigrated === 'true') {
      return { migratedCount: 0 };
    }

    try {
      const localMeds = await StorageService.getMedicines();
      const count = localMeds.length;

      // Executa sincronização completa atribuindo o user_id real
      await StorageService.syncAllWithCloud(user.id);

      // Marca migração como concluída com sucesso para este usuário
      await AsyncStorage.setItem(migrationKey, 'true');
      return { migratedCount: count };
    } catch (e) {
      console.warn('Aviso na migração para nuvem (dados locais preservados):', e);
      return { migratedCount: 0 };
    }
  },
};
