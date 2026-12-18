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
import { Medicine, MedicineType, MedicineOrigin, MedicineFrequency } from '../types';
import {
  MEDICINE_COLORS,
  MEDICINE_TYPES,
  getTodayDateString,
  resolveMedicineFrequency,
  getMedicineStartDate,
  parseYMDToLocalDate,
} from '../utils/helpers';
import { Sanitizer } from '../security/sanitizer';
import { ScheduleCalculator } from '../utils/scheduleCalculator';
import { showPlatformAlert } from '../utils/platformAlert';

interface MedicineModalProps {
  visible: boolean;
  medicine: Medicine | null;
  onClose: () => void;
  onSave: (medicine: Medicine) => void;
}

export const MedicineModal: React.FC<MedicineModalProps> = ({
  visible,
  medicine,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [type, setType] = useState<MedicineType>('pill');
  const [unit, setUnit] = useState('comprimidos');
  const [color, setColor] = useState('#0284C7');
  const [currentStock, setCurrentStock] = useState('30');
  const [doseQuantity, setDoseQuantity] = useState('1');
  const [minStockAlert, setMinStockAlert] = useState('5');
  const [instructions, setInstructions] = useState('');
  const [schedules, setSchedules] = useState<string[]>(['08:00']);
  const [firstDoseTime, setFirstDoseTime] = useState<string>('08:00');
  const [selectedInterval, setSelectedInterval] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<MedicineFrequency>('daily');
  const [startDate, setStartDate] = useState<string>(getTodayDateString());
  const [newTimeInput, setNewTimeInput] = useState('');

  // Campos de Controle de Farmácia / SUS / Tratamento Contínuo
  const [isContinuousTreatment, setIsContinuousTreatment] = useState(false);
  const [origin, setOrigin] = useState<MedicineOrigin>('private');
  const [dispenseCycleDays, setDispenseCycleDays] = useState<number>(30);
  const [lastDispensedDate, setLastDispensedDate] = useState<string>('');
  const [nextDispenseDate, setNextDispenseDate] = useState<string>('');

  useEffect(() => {
    if (medicine) {
      setName(medicine.name);
      setDosage(medicine.dosage);
      setType(medicine.type);
      setUnit(medicine.unit || 'comprimidos');
      setColor(medicine.color || '#0284C7');
      setCurrentStock(String(medicine.currentStock));
      setDoseQuantity(String(medicine.doseQuantity || 1));
      setMinStockAlert(String(medicine.minStockAlert || 5));
      setInstructions(medicine.instructions || '');
      setSchedules(medicine.schedules && medicine.schedules.length > 0 ? medicine.schedules : ['08:00']);
      setFirstDoseTime(medicine.firstDoseTime || (medicine.schedules && medicine.schedules[0]) || '08:00');
      setSelectedInterval(medicine.frequencyIntervalHours || null);
      setFrequency(resolveMedicineFrequency(medicine));
      setStartDate(getMedicineStartDate(medicine));
      setIsContinuousTreatment(Boolean(medicine.isContinuousTreatment));
      setOrigin(medicine.origin || 'private');
      setDispenseCycleDays(medicine.dispenseCycleDays || 30);
      setLastDispensedDate(medicine.lastDispensedDate || '');
      setNextDispenseDate(medicine.nextDispenseDate || '');
    } else {
      setName('');
      setDosage('');
      setType('pill');
      setUnit('comprimidos');
      setColor('#0284C7');
      setCurrentStock('30');
      setDoseQuantity('1');
      setMinStockAlert('5');
      setInstructions('');
      setSchedules(['08:00']);
      setFirstDoseTime('08:00');
      setSelectedInterval(24);
      setFrequency('daily');
      setStartDate(getTodayDateString());
      setNewTimeInput('');
      setIsContinuousTreatment(false);
      setOrigin('private');
      setDispenseCycleDays(30);
      setLastDispensedDate('');
      setNextDispenseDate('');
    }
  }, [medicine, visible]);

  const handleSelectType = (selectedType: MedicineType) => {
    setType(selectedType);
    const found = MEDICINE_TYPES.find(t => t.type === selectedType);
    if (found && !medicine) {
      setUnit(found.defaultUnit);
    }
  };

  // Cálculo inteligente de horários a partir do horário em que tomou / primeira dose
  const handleApplyIntervalCalculation = (intervalHours: number) => {
    let baseTime = firstDoseTime.trim();
    if (!Sanitizer.isValidTime(baseTime)) {
      baseTime = '08:00';
      setFirstDoseTime('08:00');
    } else {
      baseTime = Sanitizer.formatTime(baseTime);
      setFirstDoseTime(baseTime);
    }

    const calculated = ScheduleCalculator.calculateScheduleFromFirstDose(baseTime, intervalHours);
    setSchedules(calculated);
    setSelectedInterval(intervalHours);
    setFrequency(intervalHours < 24 ? 'interval' : 'daily');
  };

  // Seleção de frequências longas (Semanal, Mensal, Trimestral)
  const handleSelectPeriodicFrequency = (freq: 'weekly' | 'monthly' | 'quarterly') => {
    let baseTime = firstDoseTime.trim();
    if (!Sanitizer.isValidTime(baseTime)) {
      baseTime = '08:00';
      setFirstDoseTime('08:00');
    } else {
      baseTime = Sanitizer.formatTime(baseTime);
      setFirstDoseTime(baseTime);
    }

    setFrequency(freq);
    setSelectedInterval(null);
    setSchedules([baseTime]);
    if (!Sanitizer.isValidDate(startDate)) {
      setStartDate(getTodayDateString());
    }
  };

  const handleSetCurrentTimeAsFirstDose = () => {
    const now = ScheduleCalculator.getCurrentTimeStr();
    setFirstDoseTime(now);
    if (selectedInterval && (frequency === 'daily' || frequency === 'interval')) {
      const calculated = ScheduleCalculator.calculateScheduleFromFirstDose(now, selectedInterval);
      setSchedules(calculated);
    } else if (frequency === 'weekly' || frequency === 'monthly' || frequency === 'quarterly') {
      setSchedules([now]);
    }
  };

  const handleAddCustomTime = () => {
    const trimmed = newTimeInput.trim();
    if (!Sanitizer.isValidTime(trimmed)) {
      showPlatformAlert('Horário Inválido', 'Digite o horário no formato HH:mm válido (ex: 14:30 ou 08:00)');
      return;
    }
    const formatted = Sanitizer.formatTime(trimmed);
    if (schedules.includes(formatted)) {
      showPlatformAlert('Horário já cadastrado', 'Este horário já está na lista deste medicamento.');
      return;
    }
    setSchedules([...schedules, formatted].sort());
    setNewTimeInput('');
  };

  const handleRemoveTime = (timeToRemove: string) => {
    if (schedules.length === 1) {
      showPlatformAlert('Atenção', 'O medicamento deve possuir pelo menos 1 horário para os lembretes.');
      return;
    }
    setSchedules(schedules.filter(t => t !== timeToRemove));
  };

  // Atualização automática da data prevista para próxima retirada no SUS
  const handleUpdateLastDispense = (dateStr: string) => {
    setLastDispensedDate(dateStr);
    if (Sanitizer.isValidDate(dateStr)) {
      const [y, m, d] = dateStr.split('-').map(Number);
      const next = new Date(y, m - 1, d + (dispenseCycleDays || 30));
      const nextY = next.getFullYear();
      const nextM = String(next.getMonth() + 1).padStart(2, '0');
      const nextD = String(next.getDate()).padStart(2, '0');
      setNextDispenseDate(`${nextY}-${nextM}-${nextD}`);
    }
  };

  const getPeriodicHelperText = (): string => {
    const parsed = parseYMDToLocalDate(startDate);
    if (!parsed) return 'Informe a data de início no formato AAAA-MM-DD.';
    const day = parsed.getDate();
    const weekdayNames = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
    const weekday = weekdayNames[parsed.getDay()];
    const formattedBR = startDate.split('-').reverse().join('/');

    if (frequency === 'weekly') {
      return `Será exibido toda ${weekday} a partir de ${formattedBR}.`;
    }
    if (frequency === 'monthly') {
      return `Será exibido todo dia ${day} de cada mês a partir de ${formattedBR}.`;
    }
    if (frequency === 'quarterly') {
      return `Será exibido a cada 3 meses no dia ${day} a partir de ${formattedBR}.`;
    }
    return '';
  };

  const handleSave = () => {
    const cleanedName = Sanitizer.cleanText(name, 80);
    const cleanedDosage = Sanitizer.cleanDosage(dosage);

    if (!cleanedName) {
      showPlatformAlert('Campo Obrigatório', 'Por favor informe o nome do medicamento.');
      return;
    }
    if (!cleanedDosage) {
      showPlatformAlert('Campo Obrigatório', 'Por favor informe a dosagem (ex: 50mg, 10ml, 1 cp).');
      return;
    }
    if (schedules.length === 0) {
      showPlatformAlert('Horários', 'Adicione pelo menos um horário de lembrete.');
      return;
    }
    if (
      (frequency === 'weekly' || frequency === 'monthly' || frequency === 'quarterly') &&
      !Sanitizer.isValidDate(startDate)
    ) {
      showPlatformAlert('Data de Início Inválida', 'Informe a data de início do ciclo no formato AAAA-MM-DD (ex: 2026-12-18).');
      return;
    }

    const stockNum = Sanitizer.cleanPositiveInt(currentStock, 0, 100000, 0);
    const doseQtyNum = Sanitizer.cleanPositiveInt(doseQuantity, 1, 1000, 1);
    const minAlertNum = Sanitizer.cleanPositiveInt(minStockAlert, 0, 10000, 5);

    const savedMedicine: Medicine = {
      id: medicine ? medicine.id : `med-${Date.now()}`,
      user_id: medicine?.user_id,
      name: cleanedName,
      dosage: cleanedDosage,
      type,
      unit: Sanitizer.cleanText(unit, 20) || 'unidades',
      color,
      currentStock: stockNum,
      doseQuantity: doseQtyNum,
      minStockAlert: minAlertNum,
      instructions: instructions ? Sanitizer.cleanInstructions(instructions) : undefined,
      schedules: schedules.sort(),
      frequency,
      startDate: Sanitizer.isValidDate(startDate) ? startDate : getTodayDateString(),
      firstDoseTime: Sanitizer.isValidTime(firstDoseTime) ? Sanitizer.formatTime(firstDoseTime) : undefined,
      frequencyIntervalHours: (frequency === 'daily' || frequency === 'interval') ? (selectedInterval || undefined) : undefined,
      active: medicine ? medicine.active : true,
      isContinuousTreatment,
      origin,
      dispenseCycleDays: isContinuousTreatment ? dispenseCycleDays : undefined,
      lastDispensedDate: lastDispensedDate || undefined,
      nextDispenseDate: nextDispenseDate || undefined,
      createdAt: medicine ? medicine.createdAt : new Date().toISOString(),
    };

    onSave(savedMedicine);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <MaterialCommunityIcons name="close" size={24} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {medicine ? 'Editar Medicamento' : 'Novo Medicamento'}
            </Text>
            <TouchableOpacity style={styles.saveTopBtn} onPress={handleSave}>
              <Text style={styles.saveTopBtnText}>Salvar</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {/* 1. INFORMAÇÕES BÁSICAS */}
            <Text style={styles.sectionHeader}>Informações Principais</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nome do Remédio *</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Ex: Losartana, Insulina, PrEP, Dipirona..."
                placeholderTextColor="#94A3B8"
                maxLength={80}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.label}>Dosagem *</Text>
                <TextInput
                  style={styles.input}
                  value={dosage}
                  onChangeText={setDosage}
                  placeholder="Ex: 50mg, 10ml, 1 cp"
                  placeholderTextColor="#94A3B8"
                  maxLength={30}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.label}>Unidade de Medida</Text>
                <TextInput
                  style={styles.input}
                  value={unit}
                  onChangeText={setUnit}
                  placeholder="Ex: comprimidos, gotas"
                  placeholderTextColor="#94A3B8"
                  maxLength={20}
                />
              </View>
            </View>

            {/* 2. FORMA FARMACÊUTICA E COR */}
            <Text style={styles.sectionHeader}>Forma Farmacêutica</Text>
            <View style={styles.typeGrid}>
              {MEDICINE_TYPES.map(t => {
                const isSelected = type === t.type;
                return (
                  <TouchableOpacity
                    key={t.type}
                    style={[styles.typeCard, isSelected && styles.typeCardActive]}
                    onPress={() => handleSelectType(t.type)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name={t.icon as any}
                      size={20}
                      color={isSelected ? '#0284C7' : '#64748B'}
                    />
                    <Text style={[styles.typeLabel, isSelected && styles.typeLabelActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionHeader}>Cor de Identificação</Text>
            <View style={styles.colorsRow}>
              {MEDICINE_COLORS.map(c => {
                const isSelected = color === c.hex;
                return (
                  <TouchableOpacity
                    key={c.hex}
                    style={[
                      styles.colorCircle,
                      { backgroundColor: c.hex },
                      isSelected && styles.colorCircleActive,
                    ]}
                    onPress={() => setColor(c.hex)}
                  >
                    {isSelected && (
                      <MaterialCommunityIcons name="check" size={16} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 3. CÁLCULO INTELIGENTE DE HORÁRIOS A PARTIR DA DOSE TOMADA */}
            <View style={styles.calcSection}>
              <View style={styles.calcHeader}>
                <MaterialCommunityIcons name="calculator-variant-outline" size={20} color="#0284C7" />
                <Text style={styles.calcTitle}>Cálculo Inteligente de Horários</Text>
              </View>
              <Text style={styles.calcDesc}>
                Informe o horário em que você tomou (ou vai tomar) a primeira dose. O MEDgama calcula
                automaticamente os próximos horários do ciclo de 24 horas.
              </Text>

              <View style={styles.firstDoseRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Horário da 1ª dose / em que tomei:</Text>
                  <TextInput
                    style={styles.firstDoseInput}
                    value={firstDoseTime}
                    onChangeText={setFirstDoseTime}
                    placeholder="HH:mm (ex: 09:30)"
                    placeholderTextColor="#94A3B8"
                    maxLength={5}
                  />
                </View>

                <TouchableOpacity
                  style={styles.nowBtn}
                  onPress={handleSetCurrentTimeAsFirstDose}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="clock-fast" size={16} color="#0284C7" />
                  <Text style={styles.nowBtnText}>Usar Agora</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, { marginTop: 10 }]}>Frequência Diária / Intervalos:</Text>
              <View style={styles.intervalGrid}>
                {[
                  { hours: 24, label: '24h (1x ao dia)' },
                  { hours: 12, label: '12 em 12h' },
                  { hours: 8, label: '8 em 8h' },
                  { hours: 6, label: '6 em 6h' },
                ].map(opt => {
                  const isActive =
                    (frequency === 'daily' || frequency === 'interval') &&
                    selectedInterval === opt.hours;
                  return (
                    <TouchableOpacity
                      key={opt.hours}
                      style={[
                        styles.intervalChip,
                        isActive && styles.intervalChipActive,
                      ]}
                      onPress={() => handleApplyIntervalCalculation(opt.hours)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.intervalChipText,
                          isActive && styles.intervalChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { marginTop: 12 }]}>Ciclos Semanais, Mensais ou Trimestrais:</Text>
              <View style={styles.intervalGrid}>
                {[
                  { id: 'weekly' as const, label: '1x por semana' },
                  { id: 'monthly' as const, label: '1x por mês' },
                  { id: 'quarterly' as const, label: 'A cada 3 meses' },
                ].map(opt => {
                  const isActive = frequency === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.intervalChip,
                        isActive && styles.intervalChipActive,
                      ]}
                      onPress={() => handleSelectPeriodicFrequency(opt.id)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.intervalChipText,
                          isActive && styles.intervalChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Data de Início do Ciclo */}
              <View style={[styles.firstDoseRow, { marginTop: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Data de início do tratamento:</Text>
                  <TextInput
                    style={styles.firstDoseInput}
                    value={startDate}
                    onChangeText={setStartDate}
                    placeholder="AAAA-MM-DD (ex: 2026-12-18)"
                    placeholderTextColor="#94A3B8"
                    maxLength={10}
                  />
                </View>

                <TouchableOpacity
                  style={styles.nowBtn}
                  onPress={() => setStartDate(getTodayDateString())}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="calendar-today" size={16} color="#0284C7" />
                  <Text style={styles.nowBtnText}>Hoje</Text>
                </TouchableOpacity>
              </View>

              {(frequency === 'weekly' || frequency === 'monthly' || frequency === 'quarterly') && (
                <View style={styles.periodicInfoBanner}>
                  <MaterialCommunityIcons name="calendar-sync" size={15} color="#0369A1" />
                  <Text style={styles.periodicInfoText}>{getPeriodicHelperText()}</Text>
                </View>
              )}
            </View>

            {/* Lista dos Horários Atuais */}
            <Text style={styles.sectionHeader}>⏰ Horários Gerados para os Lembretes</Text>
            <View style={styles.schedulesList}>
              {schedules.map(t => (
                <View key={t} style={styles.scheduleTag}>
                  <MaterialCommunityIcons name="clock-outline" size={16} color="#0284C7" />
                  <Text style={styles.scheduleTagText}>{t}</Text>
                  <TouchableOpacity
                    style={styles.removeTimeBtn}
                    onPress={() => handleRemoveTime(t)}
                  >
                    <MaterialCommunityIcons name="close-circle" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Adicionar horário manual */}
            <View style={styles.addTimeRow}>
              <TextInput
                style={styles.addTimeInput}
                value={newTimeInput}
                onChangeText={setNewTimeInput}
                placeholder="Adicionar horário manual (ex: 23:00)"
                placeholderTextColor="#94A3B8"
                maxLength={5}
              />
              <TouchableOpacity
                style={styles.addTimeBtn}
                onPress={handleAddCustomTime}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
                <Text style={styles.addTimeBtnText}>Adicionar</Text>
              </TouchableOpacity>
            </View>

            {/* 4. CONTROLE DE ESTOQUE */}
            <Text style={styles.sectionHeader}>📦 Controle de Estoque & Baixa Automática</Text>
            <View style={styles.stockCard}>
              <View style={styles.row}>
                <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>Estoque Atual</Text>
                  <TextInput
                    style={styles.input}
                    value={currentStock}
                    onChangeText={setCurrentStock}
                    keyboardType="number-pad"
                    placeholder="Ex: 30"
                  />
                  <Text style={styles.hint}>Qtd disponível</Text>
                </View>

                <View style={[styles.fieldGroup, { flex: 1, marginHorizontal: 4 }]}>
                  <Text style={styles.label}>Qtd por Dose</Text>
                  <TextInput
                    style={styles.input}
                    value={doseQuantity}
                    onChangeText={setDoseQuantity}
                    keyboardType="number-pad"
                    placeholder="Ex: 1"
                  />
                  <Text style={styles.hint}>Baixa por tomada</Text>
                </View>

                <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.label}>Alerta Mínimo</Text>
                  <TextInput
                    style={styles.input}
                    value={minStockAlert}
                    onChangeText={setMinStockAlert}
                    keyboardType="number-pad"
                    placeholder="Ex: 5"
                  />
                  <Text style={styles.hint}>Avisa ao atingir</Text>
                </View>
              </View>
            </View>

            {/* 5. CONTROLE DE FARMÁCIA, TRATAMENTO CONTÍNUO E SUS */}
            <View style={styles.susSection}>
              <View style={styles.susHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.susTitle}>🏥 Tratamento Contínuo & Farmácia SUS</Text>
                  <Text style={styles.susSubtitle}>
                    Controle de ciclos de retirada (30, 60, 90 dias) e alertas de nova cota
                  </Text>
                </View>
                <Switch
                  value={isContinuousTreatment}
                  onValueChange={setIsContinuousTreatment}
                  trackColor={{ false: '#CBD5E1', true: '#BAE6FD' }}
                  thumbColor={isContinuousTreatment ? '#0284C7' : '#FFFFFF'}
                />
              </View>

              {isContinuousTreatment && (
                <View style={styles.susFieldsBox}>
                  {/* Origem */}
                  <Text style={styles.label}>Origem da Medicação:</Text>
                  <View style={styles.originRow}>
                    {[
                      { id: 'sus', label: 'Farmácia SUS' },
                      { id: 'popular', label: 'Farmácia Popular' },
                      { id: 'private', label: 'Particular' },
                    ].map(item => (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.originChip, origin === item.id && styles.originChipActive]}
                        onPress={() => setOrigin(item.id as MedicineOrigin)}
                      >
                        <Text
                          style={[
                            styles.originChipText,
                            origin === item.id && styles.originChipTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Ciclo de Retirada */}
                  <Text style={[styles.label, { marginTop: 10 }]}>Ciclo de Retirada:</Text>
                  <View style={styles.cycleRow}>
                    {[30, 60, 90].map(days => (
                      <TouchableOpacity
                        key={days}
                        style={[
                          styles.cycleChip,
                          dispenseCycleDays === days && styles.cycleChipActive,
                        ]}
                        onPress={() => {
                          setDispenseCycleDays(days);
                          if (lastDispensedDate) handleUpdateLastDispense(lastDispensedDate);
                        }}
                      >
                        <Text
                          style={[
                            styles.cycleChipText,
                            dispenseCycleDays === days && styles.cycleChipTextActive,
                          ]}
                        >
                          A cada {days} dias
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Data última e próxima retirada */}
                  <View style={[styles.row, { marginTop: 10 }]}>
                    <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
                      <Text style={styles.label}>Última Retirada</Text>
                      <TextInput
                        style={styles.input}
                        value={lastDispensedDate}
                        onChangeText={handleUpdateLastDispense}
                        placeholder="AAAA-MM-DD"
                        placeholderTextColor="#94A3B8"
                        maxLength={10}
                      />
                    </View>

                    <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
                      <Text style={styles.label}>Próxima Retirada Prevista</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: '#F1F5F9' }]}
                        value={nextDispenseDate}
                        onChangeText={setNextDispenseDate}
                        placeholder="AAAA-MM-DD"
                        placeholderTextColor="#94A3B8"
                        maxLength={10}
                      />
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* 6. INSTRUÇÕES ADICIONAIS */}
            <Text style={styles.sectionHeader}>Instruções & Orientações de Uso</Text>
            <View style={styles.fieldGroup}>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={instructions}
                onChangeText={setInstructions}
                placeholder="Ex: Tomar após o café da manhã com bastante água, evitar ingestão de álcool..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                maxLength={250}
              />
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
  fieldGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  hint: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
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
    minHeight: 70,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  typeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  typeCardActive: {
    backgroundColor: '#F0F9FF',
    borderColor: '#0284C7',
  },
  typeLabel: {
    fontSize: 13,
    color: '#64748B',
    marginLeft: 6,
    fontWeight: '500',
  },
  typeLabelActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  colorsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorCircleActive: {
    borderWidth: 3,
    borderColor: '#0F172A',
  },
  calcSection: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 16,
    padding: 14,
    marginTop: 10,
  },
  calcHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  calcTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0369A1',
  },
  calcDesc: {
    fontSize: 12,
    color: '#0284C7',
    lineHeight: 16,
    marginBottom: 10,
  },
  firstDoseRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  firstDoseInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  nowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 4,
  },
  nowBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  intervalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  intervalChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  intervalChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  intervalChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0369A1',
  },
  intervalChipTextActive: {
    color: '#FFFFFF',
  },
  periodicInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    gap: 8,
  },
  periodicInfoText: {
    flex: 1,
    fontSize: 12,
    color: '#0369A1',
    fontWeight: '600',
  },
  stockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  schedulesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  scheduleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  scheduleTagText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0369A1',
    marginHorizontal: 6,
  },
  removeTimeBtn: {
    padding: 2,
  },
  addTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  addTimeInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  addTimeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  addTimeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
  },
  susSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginTop: 10,
  },
  susHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  susTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  susSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  susFieldsBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  originRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  originChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  originChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  originChipText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  originChipTextActive: {
    color: '#FFFFFF',
  },
  cycleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cycleChip: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  cycleChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  cycleChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  cycleChipTextActive: {
    color: '#FFFFFF',
  },
});
