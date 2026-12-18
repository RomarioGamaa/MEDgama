import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Medicine } from '../types';
import { Sanitizer } from '../security/sanitizer';
import { showPlatformAlert } from '../utils/platformAlert';

interface RestockModalProps {
  visible: boolean;
  medicine: Medicine | null;
  onClose: () => void;
  onConfirm: (medicineId: string, amount: number, note?: string) => void;
}

export const RestockModal: React.FC<RestockModalProps> = ({
  visible,
  medicine,
  onClose,
  onConfirm,
}) => {
  const [amountStr, setAmountStr] = useState<string>('30');
  const [note, setNote] = useState<string>('');

  if (!medicine) return null;

  const quickPills = [10, 20, 30, 60];

  const handleAddQuick = (val: number) => {
    setAmountStr(String(val));
  };

  const handleSave = () => {
    const qty = Sanitizer.cleanPositiveInt(amountStr, 1, 10000, 0);
    if (qty <= 0) {
      showPlatformAlert('Quantidade Inválida', 'Por favor informe uma quantidade válida maior que zero.');
      return;
    }

    const cleanedNote = note ? Sanitizer.cleanInstructions(note) : undefined;
    onConfirm(medicine.id, qty, cleanedNote);
    setAmountStr('30');
    setNote('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.overlay}>
          <View style={styles.modalContent}>
            <View style={styles.header}>
              <View style={styles.titleWrap}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: `${medicine.color || '#0284C7'}20` },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="package-variant-closed"
                    size={24}
                    color={medicine.color || '#0284C7'}
                  />
                </View>
                <View>
                  <Text style={styles.title}>Repor Estoque</Text>
                  <Text style={styles.medName} numberOfLines={1}>
                    {medicine.name}
                  </Text>
                </View>
              </View>

              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <MaterialCommunityIcons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.currentStatus}>
              <Text style={styles.currentStockLabel}>Estoque Atual:</Text>
              <Text style={styles.currentStockValue}>
                {medicine.currentStock} {medicine.unit}
              </Text>
            </View>

            <Text style={styles.sectionLabel}>Atalhos Rápidos de Quantidade:</Text>
            <View style={styles.quickGrid}>
              {quickPills.map(val => (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.quickBtn,
                    amountStr === String(val) && styles.quickBtnActive,
                  ]}
                  onPress={() => handleAddQuick(val)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.quickBtnText,
                      amountStr === String(val) && styles.quickBtnTextActive,
                    ]}
                  >
                    +{val}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Ou digite a quantidade a adicionar:</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                value={amountStr}
                onChangeText={setAmountStr}
                keyboardType="number-pad"
                placeholder="Ex: 30"
                maxLength={6}
              />
              <Text style={styles.inputUnit}>{medicine.unit}</Text>
            </View>

            <TextInput
              style={styles.noteInput}
              value={note}
              onChangeText={setNote}
              placeholder="Observação (ex: Comprado na Farmácia X)"
              placeholderTextColor="#94A3B8"
              maxLength={150}
            />

            {parseInt(amountStr, 10) > 0 && (
              <View style={styles.previewBox}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#059669" />
                <Text style={styles.previewText}>
                  Novo saldo ficará em:{' '}
                  <Text style={styles.previewBold}>
                    {medicine.currentStock + (parseInt(amountStr, 10) || 0)} {medicine.unit}
                  </Text>
                </Text>
              </View>
            )}

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>Adicionar ao Estoque</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  medName: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  currentStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  currentStockLabel: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  currentStockValue: {
    fontSize: 15,
    color: '#0F172A',
    fontWeight: '800',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickBtnActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  quickBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  quickBtnTextActive: {
    color: '#FFFFFF',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '600',
  },
  inputUnit: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  noteInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 14,
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    padding: 10,
    borderRadius: 10,
    marginBottom: 18,
  },
  previewText: {
    fontSize: 12,
    color: '#065F46',
    marginLeft: 6,
  },
  previewBold: {
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  saveBtn: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 4,
  },
});
