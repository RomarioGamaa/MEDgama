import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AuthUser } from '../types';

interface HeaderProps {
  user: AuthUser | null;
  lowStockCount: number;
  onTestNotification: () => void;
  onOpenProfile: () => void;
  onOpenSecurity: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  lowStockCount,
  onTestNotification,
  onOpenProfile,
  onOpenSecurity,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <View style={styles.logoBadge}>
          <MaterialCommunityIcons name="pill" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.textContainer}>
          <View style={styles.nameLockRow}>
            <Text style={styles.appName}>MEDgama</Text>
            <TouchableOpacity onPress={onOpenSecurity} style={styles.shieldBadge}>
              <MaterialCommunityIcons name="shield-check" size={14} color="#059669" />
              <Text style={styles.shieldText}>Seguro</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.subtitle}>Saúde, Lembretes & Farmácia</Text>
        </View>
      </View>

      <View style={styles.rightActions}>
        {/* Botão de Perfil / Conectar Conta */}
        <TouchableOpacity style={styles.userBtn} onPress={onOpenProfile} activeOpacity={0.7}>
          <MaterialCommunityIcons
            name={user && !user.isGuest ? 'account-check' : 'account-circle-outline'}
            size={22}
            color={user && !user.isGuest ? '#0284C7' : '#64748B'}
          />
        </TouchableOpacity>

        {/* Botão de Teste de Notificações */}
        <TouchableOpacity
          style={styles.notificationBtn}
          onPress={onTestNotification}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="bell-ring-outline" size={20} color="#0284C7" />
          {lowStockCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{lowStockCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  textContainer: {
    marginLeft: 10,
  },
  nameLockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  shieldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
    gap: 3,
  },
  shieldText: {
    fontSize: 9,
    color: '#059669',
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
});
