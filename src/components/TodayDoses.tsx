import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Medicine, DoseRecord } from '../types';
import {
  getTodayDateString,
  MEDICINE_TYPES,
  isMedicineScheduledForDate,
  resolveMedicineFrequency,
  getFrequencyLabel,
} from '../utils/helpers';
import { ScheduleCalculator } from '../utils/scheduleCalculator';
import { confirmPlatformAction } from '../utils/platformAlert';

interface TodayDosesProps {
  medicines: Medicine[];
  doseRecords: DoseRecord[];
  onTakeDose: (medicine: Medicine, time: string, date: string, realTakenTime?: string) => void;
  onUndoDose: (medicine: Medicine, time: string, date: string) => void;
  onSkipDose: (medicine: Medicine, time: string, date: string) => void;
  onOpenMedicineModal: () => void;
  onRecalculateSchedules?: (medicine: Medicine, newSchedules: string[]) => void;
}

export const TodayDoses: React.FC<TodayDosesProps> = ({
  medicines,
  doseRecords,
  onTakeDose,
  onUndoDose,
  onSkipDose,
  onOpenMedicineModal,
  onRecalculateSchedules,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());

  const getDates = () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const toStr = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    return [
      { label: 'Ontem', value: toStr(yesterday), date: yesterday },
      { label: 'Hoje', value: toStr(today), date: today },
      { label: 'Amanhã', value: toStr(tomorrow), date: tomorrow },
    ];
  };

  const dates = getDates();

  interface ScheduledDoseItem {
    id: string;
    medicine: Medicine;
    time: string;
    record?: DoseRecord;
    status: 'pending' | 'taken' | 'skipped';
  }

  const doseItems: ScheduledDoseItem[] = [];
  const scheduledMedicines = medicines.filter(
    m => m.active && isMedicineScheduledForDate(m, selectedDate)
  );

  scheduledMedicines.forEach(med => {
    (med.schedules || []).forEach(time => {
      const recordId = `${med.id}_${selectedDate}_${time}`;
      const record = doseRecords.find(r => r.id === recordId);
      const status = record ? record.status : 'pending';

      doseItems.push({
        id: recordId,
        medicine: med,
        time,
        record,
        status,
      });
    });
  });

  doseItems.sort((a, b) => a.time.localeCompare(b.time));

  const totalDoses = doseItems.length;
  const takenDoses = doseItems.filter(d => d.status === 'taken').length;
  const progressPercent = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

  const getIconForType = (type: string) => {
    const found = MEDICINE_TYPES.find(t => t.type === type);
    return (found?.icon || 'pill') as any;
  };

  const handleConfirmTake = (med: Medicine, scheduledTime: string) => {
    const realTime = ScheduleCalculator.getCurrentTimeStr();

    if (med.currentStock <= 0) {
      confirmPlatformAction(
        'Estoque Esgotado!',
        `Você não possui mais ${med.name} no estoque. Deseja registrar a dose mesmo assim?`,
        () => processTakeDose(med, scheduledTime, realTime),
        'Confirmar',
        false
      );
      return;
    }

    processTakeDose(med, scheduledTime, realTime);
  };

  const processTakeDose = (med: Medicine, scheduledTime: string, realTime: string) => {
    onTakeDose(med, scheduledTime, selectedDate, realTime);

    // Se o horário real for diferente do agendado e o medicamento tiver intervalo ou mais de 1 dose
    const diffMinutes = Math.abs(
      ScheduleCalculator.timeToMinutes(realTime) - ScheduleCalculator.timeToMinutes(scheduledTime)
    );

    if (diffMinutes >= 20 && med.schedules && med.schedules.length > 1 && onRecalculateSchedules) {
      const interval = med.frequencyIntervalHours || Math.round(24 / med.schedules.length);
      const newCalculatedSchedules = ScheduleCalculator.calculateScheduleFromFirstDose(realTime, interval);

      confirmPlatformAction(
        'Dose Registrada com Diferença de Horário',
        `Você tomou a dose às ${realTime} (agendada para às ${scheduledTime}). Deseja recalcular os próximos horários deste medicamento a cada ${interval} horas a partir das ${realTime}?`,
        () => onRecalculateSchedules(med, newCalculatedSchedules),
        'Recalcular Próximos',
        false
      );
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Seletor de Datas */}
      <View style={styles.dateSelector}>
        {dates.map(d => {
          const isSelected = selectedDate === d.value;
          return (
            <TouchableOpacity
              key={d.value}
              style={[styles.dateChip, isSelected && styles.dateChipActive]}
              onPress={() => setSelectedDate(d.value)}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateChipLabel, isSelected && styles.dateChipLabelActive]}>
                {d.label}
              </Text>
              <Text style={[styles.dateChipSub, isSelected && styles.dateChipSubActive]}>
                {d.date.getDate()} de{' '}
                {d.date.toLocaleString('pt-BR', { month: 'short' }).replace('.', '')}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Cartão de Progresso */}
      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <View>
            <Text style={styles.progressTitle}>Doses do Dia - MEDgama</Text>
            <Text style={styles.progressSubtitle}>
              {totalDoses === 0
                ? 'Nenhum medicamento agendado'
                : `${takenDoses} de ${totalDoses} doses tomadas`}
            </Text>
          </View>
          <View style={styles.progressBadge}>
            <Text style={styles.progressBadgeText}>{progressPercent}%</Text>
          </View>
        </View>

        <View style={styles.progressBarTrack}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      {/* Lista de Doses */}
      {totalDoses === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="calendar-blank-outline" size={60} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>Sem medicamentos para este dia</Text>
          <Text style={styles.emptyDesc}>
            Cadastre seus medicamentos e horários para receber lembretes e controlar baixas de estoque
            automaticamente.
          </Text>
          <TouchableOpacity
            style={styles.emptyAddBtn}
            onPress={onOpenMedicineModal}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
            <Text style={styles.emptyAddBtnText}>Adicionar Medicamento</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.doseList}>
          {doseItems.map(item => {
            const { medicine, time, status, record } = item;
            const isTaken = status === 'taken';
            const isSkipped = status === 'skipped';
            const isLowStock = medicine.currentStock <= medicine.minStockAlert;

            return (
              <View
                key={item.id}
                style={[
                  styles.doseCard,
                  isTaken && styles.doseCardTaken,
                  isSkipped && styles.doseCardSkipped,
                ]}
              >
                <View style={[styles.colorStrip, { backgroundColor: medicine.color || '#0284C7' }]} />

                <View style={styles.cardMain}>
                  <View style={styles.cardHeader}>
                    <View style={styles.timeWrap}>
                      <MaterialCommunityIcons
                        name="clock-outline"
                        size={16}
                        color={isTaken ? '#059669' : '#1E293B'}
                      />
                      <Text style={[styles.timeText, isTaken && styles.timeTextTaken]}>
                        {time}
                      </Text>
                    </View>

                    {isTaken && (
                      <View style={styles.statusBadgeTaken}>
                        <MaterialCommunityIcons name="check-circle" size={14} color="#059669" />
                        <Text style={styles.statusBadgeTakenText}>
                          Tomada {record?.realTakenTime ? `(${record.realTakenTime})` : ''}
                        </Text>
                      </View>
                    )}

                    {isSkipped && (
                      <View style={styles.statusBadgeSkipped}>
                        <MaterialCommunityIcons name="close-circle" size={14} color="#64748B" />
                        <Text style={styles.statusBadgeSkippedText}>Pulada</Text>
                      </View>
                    )}

                    {!isTaken && !isSkipped && (
                      <View style={styles.statusBadgePending}>
                        <MaterialCommunityIcons name="timer-sand" size={14} color="#D97706" />
                        <Text style={styles.statusBadgePendingText}>Pendente</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.medInfoRow}>
                    <View
                      style={[
                        styles.medIconBox,
                        { backgroundColor: `${medicine.color || '#0284C7'}15` },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={getIconForType(medicine.type)}
                        size={24}
                        color={medicine.color || '#0284C7'}
                      />
                    </View>

                    <View style={styles.medDetails}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={[styles.medName, isTaken && styles.textMuted]}>
                          {medicine.name}
                        </Text>
                        {medicine.origin === 'sus' && (
                          <View style={styles.susTag}>
                            <Text style={styles.susTagText}>SUS</Text>
                          </View>
                        )}
                        {(resolveMedicineFrequency(medicine) === 'weekly' ||
                          resolveMedicineFrequency(medicine) === 'monthly' ||
                          resolveMedicineFrequency(medicine) === 'quarterly') && (
                          <View style={styles.cycleTag}>
                            <Text style={styles.cycleTagText}>{getFrequencyLabel(medicine)}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.medDosage}>
                        Dose: {medicine.doseQuantity || 1} {medicine.unit} ({medicine.dosage})
                      </Text>
                      {medicine.instructions ? (
                        <Text style={styles.medInstructions} numberOfLines={2}>
                          💡 {medicine.instructions}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Saldo de Estoque e Baixa */}
                  <View style={styles.stockNoticeRow}>
                    <View style={styles.stockLabelWrap}>
                      <MaterialCommunityIcons
                        name="package-variant-closed"
                        size={14}
                        color={isLowStock ? '#DC2626' : '#64748B'}
                      />
                      <Text
                        style={[
                          styles.stockNoticeText,
                          isLowStock && styles.stockNoticeTextDanger,
                        ]}
                      >
                        Estoque: {medicine.currentStock} {medicine.unit}
                        {isLowStock ? ' (Estoque Baixo!)' : ''}
                      </Text>
                    </View>
                  </View>

                  {/* Ações */}
                  <View style={styles.actionsRow}>
                    {!isTaken ? (
                      <>
                        <TouchableOpacity
                          style={styles.takeBtn}
                          onPress={() => handleConfirmTake(medicine, time)}
                          activeOpacity={0.8}
                        >
                          <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
                          <Text style={styles.takeBtnText}>Tomei (Baixar)</Text>
                        </TouchableOpacity>

                        {!isSkipped && (
                          <TouchableOpacity
                            style={styles.skipBtn}
                            onPress={() => onSkipDose(medicine, time, selectedDate)}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.skipBtnText}>Pular</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    ) : (
                      <TouchableOpacity
                        style={styles.undoBtn}
                        onPress={() => onUndoDose(medicine, time, selectedDate)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="undo" size={16} color="#64748B" />
                        <Text style={styles.undoBtnText}>Desfazer (Devolver ao estoque)</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  dateSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  dateChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  dateChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  dateChipLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  dateChipLabelActive: {
    color: '#FFFFFF',
  },
  dateChipSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  dateChipSubActive: {
    color: '#E0F2FE',
  },
  progressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  progressSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  progressBadge: {
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  progressBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284C7',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 14,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 18,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
  doseList: {
    gap: 14,
  },
  doseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  doseCardTaken: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    opacity: 0.88,
  },
  doseCardSkipped: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  colorStrip: {
    width: 6,
  },
  cardMain: {
    flex: 1,
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  timeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginLeft: 6,
  },
  timeTextTaken: {
    color: '#059669',
  },
  statusBadgeTaken: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeTakenText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    marginLeft: 4,
  },
  statusBadgeSkipped: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeSkippedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginLeft: 4,
  },
  statusBadgePending: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgePendingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
    marginLeft: 4,
  },
  medInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  medIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  medDetails: {
    flex: 1,
  },
  medName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  susTag: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  susTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  cycleTag: {
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cycleTagText: {
    color: '#6D28D9',
    fontSize: 10,
    fontWeight: '700',
  },
  textMuted: {
    color: '#475569',
  },
  medDosage: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  medInstructions: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
    backgroundColor: '#F8FAFC',
    padding: 4,
    borderRadius: 6,
  },
  stockNoticeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 8,
  },
  stockLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stockNoticeText: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 6,
    fontWeight: '500',
  },
  stockNoticeTextDanger: {
    color: '#DC2626',
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  takeBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 10,
  },
  takeBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 4,
  },
  skipBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 10,
  },
  skipBtnText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 13,
  },
  undoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    borderRadius: 10,
  },
  undoBtnText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 12,
    marginLeft: 6,
  },
});
