import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Appointment, AppointmentType } from '../types';

interface AgendaViewProps {
  appointments: Appointment[];
  onOpenAddModal: () => void;
  onEditAppointment: (app: Appointment) => void;
  onDeleteAppointment: (id: string) => void;
  onToggleCompleted: (id: string) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  appointments,
  onOpenAddModal,
  onEditAppointment,
  onDeleteAppointment,
  onToggleCompleted,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'consultation' | 'exam' | 'completed'>('all');

  const filtered = appointments.filter(a => {
    if (filterType === 'consultation') return a.type === 'consultation' && !a.completed;
    if (filterType === 'exam') return a.type === 'exam' && !a.completed;
    if (filterType === 'completed') return a.completed;
    return !a.completed;
  });

  // Ordena por data e hora cronologicamente
  filtered.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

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
    Alert.alert(
      'Excluir Agendamento',
      `Deseja remover "${app.title}" da sua agenda?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => onDeleteAppointment(app.id) },
      ]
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
              Receba lembretes automáticos 24h e 2h antes de cada consulta médica ou exame.
            </Text>
          </View>
        </View>

        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="calendar-blank-outline" size={54} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>
              {filterType === 'completed'
                ? 'Nenhum agendamento concluído'
                : 'Nenhum agendamento pendente'}
            </Text>
            <Text style={styles.emptyDesc}>
              Cadastre suas consultas com médicos e exames laboratoriais para não perder prazos e
              orientações de preparo.
            </Text>
            <TouchableOpacity style={styles.emptyAddBtn} onPress={onOpenAddModal}>
              <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
              <Text style={styles.emptyAddBtnText}>Agendar Consulta ou Exame</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map(app => {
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
                    >
                      <MaterialCommunityIcons name="pencil-outline" size={16} color="#334155" />
                      <Text style={styles.editBtnText}>Editar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => confirmDelete(app)}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={16} color="#EF4444" />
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  filterChip: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: '#0284C7',
  },
  filterChipText: {
    fontSize: 12,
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
  },
  editBtnText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  deleteBtn: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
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
  },
  fabText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
});
