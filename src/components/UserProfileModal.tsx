import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AuthUser } from '../types';
import { AuthService, isSupabaseConfigured } from '../services/supabase';

interface UserProfileModalProps {
  visible: boolean;
  user: AuthUser | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  visible,
  user,
  onClose,
  onOpenAuth,
  onLogout,
}) => {
  if (!user) return null;

  const handleSignOut = () => {
    Alert.alert(
      'Sair da Conta',
      'Deseja realmente sair da sua conta no MEDgama? Seus dados salvos no aparelho continuarão preservados.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: async () => {
            await AuthService.signOut();
            onLogout();
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalBox}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Perfil do Usuário</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Avatar e Dados */}
          <View style={styles.profileSection}>
            <View style={styles.avatarCircle}>
              <MaterialCommunityIcons
                name={user.isGuest ? 'account-outline' : 'account-check'}
                size={36}
                color="#0284C7"
              />
            </View>

            <Text style={styles.userName}>{user.name || 'Usuário MEDgama'}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>

            <View
              style={[
                styles.badgeStatus,
                user.isGuest ? styles.badgeGuest : styles.badgeSync,
              ]}
            >
              <MaterialCommunityIcons
                name={user.isGuest ? 'cellphone' : 'cloud-check'}
                size={14}
                color={user.isGuest ? '#D97706' : '#059669'}
              />
              <Text
                style={[
                  styles.badgeStatusText,
                  user.isGuest ? styles.textGuest : styles.textSync,
                ]}
              >
                {user.isGuest
                  ? 'Modo Convidado (Armazenamento Local)'
                  : isSupabaseConfigured
                  ? 'Sincronizado na Nuvem (Supabase)'
                  : 'Sessão Ativa'}
              </Text>
            </View>
          </View>

          {/* Ação: se for convidado, convida a cadastrar */}
          {user.isGuest ? (
            <TouchableOpacity
              style={styles.connectAccountBtn}
              onPress={() => {
                onClose();
                onOpenAuth();
              }}
            >
              <MaterialCommunityIcons name="cloud-upload-outline" size={20} color="#FFFFFF" />
              <Text style={styles.connectAccountText}>Criar Conta / Conectar Nuvem</Text>
            </TouchableOpacity>
          ) : null}

          {/* Logout */}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
            <MaterialCommunityIcons name="logout" size={18} color="#DC2626" />
            <Text style={styles.logoutText}>Sair da Conta</Text>
          </TouchableOpacity>
        </View>
      </View>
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
  modalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxWidth: 380,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#BAE6FD',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  userEmail: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  badgeStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 10,
    gap: 6,
  },
  badgeGuest: {
    backgroundColor: '#FEF3C7',
  },
  badgeSync: {
    backgroundColor: '#D1FAE5',
  },
  badgeStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textGuest: {
    color: '#B45309',
  },
  textSync: {
    color: '#059669',
  },
  connectAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginBottom: 10,
  },
  connectAccountText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  logoutText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
  },
});
