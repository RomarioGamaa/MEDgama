import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Appointment, AppointmentType } from '../types';
import { Sanitizer } from '../security/sanitizer';
import { showPlatformAlert } from '../utils/platformAlert';

interface AppointmentModalProps {
  visible: boolean;
  appointment: Appointment | null;
  onClose: () => void;
  onSave: (appointment: Appointment) => void;
}

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  visible,
  appointment,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<AppointmentType>('consultation');
  const [title, setTitle] = useState('');
  const [doctorOrSpecialist, setDoctorOrSpecialist] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [prepNotes, setPrepNotes] = useState('');
  const [notify24h, setNotify24h] = useState(true);
  const [notify2h, setNotify2h] = useState(true);

  useEffect(() => {
    if (appointment) {
      setType(appointment.type);
      setTitle(appointment.title);
      setDoctorOrSpecialist(appointment.doctorOrSpecialist || '');
      setLocation(appointment.location);
      setDate(appointment.date);
      setTime(appointment.time);
      setPrepNotes(appointment.prepNotes || '');
      setNotify24h(appointment.notify24h);
      setNotify2h(appointment.notify2h);
    } else {
      setType('consultation');
      setTitle('');
      setDoctorOrSpecialist('');
      setLocation('');
      // Sugere data futura próxima (amanhã)
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const y = tomorrow.getFullYear();
      const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const d = String(tomorrow.getDate()).padStart(2, '0');
      setDate(`${y}-${m}-${d}`);
      setTime('09:00');
      setPrepNotes('');
      setNotify24h(true);
      setNotify2h(true);
    }
  }, [appointment, visible]);

  const handleSave = () => {
    const cleanedTitle = Sanitizer.cleanText(title, 80);
    const cleanedLocation = Sanitizer.cleanText(location, 120);

    if (!cleanedTitle) {
      showPlatformAlert('Campo Obrigatório', 'Por favor informe o nome do exame ou especialidade médica.');
      return;
    }
    if (!cleanedLocation) {
      showPlatformAlert('Campo Obrigatório', 'Por favor informe o local (clínica, hospital ou UBS).');
      return;
    }
    if (!Sanitizer.isValidDate(date)) {
      showPlatformAlert('Data Inválida', 'Informe a data no formato AAAA-MM-DD (ex: 2026-12-15).');
      return;
    }
    if (!Sanitizer.isValidTime(time)) {
      showPlatformAlert('Horário Inválido', 'Informe o horário no formato HH:mm (ex: 09:30).');
      return;
    }

    const saved: Appointment = {
      id: appointment ? appointment.id : `app-${Date.now()}`,
      type,
      title: cleanedTitle,
      doctorOrSpecialist: doctorOrSpecialist ? Sanitizer.cleanText(doctorOrSpecialist, 80) : undefined,
      location: cleanedLocation,
      date,
      time: Sanitizer.formatTime(time),
      prepNotes: prepNotes ? Sanitizer.cleanInstructions(prepNotes) : undefined,
      notify24h,
      notify2h,
      completed: appointment ? appointment.completed : false,
      createdAt: appointment ? appointment.createdAt : new Date().toISOString(),
    };

    onSave(saved);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <MaterialCommunityIcons name="close" size={24} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {appointment ? 'Editar Agendamento' : 'Novo Agendamento'}
            </Text>
            <TouchableOpacity style={styles.saveTopBtn} onPress={handleSave}>
              <Text style={styles.saveTopBtnText}>Salvar</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {/* Seletor Tipo: Consulta ou Exame */}
            <Text style={styles.sectionHeader}>Tipo de Agendamento</Text>
            <View style={styles.typeSelectorRow}>
              <TouchableOpacity
                style={[styles.typeBtn, type === 'consultation' && styles.typeBtnActive]}
                onPress={() => setType('consultation')}
              >
                <MaterialCommunityIcons
                  name="doctor"
                  size={20}
                  color={type === 'consultation' ? '#FFFFFF' : '#64748B'}
                />
                <Text
                  style={[styles.typeBtnText, type === 'consultation' && styles.typeBtnTextActive]}
                >
                  Consulta Médica
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.typeBtn, type === 'exam' && styles.typeBtnActive]}
                onPress={() => setType('exam')}
              >
                <MaterialCommunityIcons
                  name="clipboard-pulse-outline"
                  size={20}
                  color={type === 'exam' ? '#FFFFFF' : '#64748B'}
                />
                <Text style={[styles.typeBtnText, type === 'exam' && styles.typeBtnTextActive]}>
                  Exame / Procedimento
                </Text>
              </TouchableOpacity>
            </View>

            {/* Informações Principais */}
            <Text style={styles.sectionHeader}>Detalhes</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {type === 'consultation' ? 'Especialidade / Motivo *' : 'Nome do Exame *'}
              </Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder={
                  type === 'consultation'
                    ? 'Ex: Cardiologia, Oftalmologia, Clínico Geral...'
                    : 'Ex: Hemograma, Ultrassom, Ressonância...'
                }
                placeholderTextColor="#94A3B8"
                maxLength={80}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Médico / Especialista (Opcional)</Text>
              <TextInput
                style={styles.input}
                value={doctorOrSpecialist}
                onChangeText={setDoctorOrSpecialist}
                placeholder="Ex: Dra. Ana Paula, Dr. Ricardo..."
                placeholderTextColor="#94A3B8"
                maxLength={80}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Local / Clínica / Hospital / UBS *</Text>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="Ex: UBS Central, Hospital das Clínicas, Lab Fleury..."
                placeholderTextColor="#94A3B8"
                maxLength={120}
              />
            </View>

            {/* Data e Horário */}
            <View style={styles.row}>
              <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.label}>Data (AAAA-MM-DD) *</Text>
                <TextInput
                  style={styles.input}
                  value={date}
                  onChangeText={setDate}
                  placeholder="2026-12-15"
                  placeholderTextColor="#94A3B8"
                  maxLength={10}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.label}>Horário (HH:mm) *</Text>
                <TextInput
                  style={styles.input}
                  value={time}
                  onChangeText={setTime}
                  placeholder="09:30"
                  placeholderTextColor="#94A3B8"
                  maxLength={5}
                />
              </View>
            </View>

            {/* Preparo e Orientações */}
            <Text style={styles.sectionHeader}>Orientações de Preparo & Documentos</Text>
            <View style={styles.fieldGroup}>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={prepNotes}
                onChangeText={setPrepNotes}
                placeholder="Ex: Jejum de 8h, levar cartão do SUS, pedido médico, exames anteriores e lista de remédios..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                maxLength={250}
              />
            </View>

            {/* Lembretes e Notificações */}
            <Text style={styles.sectionHeader}>🔔 Lembretes Antecipados</Text>
            <View style={styles.notificationsCard}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Avisar 24 horas antes</Text>
                  <Text style={styles.switchSub}>Lembrete no dia anterior para organizar preparo e jejum</Text>
                </View>
                <Switch
                  value={notify24h}
                  onValueChange={setNotify24h}
                  trackColor={{ false: '#CBD5E1', true: '#BAE6FD' }}
                  thumbColor={notify24h ? '#0284C7' : '#FFFFFF'}
                />
              </View>

              <View style={[styles.switchRow, { borderTopWidth: 1, borderTopColor: '#F1F5F9', marginTop: 10, paddingTop: 10 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Avisar 2 horas antes</Text>
                  <Text style={styles.switchSub}>Alerta para deslocamento e documentos</Text>
                </View>
                <Switch
                  value={notify2h}
                  onValueChange={setNotify2h}
                  trackColor={{ false: '#CBD5E1', true: '#BAE6FD' }}
                  thumbColor={notify2h ? '#0284C7' : '#FFFFFF'}
                />
              </View>
            </View>

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 48 : 16,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  saveTopBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveTopBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 18,
    marginBottom: 10,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  typeBtnActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  typeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  typeBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  fieldGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 75,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
  },
  notificationsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  switchSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
});
