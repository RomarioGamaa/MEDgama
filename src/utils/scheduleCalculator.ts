/**
 * Módulo de Cálculo Inteligente de Horários de Lembretes - MEDgama
 * Calcula ciclos de 24 horas a partir do horário real em que a dose foi tomada.
 */

export const ScheduleCalculator = {
  // Converte "HH:mm" para total de minutos desde 00:00
  timeToMinutes(timeStr: string): number {
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  },

  // Converte minutos para "HH:mm" com padding de 2 dígitos
  minutesToTime(totalMinutes: number): string {
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    const hours = Math.floor(normalized / 60);
    const minutes = normalized % 60;
    const hStr = String(hours).padStart(2, '0');
    const mStr = String(minutes).padStart(2, '0');
    return `${hStr}:${mStr}`;
  },

  // Obtém o horário atual formatado em "HH:mm"
  getCurrentTimeStr(): string {
    const d = new Date();
    const hStr = String(d.getHours()).padStart(2, '0');
    const mStr = String(d.getMinutes()).padStart(2, '0');
    return `${hStr}:${mStr}`;
  },

  // Calcula todos os horários do ciclo de 24 horas a partir do horário da primeira dose
  calculateScheduleFromFirstDose(firstDoseTime: string, intervalHours: number): string[] {
    const validIntervals = [4, 6, 8, 12, 24];
    const interval = validIntervals.includes(intervalHours) ? intervalHours : 8;

    const dosesCount = Math.floor(24 / interval);
    const startMinutes = this.timeToMinutes(firstDoseTime);
    const intervalMinutes = interval * 60;

    const times: string[] = [];
    for (let i = 0; i < dosesCount; i++) {
      const currentMin = startMinutes + i * intervalMinutes;
      times.push(this.minutesToTime(currentMin));
    }

    // Retorna ordenado cronologicamente
    return times.sort();
  },

  // Recalcula os próximos horários restantes do dia a partir de uma dose tomada fora do horário
  recalculateNextDosesFromRealTime(
    realTakenTime: string,
    intervalHours: number,
    existingSchedules: string[]
  ): string[] {
    const interval = intervalHours || 8;
    const dosesPerDay = Math.floor(24 / interval);
    if (dosesPerDay <= 1) {
      // 1x ao dia: apenas mantém o horário tomado
      return [realTakenTime];
    }

    return this.calculateScheduleFromFirstDose(realTakenTime, interval);
  },
};
