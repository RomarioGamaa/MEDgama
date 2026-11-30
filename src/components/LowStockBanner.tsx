import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Medicine } from '../types';

interface LowStockBannerProps {
  lowStockMedicines: Medicine[];
  onPress: () => void;
}

export const LowStockBanner: React.FC<LowStockBannerProps> = ({ lowStockMedicines, onPress }) => {
  if (lowStockMedicines.length === 0) return null;

  const count = lowStockMedicines.length;
  const names = lowStockMedicines.map(m => m.name).join(', ');

  return (
    <TouchableOpacity
      style={styles.banner}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.iconCircle}>
        <MaterialCommunityIcons name="alert-decagram" size={22} color="#DC2626" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>
          {count === 1 ? '1 Medicamento com estoque baixo!' : `${count} Medicamentos com estoque baixo!`}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {names}
        </Text>
      </View>
      <View style={styles.actionBtn}>
        <Text style={styles.actionText}>Ver</Text>
        <MaterialCommunityIcons name="chevron-right" size={16} color="#DC2626" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    padding: 12,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
  },
  subtitle: {
    fontSize: 11,
    color: '#B91C1C',
    marginTop: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 6,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
});
