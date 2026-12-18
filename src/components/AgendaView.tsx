import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Appointment, Medicine } from '../types';
import {
  getTodayDateString,
  getNextMedicineOccurrences,
  resolveMedicineFrequency,
  getFrequencyLabel,
} from '../utils/helpers';
import { confirmPlatformAction } from '../utils/platformAlert';

interface AgendaViewProps {
  appointments: Appointment[];
  medicines?: Medicine[];
  onOpenAddModal: () => void;
  onEditAppointment: (app: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  onToggleCompleted: (id: string) => void;
}

interface AgendaMedicineOccurrence {
  kind: 'medicine';
  id: string;
  medicine: Medicine;
  date: string;
  time: string;
}

interface AgendaAppointmentItem {
  kind: 'appointment';
  id: string;
  appointment: Appointment;
  date: string;
  time: string;
}

type AgendaTimelineItem = AgendaAppointmentItem | AgendaMedicineOccurrence;

export const AgendaView: React.FC<AgendaViewProps> = ({
  appointments,
  medicines = [],
  onOpenAddModal,
  onEditAppointment,
  onDeleteAppointment,
  onToggleCompleted,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'consultation' | 'exam' | 'medicines' | 'completed'>('all');

  const todayStr = getTodayDateString();

  // Gera ocorrências futuras para medicamentos de ciclo periódico (semanal, mensal, trimestral)
  const periodicMedicineEvents: AgendaMedicineOccurrence[] = [];
  medicines
    .filter(m => {
      if (!m.active) return false;
      const freq = resolveMedicineFrequency(m);
      return freq === 'weekly' || freq === 'monthly' || freq === 'quarterly';
    })
    .forEach(med => {
      const nextDates = getNextMedicineOccurrences(med, 3, todayStr);
      const time = (med.schedules && med.schedules[0]) || '08:00';
      nextDates.forEach(dateStr => {
        periodicMedicineEvents.push({
          kind: 'medicine',
          id: `med-occ-${med.id}-${dateStr}-${time}`,
          medicine: med,
          date: dateStr,
          time,
        });
      });
    });

  // Constrói a lista filtrada
  const timelineItems: AgendaTimelineItem[] = [];

  if (filterType === 'medicines') {
    timelineItems.push(...periodicMedicineEvents);
  } else if (filterType === 'completed') {
    appointments
      .filter(a => a.completed)
      .forEach(a =>
        timelineItems.push({
          kind: 'appointment',
          id: a.id,
          appointment: a,
          date: a.date,
          time: a.time,
        })
      );
  } else {
    appointments
      .filter(a => {
        if (a.completed) return false;
        if (filterType === 'consultation') return a.type === 'consultation';
        if (filterType === 'exam') return a.type === 'exam';
        return true;
      })
      .forEach(a =>
        timelineItems.push({
          kind: 'appointment',
          id: a.id,
          appointment: a,
          date: a.date,
          time: a.time,
        })
      );

    if (filterType === 'all') {
      timelineItems.push(...periodicMedicineEvents);
    }
  }

  // Ordena cronologicamente por data e horário
  timelineItems.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const calculateDaysUntil = (dateStr: string): { label: string; isToday: boolean; isTomorrow: boolean } => {
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      const target = new Date(y, m - 1, d);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      target.setHours(0, 0, 0, 0);

      const diffTime = target.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 0) return { label: 'Hoje!', isToday: true, isTomorrow: false };
      if (diffDays === 1) return { label: 'Amanhã', isToday: false, isTomorrow: true };
      if (diffDays < 0) return { label: `Passou (${Math.abs(diffDays)}d atrás)`, isToday: false, isTomorrow: false };
      return { label: `Em ${diffDays} dias`, isToday: false, isTomorrow: false };
    } catch {
      return { label: dateStr, isToday: false, isTomorrow: false };
    }
  };

  const confirmDelete = (app: Appointment) => {
    confirmPlatformAction(
      'Excluir Agendamento',
      `Deseja realmente remover "${app.title}" da sua agenda?`,
      () => onDeleteAppointment(app.id),
      'Excluir',
      true
    );
  };

  return (
    <View style={styles.container}>
      {/* Filtros da Agenda */}
      <View style={styles.filterBar}>
        {[
          { id: 'all', label: 'Próximos' },
          { id: 'consultation', label: 'Consultas' },
          { id: 'exam', label: 'Exames' },
          { id: 'medicines', label: 'Ciclos' },
          { id: 'completed', label: 'Histórico' },
        ].map(item => (
          <TouchableOpacity
            key={item.id}
            style={[styles.filterChip, filterType === item.id && styles.filterChipActive]}
            onPress={() => setFilterType(item.id as any)}
          >
            <Text
              style={[
                styles.filterChipText,
                filterType === item.id && styles.filterChipTextActive,
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Banner Informativo */}
        <View style={styles.infoBanner}>
          <MaterialCommunityIcons name="calendar-clock-outline" size={24} color="#7C3AED" />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.infoBannerTitle}>Agenda de Saúde Integrada</Text>
            <Text style={styles.infoBannerDesc}>
              Acompanhe consultas, exames e as próximas datas de doses semanais, mensais ou trimestrais.
            </Text>
          </View>
        </View>

        {timelineItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="calendar-blank-outline" size={54} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>
              {filterType === 'completed'
                ? 'Nenhum agendamento concluído'
                : filterType === 'medicines'
                ? 'Nenhuma dose periódica programada'
                : 'Nenhum agendamento pendente'}
            </Text>
            <Text style={styles.emptyDesc}>
              {filterType === 'medicines'
                ? 'Medicamentos cadastrados com frequência semanal, mensal ou a cada 3 meses aparecem automaticamente aqui nas datas do ciclo.'
                : 'Cadastre suas consultas com médicos e exames laboratoriais para não perder prazos e orientações de preparo.'}
            </Text>
            {filterType !== 'medicines' && (
              <TouchableOpacity style={styles.emptyAddBtn} onPress={onOpenAddModal}>
                <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
                <Text style={styles.emptyAddBtnText}>Agendar Consulta ou Exame</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          timelineItems.map(item => {
            if (item.kind === 'medicine') {
              const { medicine, date, time } = item;
              const countdown = calculateDaysUntil(date);

              return (
                <View key={item.id} style={styles.appCard}>
                  <View style={[styles.typeStrip, { backgroundColor: medicine.color || '#059669' }]} />

                  <View style={styles.cardContent}>
                    <View style={styles.cardTopRow}>
                      <View style={styles.badgeTypeWrap}>
                        <View style={[styles.typeBadge, { backgroundColor: '#ECFDF5' }]}>
                          <MaterialCommunityIcons name="pill" size={14} color="#059669" />
                          <Text style={[styles.typeBadgeText, { color: '#059669' }]}>
                            {getFrequencyLabel(medicine)}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.countdownBadge,
                            countdown.isToday && styles.badgeToday,
                            countdown.isTomorrow && styles.badgeTomorrow,
                          ]}
                        >
                          <Text
                            style={[
                              styles.countdownText,
                              (countdown.isToday || countdown.isTomorrow) && styles.countdownTextHighlight,
                            ]}
                          >
                            {countdown.label}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <Text style={styles.appTitle}>
                      {medicine.name} ({medicine.dosage})
                    </Text>
                    <Text style={styles.appDoctor}>
                      Dose: {medicine.doseQuantity || 1} {medicine.unit} • Estoque atual: {medicine.currentStock} {medicine.unit}
                    </Text>

                    <View style={styles.detailsBox}>
                      <View style={styles.detailRow}>
                        <MaterialCommunityIcons name="calendar-sync" size={15} color="#059669" />
                        <Text style={styles.detailText}>
                          Data do ciclo: {date.split('-').reverse().join('/')} às {time}
                        </Text>
                      </View>
                      {medicine.instructions ? (
                        <View style={styles.detailRow}>
                          <MaterialCommunityIcons name="information-outline" size={15} color="#64748B" />
                          <Text style={styles.detailText} numberOfLines={2}>
                            {medicine.instructions}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            }

            const app = item.appointment;
            const isConsultation = app.type === 'consultation';
            const countdown = calculateDaysUntil(app.date);

            return (
              <View
                key={app.id}
                style={[styles.appCard, app.completed && styles.appCardCompleted]}
              >
                {/* Linha de Destaque por Tipo */}
                <View
                  style={[
                    styles.typeStrip,
                    { backgroundColor: isConsultation ? '#0284C7' : '#7C3AED' },
                  ]}
                />

                <View style={styles.cardContent}>
                  {/* Header do Card */}
                  <View style={styles.cardTopRow}>
                    <View style={styles.badgeTypeWrap}>
                      <View
                        style={[
                          styles.typeBadge,
                          { backgroundColor: isConsultation ? '#E0F2FE' : '#EDE9FE' },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={isConsultation ? 'doctor' : 'clipboard-pulse-outline'}
                          size={14}
                          color={isConsultation ? '#0284C7' : '#7C3AED'}
                        />
                        <Text
                          style={[
                            styles.typeBadgeText,
                            { color: isConsultation ? '#0284C7' : '#7C3AED' },
                          ]}
                        >
                          {isConsultation ? 'Consulta' : 'Exame'}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.countdownBadge,
                          countdown.isToday && styles.badgeToday,
                          countdown.isTomorrow && styles.badgeTomorrow,
                        ]}
                      >
                        <Text
                          style={[
                            styles.countdownText,
                            (countdown.isToday || countdown.isTomorrow) && styles.countdownTextHighlight,
                          ]}
                        >
                          {countdown.label}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[styles.checkBtn, app.completed && styles.checkBtnDone]}
                      onPress={() => onToggleCompleted(app.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <MaterialCommunityIcons
                        name={app.completed ? 'check-circle' : 'circle-outline'}
                        size={22}
                        color={app.completed ? '#059669' : '#94A3B8'}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Título e Especialista */}
                  <Text style={[styles.appTitle, app.completed && styles.textCompleted]}>
                    {app.title}
                  </Text>
                  {app.doctorOrSpecialist ? (
                    <Text style={styles.appDoctor}>Médico(a): {app.doctorOrSpecialist}</Text>
                  ) : null}

                  {/* Data, Horário e Local */}
                  <View style={styles.detailsBox}>
                    <View style={styles.detailRow}>
                      <MaterialCommunityIcons name="clock-outline" size={15} color="#0284C7" />
                      <Text style={styles.detailText}>
                        {app.date.split('-').reverse().join('/')} às {app.time}
                      </Text>
                    </View>

                    <View style={styles.detailRow}>
                      <MaterialCommunityIcons name="map-marker-outline" size={15} color="#64748B" />
                      <Text style={styles.detailText} numberOfLines={1}>
                        {app.location}
                      </Text>
                    </View>
                  </View>

                  {/* Observações de Preparo */}
                  {app.prepNotes ? (
                    <View style={styles.prepNotesCard}>
                      <MaterialCommunityIcons name="information-variant" size={14} color="#D97706" />
                      <Text style={styles.prepNotesText}>
                        <Text style={{ fontWeight: '700' }}>Preparo: </Text>
                        {app.prepNotes}
                      </Text>
                    </View>
                  ) : null}

                  {/* Ações */}
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => onEditAppointment(app)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="pencil-outline" size={16} color="#334155" />
                      <Text style={styles.editBtnText}>Editar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => confirmDelete(app)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      activeOpacity={0.7}
                      accessibilityLabel={`Excluir ${app.title}`}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* FAB (+) */}
      <TouchableOpacity style={styles.fab} onPress={onOpenAddModal} activeOpacity={0.85}>
        <MaterialCommunityIcons name="plus" size={26} color="#FFFFFF" />
        <Text style={styles.fabText}>Novo Agendamento</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 6,
  },
  filterChip: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  filterChipActive: {
    backgroundColor: '#0284C7',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 14,
    padding: 12,
  },
  infoBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5B21B6',
  },
  infoBannerDesc: {
    fontSize: 11,
    color: '#6D28D9',
    marginTop: 2,
    lineHeight: 15,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 14,
    gap: 6,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  appCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  appCardCompleted: {
    opacity: 0.65,
    backgroundColor: '#F8FAFC',
  },
  typeStrip: {
    width: 6,
  },
  cardContent: {
    flex: 1,
    padding: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgeTypeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  countdownBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeToday: {
    backgroundColor: '#FEE2E2',
  },
  badgeTomorrow: {
    backgroundColor: '#FEF3C7',
  },
  countdownText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  countdownTextHighlight: {
    color: '#DC2626',
  },
  checkBtn: {
    padding: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  checkBtnDone: {
    opacity: 0.9,
  },
  appTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  textCompleted: {
    textDecorationLine: 'line-through',
    color: '#64748B',
  },
  appDoctor: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  detailsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  prepNotesCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 8,
    padding: 8,
    marginTop: 10,
    gap: 6,
  },
  prepNotesText: {
    flex: 1,
    fontSize: 11,
    color: '#92400E',
    lineHeight: 15,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  editBtnText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  deleteBtn: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    elevation: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 30,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 20,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  fabText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
});
