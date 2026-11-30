import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Vibration,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PinLockService } from '../security/pinLock';

interface PinLockModalProps {
  visible: boolean;
  onUnlocked: () => void;
}

export const PinLockModal: React.FC<PinLockModalProps> = ({ visible, onUnlocked }) => {
  const [digits, setDigits] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePressDigit = async (num: string) => {
    if (digits.length >= 4) return;
    const newDigits = digits + num;
    setDigits(newDigits);
    setErrorMessage(null);

    if (newDigits.length === 4) {
      const res = await PinLockService.verifyPin(newDigits);
      if (res.success) {
        setDigits('');
        onUnlocked();
      } else {
        Vibration.vibrate(200);
        setErrorMessage(res.error || 'PIN incorreto');
        setDigits('');
      }
    }
  };

  const handleDelete = () => {
    setDigits(digits.slice(0, -1));
    setErrorMessage(null);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons name="shield-lock" size={48} color="#0284C7" />
          </View>

          <Text style={styles.title}>MedGama Bloqueado</Text>
          <Text style={styles.subtitle}>Digite o PIN de 4 dígitos para acessar seus medicamentos</Text>

          {/* Indicador visual de 4 pontos */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map(i => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i < digits.length && styles.dotFilled,
                  errorMessage && styles.dotError,
                ]}
              />
            ))}
          </View>

          {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

          {/* Teclado numérico */}
          <View style={styles.keypad}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['', '0', 'del'],
            ].map((row, rIndex) => (
              <View key={rIndex} style={styles.keyRow}>
                {row.map((item, cIndex) => {
                  if (item === '') {
                    return <View key={cIndex} style={styles.keyPlaceholder} />;
                  }
                  if (item === 'del') {
                    return (
                      <TouchableOpacity
                        key={cIndex}
                        style={styles.keyBtn}
                        onPress={handleDelete}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="backspace-outline" size={24} color="#0F172A" />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={cIndex}
                      style={styles.keyBtn}
                      onPress={() => handlePressDigit(item)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.keyNumber}>{item}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  dotError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEE2E2',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 14,
    textAlign: 'center',
  },
  keypad: {
    width: '100%',
    maxWidth: 280,
    gap: 12,
    marginTop: 10,
  },
  keyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keyBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyPlaceholder: {
    width: 68,
    height: 68,
  },
  keyNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
});
