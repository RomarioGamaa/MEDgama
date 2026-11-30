import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

import { Medicine, DoseRecord, StockLog, Appointment, AuthUser } from './src/types';
import { StorageService } from './src/services/storage';
import { NotificationService } from './src/services/notifications';
import { AuthService } from './src/services/supabase';
import { PinLockService, PinState } from './src/security/pinLock';

import { Header } from './src/components/Header';
import { LowStockBanner } from './src/components/LowStockBanner';
import { TodayDoses } from './src/components/TodayDoses';
import { MedicineList } from './src/components/MedicineList';
import { PharmacyView } from './src/components/PharmacyView';
import { AgendaView } from './src/components/AgendaView';
import { HistoryView } from './src/components/HistoryView';
import { SecurityView } from './src/components/SecurityView';

import { MedicineModal } from './src/components/MedicineModal';
import { RestockModal } from './src/components/RestockModal';
import { AppointmentModal } from './src/components/AppointmentModal';
import { AuthModal } from './src/components/AuthModal';
import { UserProfileModal } from './src/components/UserProfileModal';
import { PinLockModal } from './src/components/PinLockModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<'today' | 'medicines' | 'pharmacy' | 'agenda' | 'history'>('today');
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [doseRecords, setDoseRecords] = useState<DoseRecord[]>([]);
  const [stockLogs, setStockLogs] = useState<StockLog[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Usuário e Autenticação
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Segurança / PIN
  const [pinState, setPinState] = useState<PinState>({
    enabled: false,
    pinHash: null,
    failedAttempts: 0,
    lockoutUntil: null,
  });
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [isSecurityViewOpen, setIsSecurityViewOpen] = useState(false);

  // Modais de Medicamentos, Estoque e Agenda
  const [isMedModalOpen, setIsMedModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
  const [restockMedicine, setRestockMedicine] = useState<Medicine | null>(null);
  const [isSusRestock, setIsSusRestock] = useState<boolean>(false);

  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);

  const loadPinStatus = async () => {
    const state = await PinLockService.getPinState();
    setPinState(state);
    if (state.enabled) {
      setIsLocked(true);
    }
  };

  useEffect(() => {
    async function loadData() {
      try {
        await NotificationService.init();
        await loadPinStatus();

        // Carrega usuário atual
        const currentUser = await AuthService.getCurrentUser();
        if (currentUser) {
          setUser(currentUser);
        } else {
          // Inicializa em modo convidado local transparente
          const guest = await AuthService.continueAsGuest();
          setUser(guest);
        }

        const [loadedMeds, loadedRecords, loadedLogs, loadedApps] = await Promise.all([
          StorageService.getMedicines(),
          StorageService.getDoseRecords(),
          StorageService.getStockLogs(),
          StorageService.getAppointments(),
        ]);

        setMedicines(loadedMeds);
        setDoseRecords(loadedRecords);
        setStockLogs(loadedLogs);
        setAppointments(loadedApps);

        await NotificationService.rescheduleAll(loadedMeds, loadedApps);
      } catch (e) {
        console.error('Erro na inicialização MEDgama:', e);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, []);

  const lowStockMedicines = medicines.filter(
    m => m.active && m.currentStock <= m.minStockAlert
  );

  // --- AÇÕES DE DOSES ---
  const handleTakeDose = async (med: Medicine, time: string, date: string, realTakenTime?: string) => {
    try {
      const result = await StorageService.markDoseTaken(med.id, date, time, realTakenTime);
      setMedicines(result.medicines);
      setDoseRecords(result.doseRecords);

      const updatedLogs = await StorageService.getStockLogs();
      setStockLogs(updatedLogs);

      if (result.medicine && result.medicine.currentStock <= result.medicine.minStockAlert) {
        NotificationService.notifyLowStock(result.medicine);
        Alert.alert(
          '⚠️ Alerta de Estoque Baixo!',
          `Você tomou a dose de ${result.medicine.name}. Restam apenas ${result.medicine.currentStock} ${result.medicine.unit} no MEDgama! Não se esqueça de repor ou retirar no SUS.`
        );
      }
    } catch {
      Alert.alert('Erro', 'Não foi possível registrar a dose.');
    }
  };

  const handleUndoDose = async (med: Medicine, time: string, date: string) => {
    try {
      const result = await StorageService.undoDoseTaken(med.id, date, time);
      setMedicines(result.medicines);
      setDoseRecords(result.doseRecords);

      const updatedLogs = await StorageService.getStockLogs();
      setStockLogs(updatedLogs);
    } catch {
      Alert.alert('Erro', 'Não foi possível desfazer a dose.');
    }
  };

  const handleSkipDose = async (med: Medicine, time: string, date: string) => {
    try {
      const updatedRecords = await StorageService.markDoseSkipped(med.id, date, time);
      setDoseRecords(updatedRecords);
    } catch {
      Alert.alert('Erro', 'Não foi possível marcar como pulada.');
    }
  };

  // Recálculo inteligente de horários a partir da dose tomada com atraso/adiantamento
  const handleRecalculateSchedules = async (med: Medicine, newSchedules: string[]) => {
    try {
      const updated = await StorageService.updateMedicineSchedules(med.id, newSchedules);
      setMedicines(updated);
      await NotificationService.rescheduleAll(updated, appointments);
      Alert.alert(
        'Horários Atualizados!',
        `Os próximos horários de ${med.name} foram recalculados com sucesso para: ${newSchedules.join(', ')}.`
      );
    } catch {
      Alert.alert('Erro', 'Não foi possível recalcular os horários.');
    }
  };

  // --- MEDICAMENTOS ---
  const handleSaveMedicine = async (saved: Medicine) => {
    try {
      const updated = await StorageService.addOrUpdateMedicine(saved);
      setMedicines(updated);
      await NotificationService.rescheduleAll(updated, appointments);
      Alert.alert('Sucesso', `Medicamento ${saved.name} salvo com sucesso no MEDgama!`);
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o medicamento.');
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    try {
      const updated = await StorageService.deleteMedicine(id);
      setMedicines(updated);
      await NotificationService.rescheduleAll(updated, appointments);
    } catch {
      Alert.alert('Erro', 'Não foi possível excluir o medicamento.');
    }
  };

  // --- REPOSIÇÃO & RETIRADA NA FARMÁCIA/SUS ---
  const handleConfirmRestock = async (medId: string, amount: number, note?: string) => {
    try {
      const updated = await StorageService.restockMedicine(medId, amount, note, isSusRestock);
      setMedicines(updated);

      const updatedLogs = await StorageService.getStockLogs();
      setStockLogs(updatedLogs);

      Alert.alert(
        'Estoque Atualizado!',
        isSusRestock
          ? `Retirada registrada com sucesso (+${amount} unidades). Ciclo da farmácia renovado!`
          : `Foram adicionadas +${amount} unidades ao estoque com sucesso.`
      );
    } catch {
      Alert.alert('Erro', 'Não foi possível registrar a reposição.');
    }
  };

  // --- AGENDA DE CONSULTAS E EXAMES ---
  const handleSaveAppointment = async (app: Appointment) => {
    try {
      const updated = await StorageService.addOrUpdateAppointment(app);
      setAppointments(updated);
      await NotificationService.rescheduleAll(medicines, updated);
      Alert.alert('Agendamento Salvo!', `${app.type === 'consultation' ? 'Consulta' : 'Exame'} cadastrado com lembretes automáticos.`);
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o agendamento.');
    }
  };

  const handleDeleteAppointment = async (id: string) => {
    try {
      const updated = await StorageService.deleteAppointment(id);
      setAppointments(updated);
      await NotificationService.rescheduleAll(medicines, updated);
    } catch {
      Alert.alert('Erro', 'Não foi possível excluir o agendamento.');
    }
  };

  const handleToggleAppointmentCompleted = async (id: string) => {
    try {
      const updated = await StorageService.toggleAppointmentCompleted(id);
      setAppointments(updated);
      await NotificationService.rescheduleAll(medicines, updated);
    } catch {
      Alert.alert('Erro', 'Não foi possível alterar o status.');
    }
  };

  // --- SUCESSO DE LOGIN E MIGRAÇÃO ---
  const handleAuthSuccess = async (authUser: AuthUser, migratedCount: number) => {
    setUser(authUser);
    const [reloadedMeds, reloadedRecords, reloadedLogs, reloadedApps] = await Promise.all([
      StorageService.getMedicines(),
      StorageService.getDoseRecords(),
      StorageService.getStockLogs(),
      StorageService.getAppointments(),
    ]);
    setMedicines(reloadedMeds);
    setDoseRecords(reloadedRecords);
    setStockLogs(reloadedLogs);
    setAppointments(reloadedApps);

    if (migratedCount > 0) {
      Alert.alert(
        'Sincronização Concluída!',
        `Seus ${migratedCount} medicamentos salvos neste aparelho foram sincronizados com sucesso na sua conta MEDgama!`
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ExpoStatusBar style="dark" />

      {/* Header com branding MEDgama e ações rápidas */}
      <Header
        user={user}
        lowStockCount={lowStockMedicines.length}
        onTestNotification={() => NotificationService.sendTestNotification()}
        onOpenProfile={() => {
          if (user && !user.isGuest) {
            setIsProfileModalOpen(true);
          } else {
            setIsAuthModalOpen(true);
          }
        }}
        onOpenSecurity={() => setIsSecurityViewOpen(true)}
      />

      {/* Alerta de Estoque Baixo */}
      <LowStockBanner
        lowStockMedicines={lowStockMedicines}
        onPress={() => setActiveTab('medicines')}
      />

      <View style={styles.mainContent}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0284C7" />
            <Text style={styles.loadingText}>Iniciando o MEDgama...</Text>
          </View>
        ) : (
          <>
            {activeTab === 'today' && (
              <TodayDoses
                medicines={medicines}
                doseRecords={doseRecords}
                onTakeDose={handleTakeDose}
                onUndoDose={handleUndoDose}
                onSkipDose={handleSkipDose}
                onOpenMedicineModal={() => {
                  setEditingMedicine(null);
                  setIsMedModalOpen(true);
                }}
                onRecalculateSchedules={handleRecalculateSchedules}
              />
            )}

            {activeTab === 'medicines' && (
              <MedicineList
                medicines={medicines}
                onOpenAddModal={() => {
                  setEditingMedicine(null);
                  setIsMedModalOpen(true);
                }}
                onEditMedicine={med => {
                  setEditingMedicine(med);
                  setIsMedModalOpen(true);
                }}
                onDeleteMedicine={handleDeleteMedicine}
                onOpenRestock={med => {
                  setRestockMedicine(med);
                  setIsSusRestock(false);
                  setIsRestockModalOpen(true);
                }}
              />
            )}

            {activeTab === 'pharmacy' && (
              <PharmacyView
                medicines={medicines}
                onOpenAddMedicine={() => {
                  setEditingMedicine(null);
                  setIsMedModalOpen(true);
                }}
                onEditMedicine={med => {
                  setEditingMedicine(med);
                  setIsMedModalOpen(true);
                }}
                onOpenRestock={(med, isSus) => {
                  setRestockMedicine(med);
                  setIsSusRestock(Boolean(isSus));
                  setIsRestockModalOpen(true);
                }}
              />
            )}

            {activeTab === 'agenda' && (
              <AgendaView
                appointments={appointments}
                onOpenAddModal={() => {
                  setEditingAppointment(null);
                  setIsAppModalOpen(true);
                }}
                onEditAppointment={app => {
                  setEditingAppointment(app);
                  setIsAppModalOpen(true);
                }}
                onDeleteAppointment={handleDeleteAppointment}
                onToggleCompleted={handleToggleAppointmentCompleted}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                stockLogs={stockLogs}
                doseRecords={doseRecords}
                medicines={medicines}
              />
            )}
          </>
        )}
      </View>

      {/* Navegação Inferior (5 Abas Principais) */}
      <View style={styles.bottomNav}>
        {/* 1. Hoje */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('today')}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name={activeTab === 'today' ? 'calendar-check' : 'calendar-check-outline'}
            size={22}
            color={activeTab === 'today' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'today' && styles.navItemTextActive]}>
            Hoje
          </Text>
        </TouchableOpacity>

        {/* 2. Estoque */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('medicines')}
          activeOpacity={0.7}
        >
          <View style={styles.navIconWrap}>
            <MaterialCommunityIcons
              name={activeTab === 'medicines' ? 'pill' : 'medical-bag'}
              size={22}
              color={activeTab === 'medicines' ? '#0284C7' : '#94A3B8'}
            />
            {lowStockMedicines.length > 0 && (
              <View style={styles.navBadge}>
                <Text style={styles.navBadgeText}>{lowStockMedicines.length}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.navItemText, activeTab === 'medicines' && styles.navItemTextActive]}>
            Estoque
          </Text>
        </TouchableOpacity>

        {/* 3. Farmácia & SUS */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('pharmacy')}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name={activeTab === 'pharmacy' ? 'hospital-box' : 'hospital-box-outline'}
            size={22}
            color={activeTab === 'pharmacy' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'pharmacy' && styles.navItemTextActive]}>
            Farmácia
          </Text>
        </TouchableOpacity>

        {/* 4. Agenda (Consultas e Exames) */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('agenda')}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name={activeTab === 'agenda' ? 'calendar-clock' : 'calendar-clock-outline'}
            size={22}
            color={activeTab === 'agenda' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'agenda' && styles.navItemTextActive]}>
            Agenda
          </Text>
        </TouchableOpacity>

        {/* 5. Histórico */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name={activeTab === 'history' ? 'chart-box' : 'chart-box-outline'}
            size={22}
            color={activeTab === 'history' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'history' && styles.navItemTextActive]}>
            Histórico
          </Text>
        </TouchableOpacity>
      </View>

      {/* Modais */}
      <MedicineModal
        visible={isMedModalOpen}
        medicine={editingMedicine}
        onClose={() => setIsMedModalOpen(false)}
        onSave={handleSaveMedicine}
      />

      <RestockModal
        visible={isRestockModalOpen}
        medicine={restockMedicine}
        onClose={() => setIsRestockModalOpen(false)}
        onConfirm={handleConfirmRestock}
      />

      <AppointmentModal
        visible={isAppModalOpen}
        appointment={editingAppointment}
        onClose={() => setIsAppModalOpen(false)}
        onSave={handleSaveAppointment}
      />

      <AuthModal
        visible={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      <UserProfileModal
        visible={isProfileModalOpen}
        user={user}
        onClose={() => setIsProfileModalOpen(false)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={() => {
          AuthService.continueAsGuest().then(guest => setUser(guest));
        }}
      />

      <PinLockModal
        visible={isLocked}
        onUnlocked={() => setIsLocked(false)}
      />

      {/* Modal Central de Segurança */}
      <Modal visible={isSecurityViewOpen} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: '#0F172A' }}>Segurança & Privacidade</Text>
            <TouchableOpacity onPress={() => setIsSecurityViewOpen(false)} style={{ padding: 6 }}>
              <MaterialCommunityIcons name="close" size={24} color="#0F172A" />
            </TouchableOpacity>
          </View>
          <SecurityView
            pinState={pinState}
            onRefreshPinState={async () => {
              const state = await PinLockService.getPinState();
              setPinState(state);
            }}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  mainContent: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 8,
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 8,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navIconWrap: {
    position: 'relative',
  },
  navBadge: {
    position: 'absolute',
    top: -3,
    right: -8,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  navBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  navItemText: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2,
  },
  navItemTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
});
