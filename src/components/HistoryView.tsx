import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StockLog, DoseRecord, Medicine } from '../types';

interface HistoryViewProps {
  stockLogs: StockLog[];
  doseRecords: DoseRecord[];
  medicines: Medicine[];
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  stockLogs,
  doseRecords,
  medicines,
}) => {
  const [tab, setTab] = useState<'stock' | 'adherence'>('stock');

  const totalRecorded = doseRecords.length;
  const takenRecords = doseRecords.filter(r => r.status === 'taken');
  const skippedRecords = doseRecords.filter(r => r.status === 'skipped');
  const adherenceRate =
    totalRecorded > 0 ? Math.round((takenRecords.length / totalRecorded) * 100) : 100;

  const formatTimestamp = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${day}/${month} às ${hours}:${minutes}`;
    } catch {
      return isoStr;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabHeader}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'stock' && styles.tabBtnActive]}
          onPress={() => setTab('stock')}
        >
          <MaterialCommunityIcons
            name="clipboard-list-outline"
            size={18}
            color={tab === 'stock' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabBtnText, tab === 'stock' && styles.tabBtnTextActive]}>
            Extrato de Estoque
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, tab === 'adherence' && styles.tabBtnActive]}
          onPress={() => setTab('adherence')}
        >
          <MaterialCommunityIcons
            name="chart-arc"
            size={18}
            color={tab === 'adherence' ? '#0284C7' : '#64748B'}
          />
          <Text style={[styles.tabBtnText, tab === 'adherence' && styles.tabBtnTextActive]}>
            Adesão & Doses
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {tab === 'stock' ? (
          <View>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Últimas Movimentações de Estoque</Text>
              <Text style={styles.sectionSubtitle}>
                Auditoria de baixas automáticas por dose tomada e reposições
              </Text>
            </View>

            {stockLogs.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="history" size={48} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>Nenhuma movimentação registrada</Text>
                <Text style={styles.emptyDesc}>
                  Ao tomar medicamentos ou realizar reposições, os registros auditados aparecerão aqui.
                </Text>
              </View>
            ) : (
              <View style={styles.logsList}>
                {stockLogs.map(log => {
                  const isPositive = log.quantityChange > 0;
                  return (
                    <View key={log.id} style={styles.logCard}>
                      <View
                        style={[
                          styles.logIconBox,
                          { backgroundColor: isPositive ? '#ECFDF5' : '#FEF2F2' },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={isPositive ? 'arrow-bottom-left' : 'arrow-top-right'}
                          size={20}
                          color={isPositive ? '#059669' : '#DC2626'}
                        />
                      </View>

                      <View style={styles.logDetails}>
                        <View style={styles.logTopLine}>
                          <Text style={styles.logMedName}>{log.medicineName}</Text>
                          <Text
                            style={[
                              styles.logChange,
                              isPositive ? styles.logChangePositive : styles.logChangeNegative,
                            ]}
                          >
                            {isPositive ? `+${log.quantityChange}` : log.quantityChange}
                          </Text>
                        </View>

                        <Text style={styles.logNote}>{log.note || 'Movimentação de estoque'}</Text>

                        <View style={styles.logFooter}>
                          <Text style={styles.logTime}>{formatTimestamp(log.timestamp)}</Text>
                          <Text style={styles.logBalance}>
                            Saldo: {log.balanceAfter} unidades
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          <View>
            <View style={styles.adherenceCard}>
              <View style={styles.adherenceCircle}>
                <Text style={styles.adherenceRateText}>{adherenceRate}%</Text>
                <Text style={styles.adherenceLabel}>Adesão</Text>
              </View>

              <View style={styles.adherenceStats}>
                <View style={styles.statRow}>
                  <View style={[styles.statDot, { backgroundColor: '#10B981' }]} />
                  <Text style={styles.statLabel}>Doses tomadas:</Text>
                  <Text style={styles.statVal}>{takenRecords.length}</Text>
                </View>

                <View style={styles.statRow}>
                  <View style={[styles.statDot, { backgroundColor: '#64748B' }]} />
                  <Text style={styles.statLabel}>Doses puladas:</Text>
                  <Text style={styles.statVal}>{skippedRecords.length}</Text>
                </View>

                <View style={styles.statRow}>
                  <View style={[styles.statDot, { backgroundColor: '#0284C7' }]} />
                  <Text style={styles.statLabel}>Total de registros:</Text>
                  <Text style={styles.statVal}>{totalRecorded}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Histórico de Doses Tomadas</Text>
            {takenRecords.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="check-all" size={48} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>Nenhuma dose registrada ainda</Text>
                <Text style={styles.emptyDesc}>
                  Marque seus medicamentos como tomados na aba "Hoje" para acompanhar sua evolução de saúde.
                </Text>
              </View>
            ) : (
              <View style={styles.logsList}>
                {takenRecords.map(record => {
                  const med = medicines.find(m => m.id === record.medicineId);
                  return (
                    <View key={record.id} style={styles.doseRecordCard}>
                      <View style={styles.doseRecordIcon}>
                        <MaterialCommunityIcons name="check-circle" size={20} color="#059669" />
                      </View>
                      <View style={styles.doseRecordInfo}>
                        <Text style={styles.doseRecordMed}>
                          {med ? med.name : 'Medicamento'}
                        </Text>
                        <Text style={styles.doseRecordSub}>
                          Agendado: {record.scheduledTime} em {record.scheduledDate}
                        </Text>
                        {record.takenAt && (
                          <Text style={styles.doseRecordTakenAt}>
                            Tomado em: {formatTimestamp(record.takenAt)}
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  tabHeader: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#0284C7',
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabBtnTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
  },
  sectionTitleRow: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginTop: 6,
    lineHeight: 18,
  },
  logsList: {
    gap: 10,
  },
  logCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  logIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logDetails: {
    flex: 1,
  },
  logTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logMedName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  logChange: {
    fontSize: 14,
    fontWeight: '800',
  },
  logChangePositive: {
    color: '#059669',
  },
  logChangeNegative: {
    color: '#DC2626',
  },
  logNote: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  logFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  logTime: {
    fontSize: 11,
    color: '#94A3B8',
  },
  logBalance: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  adherenceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  adherenceCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#F0F9FF',
    borderWidth: 4,
    borderColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  adherenceRateText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0284C7',
  },
  adherenceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
  },
  adherenceStats: {
    flex: 1,
    gap: 8,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statLabel: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
  },
  statVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  doseRecordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  doseRecordIcon: {
    marginRight: 10,
  },
  doseRecordInfo: {
    flex: 1,
  },
  doseRecordMed: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  doseRecordSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  doseRecordTakenAt: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '500',
    marginTop: 2,
  },
});
