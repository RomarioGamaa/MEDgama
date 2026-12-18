import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Medicine } from '../types';
import { MEDICINE_TYPES, calculateDaysRemaining, getFrequencyLabel } from '../utils/helpers';
import { confirmPlatformAction } from '../utils/platformAlert';

interface MedicineListProps {
  medicines: Medicine[];
  onOpenAddModal: () => void;
  onEditMedicine: (medicine: Medicine) => void;
  onDeleteMedicine: (id: string) => void;
  onOpenRestock: (medicine: Medicine) => void;
}

export const MedicineList: React.FC<MedicineListProps> = ({
  medicines,
  onOpenAddModal,
  onEditMedicine,
  onDeleteMedicine,
  onOpenRestock,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low_stock' | 'active'>('all');

  const filtered = medicines.filter(m => {
    const matchName = m.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchName) return false;

    if (filterMode === 'low_stock') {
      return m.currentStock <= m.minStockAlert;
    }
    if (filterMode === 'active') {
      return m.active;
    }
    return true;
  });

  const getIconForType = (type: string) => {
    const found = MEDICINE_TYPES.find(t => t.type === type);
    return (found?.icon || 'pill') as any;
  };

  const confirmDelete = (med: Medicine) => {
    confirmPlatformAction(
      'Excluir Medicamento',
      `Deseja realmente excluir "${med.name}"? O histórico de movimentações anteriores será mantido.`,
      () => onDeleteMedicine(med.id),
      'Excluir',
      true
    );
  };

  return (
    <View style={styles.container}>
      {/* Barra de Pesquisa e Filtros */}
      <View style={styles.searchHeader}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar medicamento no MedGama..."
            placeholderTextColor="#94A3B8"
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity onPress={() => setSearchTerm('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filtersRow}>
          <TouchableOpacity
            style={[styles.filterChip, filterMode === 'all' && styles.filterChipActive]}
            onPress={() => setFilterMode('all')}
          >
            <Text
              style={[
                styles.filterChipText,
                filterMode === 'all' && styles.filterChipTextActive,
              ]}
            >
              Todos ({medicines.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterChip,
              filterMode === 'low_stock' && styles.filterChipDangerActive,
            ]}
            onPress={() => setFilterMode('low_stock')}
          >
            <MaterialCommunityIcons
              name="alert-outline"
              size={14}
              color={filterMode === 'low_stock' ? '#FFFFFF' : '#DC2626'}
            />
            <Text
              style={[
                styles.filterChipText,
                filterMode === 'low_stock'
                  ? styles.filterChipTextActive
                  : { color: '#DC2626' },
              ]}
            >
              Estoque Baixo
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filterMode === 'active' && styles.filterChipActive]}
            onPress={() => setFilterMode('active')}
          >
            <Text
              style={[
                styles.filterChipText,
                filterMode === 'active' && styles.filterChipTextActive,
              ]}
            >
              Ativos
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Lista de Medicamentos */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {filtered.length === 0 ? (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons name="archive-outline" size={54} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>Nenhum medicamento encontrado</Text>
            <Text style={styles.emptyDesc}>
              {searchTerm
                ? 'Tente buscar por outro termo ou limpe o filtro.'
                : 'Cadastre seus medicamentos para controlar estoque e reposições.'}
            </Text>
          </View>
        ) : (
          filtered.map(med => {
            const isLow = med.currentStock <= med.minStockAlert;
            const daysInfo = calculateDaysRemaining(med);
            const safeMax = Math.max(med.currentStock, med.minStockAlert * 3, 30);
            const stockPercent = Math.min(100, Math.round((med.currentStock / safeMax) * 100));

            return (
              <View key={med.id} style={styles.medCard}>
                <View style={styles.cardTop}>
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: `${med.color || '#0284C7'}20` },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={getIconForType(med.type)}
                      size={24}
                      color={med.color || '#0284C7'}
                    />
                  </View>

                  <View style={styles.medMain}>
                    <View style={styles.nameRow}>
                      <Text style={styles.medName}>{med.name}</Text>
                      {isLow && (
                        <View style={styles.lowBadge}>
                          <Text style={styles.lowBadgeText}>ESTOQUE BAIXO</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.medDosage}>
                      {med.dosage} • {med.unit}
                    </Text>
                  </View>
                </View>

                {/* Seção de Estoque */}
                <View style={styles.stockSection}>
                  <View style={styles.stockDetailsRow}>
                    <View>
                      <Text style={styles.stockLabel}>Estoque Atual:</Text>
                      <Text
                        style={[
                          styles.stockNumber,
                          isLow ? styles.stockNumberDanger : styles.stockNumberGood,
                        ]}
                      >
                        {med.currentStock}{' '}
                        <Text style={styles.stockUnit}>{med.unit}</Text>
                      </Text>
                    </View>

                    <View style={styles.daysInfoWrap}>
                      <MaterialCommunityIcons
                        name={isLow ? 'clock-alert-outline' : 'calendar-clock'}
                        size={14}
                        color={isLow ? '#DC2626' : '#64748B'}
                      />
                      <Text
                        style={[
                          styles.daysInfoText,
                          isLow && styles.daysInfoTextDanger,
                        ]}
                      >
                        {daysInfo.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stockBarTrack}>
                    <View
                      style={[
                        styles.stockBarFill,
                        {
                          width: `${Math.max(6, stockPercent)}%`,
                          backgroundColor:
                            med.currentStock <= 0
                              ? '#94A3B8'
                              : isLow
                              ? '#EF4444'
                              : '#10B981',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.minAlertText}>
                    Alerta ativado ao atingir {med.minStockAlert} {med.unit}
                  </Text>
                </View>

                {/* Horários e Frequência */}
                {med.schedules && med.schedules.length > 0 && (
                  <View style={styles.schedulesWrap}>
                    <Text style={styles.schedulesLabel}>
                      Lembretes ({getFrequencyLabel(med)}):
                    </Text>
                    <View style={styles.schedulesRow}>
                      {med.schedules.map(t => (
                        <View key={t} style={styles.timeBadge}>
                          <MaterialCommunityIcons name="bell-outline" size={12} color="#0284C7" />
                          <Text style={styles.timeBadgeText}>{t}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {med.instructions ? (
                  <Text style={styles.instructionText} numberOfLines={1}>
                    💡 {med.instructions}
                  </Text>
                ) : null}

                {/* Ações */}
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.restockActionBtn}
                    onPress={() => onOpenRestock(med)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
                    <Text style={styles.restockActionBtnText}>Repor Estoque</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.editActionBtn}
                    onPress={() => onEditMedicine(med)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="pencil-outline" size={16} color="#334155" />
                    <Text style={styles.editActionBtnText}>Editar</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteActionBtn}
                    onPress={() => confirmDelete(med)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.7}
                    accessibilityLabel={`Excluir ${med.name}`}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* FAB (+) */}
      <TouchableOpacity
        style={styles.fab}
        onPress={onOpenAddModal}
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons name="plus" size={26} color="#FFFFFF" />
        <Text style={styles.fabText}>Novo Medicamento</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  searchHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#0F172A',
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  filterChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  filterChipDangerActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: 32,
    borderRadius: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  medCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  medMain: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  medName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  lowBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  lowBadgeText: {
    color: '#DC2626',
    fontSize: 9,
    fontWeight: '800',
  },
  medDosage: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  stockSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  stockDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  stockLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  stockNumber: {
    fontSize: 20,
    fontWeight: '800',
  },
  stockNumberGood: {
    color: '#0F172A',
  },
  stockNumberDanger: {
    color: '#DC2626',
  },
  stockUnit: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  daysInfoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  daysInfoText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
    marginLeft: 4,
  },
  daysInfoTextDanger: {
    color: '#DC2626',
    fontWeight: '700',
  },
  stockBarTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  stockBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  minAlertText: {
    fontSize: 10,
    color: '#94A3B8',
  },
  schedulesWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  schedulesLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginRight: 6,
  },
  schedulesRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 4,
  },
  timeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0284C7',
  },
  instructionText: {
    fontSize: 11,
    color: '#475569',
    marginBottom: 10,
    fontStyle: 'italic',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  restockActionBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 8,
    borderRadius: 8,
  },
  restockActionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 4,
  },
  editActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 8,
    borderRadius: 8,
  },
  editActionBtnText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 13,
    marginLeft: 4,
  },
  deleteActionBtn: {
    width: 40,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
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
