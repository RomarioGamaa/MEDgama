import { CryptoStorage } from './cryptoStorage';

const PIN_STORAGE_KEY = 'user_pin_security';

export interface PinState {
  enabled: boolean;
  pinHash: string | null;
  failedAttempts: number;
  lockoutUntil: number | null; // timestamp em ms
}

export const PinLockService = {
  async getPinState(): Promise<PinState> {
    return await CryptoStorage.getSecureItem<PinState>(PIN_STORAGE_KEY, {
      enabled: false,
      pinHash: null,
      failedAttempts: 0,
      lockoutUntil: null,
    });
  },

  async setPin(pin: string): Promise<boolean> {
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) return false;
    const hash = await CryptoStorage.hash(pin, 'pin_salt_medgama');
    const newState: PinState = {
      enabled: true,
      pinHash: hash,
      failedAttempts: 0,
      lockoutUntil: null,
    };
    await CryptoStorage.setSecureItem(PIN_STORAGE_KEY, newState);
    return true;
  },

  async disablePin(currentPin: string): Promise<boolean> {
    const isValid = await this.verifyPin(currentPin);
    if (!isValid) return false;

    const newState: PinState = {
      enabled: false,
      pinHash: null,
      failedAttempts: 0,
      lockoutUntil: null,
    };
    await CryptoStorage.setSecureItem(PIN_STORAGE_KEY, newState);
    return true;
  },

  async verifyPin(enteredPin: string): Promise<{ success: boolean; error?: string }> {
    const state = await this.getPinState();
    if (!state.enabled || !state.pinHash) {
      return { success: true };
    }

    // Checagem de bloqueio temporário por tentativas excessivas (Anti-Brute Force)
    const now = Date.now();
    if (state.lockoutUntil && state.lockoutUntil > now) {
      const secondsLeft = Math.ceil((state.lockoutUntil - now) / 1000);
      return {
        success: false,
        error: `Muitas tentativas incorretas. Aguarde ${secondsLeft} segundos.`,
      };
    }

    const hash = await CryptoStorage.hash(enteredPin, 'pin_salt_medgama');
    if (hash === state.pinHash) {
      // Sucesso: reseta tentativas
      if (state.failedAttempts > 0) {
        state.failedAttempts = 0;
        state.lockoutUntil = null;
        await CryptoStorage.setSecureItem(PIN_STORAGE_KEY, state);
      }
      return { success: true };
    } else {
      // Falha: incrementa contador de tentativas
      const newAttempts = state.failedAttempts + 1;
      let lockout: number | null = null;
      if (newAttempts >= 5) {
        lockout = now + 30000; // 30 segundos de penalidade
      }
      await CryptoStorage.setSecureItem(PIN_STORAGE_KEY, {
        ...state,
        failedAttempts: newAttempts,
        lockoutUntil: lockout,
      });

      if (lockout) {
        return {
          success: false,
          error: '5 tentativas incorretas. Aplicativo bloqueado por 30 segundos para segurança.',
        };
      }
      return {
        success: false,
        error: `PIN incorreto. Restam ${5 - newAttempts} tentativas antes do bloqueio.`,
      };
    }
  },
};
