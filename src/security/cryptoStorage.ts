import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';

const INTEGRITY_PREFIX = 'mg_sec_v1:';

export const CryptoStorage = {
  // Gera hash SHA-256 criptográfico para verificação de integridade ou PIN
  async hash(value: string, salt = 'medgama_app_salt_2026'): Promise<string> {
    try {
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `${salt}:${value}`
      );
      return digest;
    } catch {
      // Fallback simples se crypto nativo não estiver disponível (ex: web legado)
      let hash = 0;
      const str = `${salt}:${value}`;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash |= 0;
      }
      return `fallback_${Math.abs(hash)}`;
    }
  },

  // Salva dados no AsyncStorage com checksum de integridade criptográfica
  async setSecureItem(key: string, data: any): Promise<void> {
    const rawJson = JSON.stringify(data);
    const checksum = await this.hash(rawJson);
    const payload = JSON.stringify({
      version: '1.0',
      data: rawJson,
      checksum,
      updatedAt: new Date().toISOString(),
    });
    await AsyncStorage.setItem(`${INTEGRITY_PREFIX}${key}`, payload);
  },

  // Recupera dados validando integridade contra adulteração
  async getSecureItem<T>(key: string, fallback: T): Promise<T> {
    try {
      const rawPayload = await AsyncStorage.getItem(`${INTEGRITY_PREFIX}${key}`);
      if (!rawPayload) {
        // Tenta migrar item legado sem prefixo caso exista
        const legacy = await AsyncStorage.getItem(key);
        if (legacy) {
          const parsed = JSON.parse(legacy);
          await this.setSecureItem(key, parsed);
          return parsed;
        }
        return fallback;
      }

      const parsedEnvelope = JSON.parse(rawPayload);
      const computedChecksum = await this.hash(parsedEnvelope.data);

      // Validação de integridade: detecta se os dados foram modificados indevidamente
      if (computedChecksum !== parsedEnvelope.checksum) {
        console.warn(`[Segurança MedGama] Alerta de violação de integridade na chave ${key}`);
        return fallback;
      }

      return JSON.parse(parsedEnvelope.data);
    } catch (e) {
      console.error(`[Segurança MedGama] Erro ao ler item seguro ${key}:`, e);
      return fallback;
    }
  },
};
