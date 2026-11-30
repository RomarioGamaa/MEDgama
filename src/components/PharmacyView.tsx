import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Medicine, MedicineOrigin } from '../types';
import { calculateDaysRemaining } from '../utils/helpers';

interface PharmacyViewProps {
  medicines: Medicine[];
  onOpenAddMedicine: () => void;
  onEditMedicine: (medicine: Medicine) => void;
  onOpenRestock: (medicine: Medicine, isSusDispense?: boolean) => void;
}

export const PharmacyView: React.FC<PharmacyViewProps> = ({
  medicines,
  onOpenAddMedicine,
  onEditMedicine,
  onOpenRestock,
}) => {
  const [filterOrigin, setFilterOrigin] = useState<'all' | 'sus' | 'popular' | 'critical'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Medicamentos em tratamento contínuo ou com origem SUS/Popular
  const continuousMeds = medicines.filter(m => {
    if (m.isContinuousTreatment || m.origin === 'sus' || m.origin === 'popular') return true;
    return true; // Exibe todos para permitir marcar como contínuo
  });

  const filtered = continuousMeds.filter(m => {
    const matchName = m.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchName) return false;

    if (filterOrigin === 'sus') return m.origin === 'sus';
    if (filterOrigin === 'popular') return m.origin === 'popular';
    if (filterOrigin === 'critical') {
      const days = calculateDaysRemaining(m).days;
      return days !== null && days <= 7;
    }
    return true;
  });

  // Estatísticas do topo
  const susCount = medicines.filter(m => m.origin === 'sus').length;
  const popularCount = medicines.filter(m => m.origin === 'popular').length;
  const criticalCount = medicines.filter(m => {
    const days = calculateDaysRemaining(m).days;
    return days !== null && days <= 7;
  }).length;

  const calculateStockEndDate = (medicine: Medicine): string => {
    const daysInfo = calculateDaysRemaining(medicine);
    if (daysInfo.days === null || daysInfo.days <= 0) return 'Esgotado';

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + daysInfo.days);
    const day = String(targetDate.getDate()).padStart(2, '0');
    const month = String(targetDate.getMonth() + 1).padStart(2, '0');
    const year = targetDate.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const calculateDaysUntilNextDispense = (nextDispenseDateStr?: string): number | null => {
    if (!nextDispenseDateStr) return null;
    try {
      const [y, m, d] = nextDispenseDateStr.split('-').map(Number);
      const target = new Date(y, m - 1, d);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      target.setHours(0, 0, 0, 0);
      const diffTime = target.getTime() - today.getTime();
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch {
      return null;
    }
  };

  const getOriginBadge = (origin?: MedicineOrigin) => {
    switch (origin) {
      case 'sus':
        return { label: 'Farmácia SUS', color: '#0284C7', bg: '#E0F2FE' };
      case 'popular':
        return { label: 'Farmácia Popular', color: '#D97706', bg: '#FEF3C7' };
      default:
        return { label: 'Particular', color: '#64748B', bg: '#F1F5F9' };
    }
  };

  return (
    <View style={styles.container}>
      {/* Search Header */}
      <View style={styles.searchHeader}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar no controle de farmácia..."
            placeholderTextColor="#94A3B8"
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
        </View>

        {/* Filtros de Farmácia */}
        <View style={styles.filtersRow}>
          <TouchableOpacity
            style={[styles.filterChip, filterOrigin === 'all' && styles.filterChipActive]}
            onPress={() => setFilterOrigin('all')}
          >
            <Text style={[styles.filterChipText, filterOrigin === 'all' && styles.filterChipTextActive]}>
              Todos ({continuousMeds.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filterOrigin === 'sus' && styles.filterChipActive]}
            onPress={() => setFilterOrigin('sus')}
          >
            <Text style={[styles.filterChipText, filterOrigin === 'sus' && styles.filterChipTextActive]}>
              SUS ({susCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filterOrigin === 'popular' && styles.filterChipActive]}
            onPress={() => setFilterOrigin('popular')}
          >
            <Text style={[styles.filterChipText, filterOrigin === 'popular' && styles.filterChipTextActive]}>
              Popular ({popularCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, filterOrigin === 'critical' && styles.filterChipDangerActive]}
            onPress={() => setFilterOrigin('critical')}
          >
            <Text
              style={[
                styles.filterChipText,
                filterOrigin === 'critical' ? styles.filterChipTextActive : { color: '#DC2626' },
              ]}
            >
              Urgentes ({criticalCount})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Banner Informativo SUS e Tratamento Contínuo */}
        <View style={styles.infoCard}>
          <View style={styles.infoIconBox}>
            <MaterialCommunityIcons name="hospital-box-outline" size={26} color="#0284C7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Farmácia & Tratamentos Contínuos</Text>
            <Text style={styles.infoDesc}>
              Monitore ciclos de retirada (30, 60 ou 90 dias) para diabetes, hipertensão, PrEP e
              medicamentos do SUS.
            </Text>
          </View>
        </View>

        {/* Lista de Medicamentos */}
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="medical-bag" size={48} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>Nenhum medicamento encontrado</Text>
            <Text style={styles.emptyDesc}>
              Cadastre seus medicamentos e marque a opção de "Tratamento Contínuo" para controlar
              retiradas na farmácia.
            </Text>
            <TouchableOpacity style={styles.emptyAddBtn} onPress={onOpenAddMedicine}>
              <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
              <Text style={styles.emptyAddBtnText}>Cadastrar Medicamento</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filtered.map(med => {
            const daysInfo = calculateDaysRemaining(med);
            const endDateStr = calculateStockEndDate(med);
            const daysToNextDispense = calculateDaysUntilNextDispense(med.nextDispenseDate);
            const badge = getOriginBadge(med.origin);
            const isStockCritical = daysInfo.days !== null && daysInfo.days <= med.minStockAlert;

            return (
              <View key={med.id} style={styles.medCard}>
                {/* Topo do Card */}
                <View style={styles.cardHeader}>
                  <View style={styles.medTitleWrap}>
                    <Text style={styles.medName}>{med.name}</Text>
                    <Text style={styles.medDosage}>
                      {med.dosage} • {med.doseQuantity || 1} {med.unit} por dose
                    </Text>
                  </View>

                  <View style={[styles.originBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.originBadgeText, { color: badge.color }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                {/* Previsão de Estoque e Quando Vai Acabar */}
                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Estoque Atual</Text>
                    <Text style={[styles.statValue, isStockCritical && styles.statValueDanger]}>
                      {med.currentStock} {med.unit}
                    </Text>
                    <Text style={styles.statSub}>{daysInfo.label}</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statBox}>
                    <Text style={styles.statLabel}>Previsão de Término</Text>
                    <Text style={styles.statValue}>{endDateStr}</Text>
                    <Text style={styles.statSub}>
                      {daysInfo.days !== null ? `${daysInfo.days} dias de uso` : 'Sem agendamento'}
                    </Text>
                  </View>
                </View>

                {/* Ciclo de Retirada no SUS */}
                {med.isContinuousTreatment || med.origin === 'sus' || med.origin === 'popular' ? (
                  <View style={styles.susCycleCard}>
                    <View style={styles.susCycleHeader}>
                      <MaterialCommunityIcons name="calendar-clock" size={16} color="#0284C7" />
                      <Text style={styles.susCycleTitle}>
                        Ciclo de Retirada: a cada {med.dispenseCycleDays || 30} dias
                      </Text>
                    </View>

                    <View style={styles.susCycleDates}>
                      <Text style={styles.susCycleDateText}>
                        Última retirada:{' '}
                        <Text style={styles.susBold}>
                          {med.lastDispensedDate ? med.lastDispensedDate.split('-').reverse().join('/') : 'Não informada'}
                        </Text>
                      </Text>

                      <Text style={styles.susCycleDateText}>
                        Próxima retirada permitida:{' '}
                        <Text style={[styles.susBold, { color: '#0284C7' }]}>
                          {med.nextDispenseDate ? med.nextDispenseDate.split('-').reverse().join('/') : 'A definir'}
                        </Text>
                      </Text>
                    </View>

                    {daysToNextDispense !== null && (
                      <View
                        style={[
                          styles.dispenseAlertBadge,
                          daysToNextDispense <= 5 ? styles.alertNow : styles.alertWaiting,
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={daysToNextDispense <= 0 ? 'check-circle' : 'information-outline'}
                          size={14}
                          color={daysToNextDispense <= 5 ? '#059669' : '#0369A1'}
                        />
                        <Text
                          style={[
                            styles.dispenseAlertText,
                            daysToNextDispense <= 5 ? styles.textNow : styles.textWaiting,
                          ]}
                        >
                          {daysToNextDispense <= 0
                            ? 'Retirada já disponível na farmácia/UBS!'
                            : `Faltam ${daysToNextDispense} dias para poder retirar nova cota`}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : null}

                {/* Botões de Ação */}
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.retirarBtn}
                    onPress={() => onOpenRestock(med, true)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="hospital-box" size={16} color="#FFFFFF" />
                    <Text style={styles.retirarBtnText}>Registrar Retirada / Cota</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => onEditMedicine(med)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="pencil-outline" size={16} color="#334155" />
                    <Text style={styles.editBtnText}>Configurar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 80 }} />
      </ScrollView>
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
    gap: 6,
    flexWrap: 'wrap',
  },
  filterChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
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
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  infoIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0369A1',
  },
  infoDesc: {
    fontSize: 11,
    color: '#0284C7',
    marginTop: 2,
    lineHeight: 15,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 10,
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  medTitleWrap: {
    flex: 1,
  },
  medName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  medDosage: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  originBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 8,
  },
  originBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E2E8F0',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  statValueDanger: {
    color: '#DC2626',
  },
  statSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  susCycleCard: {
    backgroundColor: '#F0F9FF',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  susCycleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  susCycleTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
  },
  susCycleDates: {
    gap: 2,
  },
  susCycleDateText: {
    fontSize: 11,
    color: '#475569',
  },
  susBold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  dispenseAlertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: 8,
    marginTop: 8,
    gap: 6,
  },
  alertNow: {
    backgroundColor: '#D1FAE5',
  },
  alertWaiting: {
    backgroundColor: '#E0F2FE',
  },
  dispenseAlertText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textNow: {
    color: '#059669',
  },
  textWaiting: {
    color: '#0369A1',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  retirarBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 9,
    borderRadius: 8,
    gap: 6,
  },
  retirarBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 9,
    borderRadius: 8,
    gap: 4,
  },
  editBtnText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 13,
  },
});
