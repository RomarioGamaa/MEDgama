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
import { AuthService, supabase, isSupabaseConfigured } from './src/services/supabase';
import { MigrationService } from './src/services/migration';
import { PinLockService, PinState } from './src/security/pinLock';
import { ensureIconsLoaded } from './src/utils/loadIcons';

import { Header } from './src/components/Header';
import { LowStockBanner } from './src/components/LowStockBanner';
import { TodayDoses } from './src/components/TodayDoses';
import { MedicineList } from './src/components/MedicineList';
import { PharmacyView } from './src/components/PharmacyView';
import { AgendaView } from './src/components/AgendaView';
import { HistoryView } from './src/components/HistoryView';
import { SecurityView } from './src/components/SecurityView';
import { CookieBanner } from './src/components/CookieBanner';

import { MedicineModal } from './src/components/MedicineModal';
import { RestockModal } from './src/components/RestockModal';
import { AppointmentModal } from './src/components/AppointmentModal';
import { AuthModal } from './src/components/AuthModal';
import { UserProfileModal } from './src/components/UserProfileModal';
import { PinLockModal } from './src/components/PinLockModal';

// Notificação compatível com Web e Mobile
const notifyUser = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.alert(`${title}\n\n${message}`);
    }
  } else {
    Alert.alert(title, message);
  }
};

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
        // 1. Carregamento garantido das fontes de ícones antes de renderizar
        await ensureIconsLoaded();
        await NotificationService.init();
        await loadPinStatus();

        // 2. Carrega usuário atual
        const currentUser = await AuthService.getCurrentUser();
        let activeUser = currentUser;
        if (!activeUser) {
          // Inicializa em modo convidado local transparente
          activeUser = await AuthService.continueAsGuest();
        }
        setUser(activeUser);

        if (!activeUser.isGuest && activeUser.id) {
          await MigrationService.migrateLocalDataToCloud(activeUser);
          const syncResult = await StorageService.syncAllWithCloud(activeUser.id);
          const loadedLogs = await StorageService.getStockLogs();
          setMedicines(syncResult.medicines);
          setAppointments(syncResult.appointments);
          setDoseRecords(syncResult.doseRecords);
          setStockLogs(loadedLogs);
          await NotificationService.rescheduleAll(syncResult.medicines, syncResult.appointments);
        } else {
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
        }
      } catch (e) {
        console.error('Erro na inicialização MEDgama:', e);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();

    // Listener para autenticação e retorno OAuth (Google) na Web e Mobile
    let authListener: any = null;
    if (isSupabaseConfigured) {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          const authUser: AuthUser = {
            id: session.user.id,
            email: session.user.email || '',
            name: session.user.user_metadata?.full_name || session.user.user_metadata?.name || session.user.email?.split('@')[0],
            avatarUrl: session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture,
            isGuest: false,
          };
          setUser(authUser);
          setIsAuthModalOpen(false);
          await MigrationService.migrateLocalDataToCloud(authUser);
          const syncResult = await StorageService.syncAllWithCloud(authUser.id);
          const loadedLogs = await StorageService.getStockLogs();
          setMedicines(syncResult.medicines);
          setAppointments(syncResult.appointments);
          setDoseRecords(syncResult.doseRecords);
          setStockLogs(loadedLogs);
          await NotificationService.rescheduleAll(syncResult.medicines, syncResult.appointments);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      });
      authListener = data?.subscription;
    }

    return () => {
      if (authListener) authListener.unsubscribe();
    };
  }, []);

  const lowStockMedicines = medicines.filter(
    m => m.active && m.currentStock <= m.minStockAlert
  );

  // --- AÇÕES DE DOSES ---
  const handleTakeDose = async (med: Medicine, time: string, date: string, realTakenTime?: string) => {
    try {
      const result = await StorageService.markDoseTaken(med.id, date, time, realTakenTime, user?.id);
      setMedicines(result.medicines);
      setDoseRecords(result.doseRecords);

      const updatedLogs = await StorageService.getStockLogs();
      setStockLogs(updatedLogs);

      if (result.medicine && result.medicine.currentStock <= result.medicine.minStockAlert) {
        NotificationService.notifyLowStock(result.medicine);
        notifyUser(
          '⚠️ Alerta de Estoque Baixo!',
          `Você tomou a dose de ${result.medicine.name}. Restam apenas ${result.medicine.currentStock} ${result.medicine.unit} no MEDgama! Não se esqueça de repor ou retirar no SUS.`
        );
      }
    } catch {
      notifyUser('Erro', 'Não foi possível registrar a dose.');
    }
  };

  const handleUndoDose = async (med: Medicine, time: string, date: string) => {
    try {
      const result = await StorageService.undoDoseTaken(med.id, date, time, user?.id);
      setMedicines(result.medicines);
      setDoseRecords(result.doseRecords);

      const updatedLogs = await StorageService.getStockLogs();
      setStockLogs(updatedLogs);
    } catch {
      notifyUser('Erro', 'Não foi possível desfazer a dose.');
    }
  };

  const handleSkipDose = async (med: Medicine, time: string, date: string) => {
    try {
      const updatedRecords = await StorageService.markDoseSkipped(med.id, date, time, user?.id);
      setDoseRecords(updatedRecords);
    } catch {
      notifyUser('Erro', 'Não foi possível marcar como pulada.');
    }
  };

  // Recálculo inteligente de horários a partir da dose tomada com atraso/adiantamento
  const handleRecalculateSchedules = async (med: Medicine, newSchedules: string[]) => {
    try {
      const updated = await StorageService.updateMedicineSchedules(med.id, newSchedules, user?.id);
      setMedicines(updated);
      await NotificationService.rescheduleAll(updated, appointments);
      notifyUser(
        'Horários Atualizados!',
        `Os próximos horários de ${med.name} foram recalculados com sucesso para: ${newSchedules.join(', ')}.`
      );
    } catch {
      notifyUser('Erro', 'Não foi possível recalcular os horários.');
    }
  };

  // --- MEDICAMENTOS ---
  const handleSaveMedicine = async (saved: Medicine) => {
    try {
      const updated = await StorageService.addOrUpdateMedicine(saved, user?.id);
      setMedicines(updated);
      await NotificationService.rescheduleAll(updated, appointments);
      notifyUser('Sucesso', `Medicamento ${saved.name} salvo com sucesso no MEDgama!`);
    } catch {
      notifyUser('Erro', 'Não foi possível salvar o medicamento.');
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    try {
      const result = await StorageService.deleteMedicine(id, user?.id);
      setMedicines(result.medicines);
      await NotificationService.rescheduleAll(result.medicines, appointments);
      if (result.cloudError) {
        notifyUser(
          'Aviso de Sincronização',
          `O medicamento foi removido localmente, mas o Supabase retornou erro ao excluir na nuvem: ${result.cloudError}`
        );
      }
    } catch {
      notifyUser('Erro', 'Não foi possível excluir o medicamento.');
    }
  };

  // --- REPOSIÇÃO & RETIRADA NA FARMÁCIA/SUS ---
  const handleConfirmRestock = async (medId: string, amount: number, note?: string) => {
    try {
      const updated = await StorageService.restockMedicine(medId, amount, note, isSusRestock, user?.id);
      setMedicines(updated);

      const updatedLogs = await StorageService.getStockLogs();
      setStockLogs(updatedLogs);

      notifyUser(
        'Estoque Atualizado!',
        isSusRestock
          ? `Retirada registrada com sucesso (+${amount} unidades). Ciclo da farmácia renovado!`
          : `Foram adicionadas +${amount} unidades ao estoque com sucesso.`
      );
    } catch {
      notifyUser('Erro', 'Não foi possível registrar a reposição.');
    }
  };

  // --- AGENDA DE CONSULTAS E EXAMES ---
  const handleSaveAppointment = async (app: Appointment) => {
    try {
      const updated = await StorageService.addOrUpdateAppointment(app, user?.id);
      setAppointments(updated);
      await NotificationService.rescheduleAll(medicines, updated);
      notifyUser('Agendamento Salvo!', `${app.type === 'consultation' ? 'Consulta' : 'Exame'} cadastrado com lembretes automáticos.`);
    } catch {
      notifyUser('Erro', 'Não foi possível salvar o agendamento.');
    }
  };

  const handleDeleteAppointment = async (id: string) => {
    try {
      const result = await StorageService.deleteAppointment(id, user?.id);
      setAppointments(result.appointments);
      await NotificationService.rescheduleAll(medicines, result.appointments);
      if (result.cloudError) {
        notifyUser(
          'Aviso de Sincronização',
          `O agendamento foi removido localmente, mas o Supabase retornou erro ao excluir na nuvem: ${result.cloudError}`
        );
      }
    } catch {
      notifyUser('Erro', 'Não foi possível excluir o agendamento.');
    }
  };

  const handleToggleAppointmentCompleted = async (id: string) => {
    try {
      const updated = await StorageService.toggleAppointmentCompleted(id, user?.id);
      setAppointments(updated);
      await NotificationService.rescheduleAll(medicines, updated);
    } catch {
      notifyUser('Erro', 'Não foi possível alterar o status.');
    }
  };

  // --- SUCESSO DE LOGIN E MIGRAÇÃO ---
  const handleAuthSuccess = async (authUser: AuthUser, migratedCount: number) => {
    setUser(authUser);
    if (!authUser.isGuest && authUser.id) {
      const syncResult = await StorageService.syncAllWithCloud(authUser.id);
      setMedicines(syncResult.medicines);
      setAppointments(syncResult.appointments);
      setDoseRecords(syncResult.doseRecords);
      await NotificationService.rescheduleAll(syncResult.medicines, syncResult.appointments);
    } else {
      const [reloadedMeds, reloadedApps, reloadedRecords] = await Promise.all([
        StorageService.getMedicines(),
        StorageService.getAppointments(),
        StorageService.getDoseRecords(),
      ]);
      setMedicines(reloadedMeds);
      setAppointments(reloadedApps);
      setDoseRecords(reloadedRecords);
      await NotificationService.rescheduleAll(reloadedMeds, reloadedApps);
    }

    const reloadedLogs = await StorageService.getStockLogs();
    setStockLogs(reloadedLogs);

    if (migratedCount > 0) {
      notifyUser(
        'Sincronização Concluída!',
        `Identificamos e migramos ${migratedCount} medicamento(s) salvos no seu aparelho para sua conta na nuvem sem perda de dados.`
      );
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284C7" />
        <Text style={styles.loadingText}>Carregando MEDgama...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ExpoStatusBar style="dark" />

      {/* Cabeçalho */}
      <Header
        user={user}
        lowStockCount={lowStockMedicines.length}
        onTestNotification={() => {
          NotificationService.sendTestNotification();
          notifyUser('Notificação Teste', 'O lembrete nativo do MEDgama foi disparado no seu aparelho!');
        }}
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
      {lowStockMedicines.length > 0 && activeTab !== 'history' && (
        <LowStockBanner
          lowStockMedicines={lowStockMedicines}
          onPress={() => setActiveTab('medicines')}
        />
      )}

      {/* Conteúdo Principal por Aba */}
      <View style={styles.mainContent}>
        {activeTab === 'today' && (
          <TodayDoses
            medicines={medicines}
            doseRecords={doseRecords}
            onTakeDose={handleTakeDose}
            onUndoDose={handleUndoDose}
            onSkipDose={handleSkipDose}
            onRecalculateSchedules={handleRecalculateSchedules}
            onOpenMedicineModal={() => {
              setEditingMedicine(null);
              setIsMedModalOpen(true);
            }}
          />
        )}

        {activeTab === 'medicines' && (
          <MedicineList
            medicines={medicines}
            onOpenAddModal={() => {
              setEditingMedicine(null);
              setIsMedModalOpen(true);
            }}
            onEditMedicine={(med: Medicine) => {
              setEditingMedicine(med);
              setIsMedModalOpen(true);
            }}
            onDeleteMedicine={handleDeleteMedicine}
            onOpenRestock={(med: Medicine) => {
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
            onOpenRestock={(med: Medicine, isSus?: boolean) => {
              setRestockMedicine(med);
              setIsSusRestock(Boolean(isSus));
              setIsRestockModalOpen(true);
            }}
            onEditMedicine={(med: Medicine) => {
              setEditingMedicine(med);
              setIsMedModalOpen(true);
            }}
          />
        )}

        {activeTab === 'agenda' && (
          <AgendaView
            appointments={appointments}
            medicines={medicines}
            onOpenAddModal={() => {
              setEditingAppointment(null);
              setIsAppModalOpen(true);
            }}
            onEditAppointment={(app: Appointment) => {
              setEditingAppointment(app);
              setIsAppModalOpen(true);
            }}
            onDeleteAppointment={handleDeleteAppointment}
            onToggleCompleted={handleToggleAppointmentCompleted}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            medicines={medicines}
            doseRecords={doseRecords}
            stockLogs={stockLogs}
          />
        )}
      </View>

      {/* Barra de Navegação Inferior (5 Abas) */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'today' && styles.navItemActive]}
          onPress={() => setActiveTab('today')}
        >
          <MaterialCommunityIcons
            name={activeTab === 'today' ? 'clock' : 'clock-outline'}
            size={22}
            color={activeTab === 'today' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'today' && styles.navItemTextActive]}>
            Hoje
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'medicines' && styles.navItemActive]}
          onPress={() => setActiveTab('medicines')}
        >
          <MaterialCommunityIcons
            name={activeTab === 'medicines' ? 'pill' : 'pill'}
            size={22}
            color={activeTab === 'medicines' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'medicines' && styles.navItemTextActive]}>
            Remédios
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'pharmacy' && styles.navItemActive]}
          onPress={() => setActiveTab('pharmacy')}
        >
          <MaterialCommunityIcons
            name={activeTab === 'pharmacy' ? 'medical-bag' : 'medical-bag'}
            size={22}
            color={activeTab === 'pharmacy' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'pharmacy' && styles.navItemTextActive]}>
            Farmácia
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'agenda' && styles.navItemActive]}
          onPress={() => setActiveTab('agenda')}
        >
          <MaterialCommunityIcons
            name={activeTab === 'agenda' ? 'calendar-month' : 'calendar-month-outline'}
            size={22}
            color={activeTab === 'agenda' ? '#0284C7' : '#94A3B8'}
          />
          <Text style={[styles.navItemText, activeTab === 'agenda' && styles.navItemTextActive]}>
            Agenda
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navItem, activeTab === 'history' && styles.navItemActive]}
          onPress={() => setActiveTab('history')}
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
          setUser(null);
          setIsProfileModalOpen(false);
          setIsAuthModalOpen(true);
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

      {/* Banner de consentimento de cookies / privacidade (LGPD - apenas Web) */}
      <CookieBanner />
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
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  bottomNav: {
    flexDirection: 'row',
    height: 64,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: Platform.OS === 'ios' ? 14 : 4,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  navItemActive: {
    // Pode ter indicador visual sutil
  },
  navItemText: {
    fontSize: 10,
    marginTop: 2,
    fontWeight: '600',
    color: '#94A3B8',
  },
  navItemTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
});
