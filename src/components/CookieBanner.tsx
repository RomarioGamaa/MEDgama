import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Modal,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const COOKIE_CONSENT_KEY = 'medgama_cookie_consent_v1';

export type CookieConsentChoice = 'accepted_all' | 'essential_only';

export const CookieBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    let mounted = true;
    const checkConsent = async () => {
      try {
        let saved: string | null = null;
        if (typeof localStorage !== 'undefined') {
          saved = localStorage.getItem(COOKIE_CONSENT_KEY);
        }
        if (!saved) {
          saved = await AsyncStorage.getItem(COOKIE_CONSENT_KEY);
        }
        if (mounted && !saved) {
          setVisible(true);
        }
      } catch {
        if (mounted) setVisible(true);
      }
    };

    checkConsent();
    return () => {
      mounted = false;
    };
  }, []);

  if (Platform.OS !== 'web') {
    return null;
  }

  const handleSaveChoice = async (choice: CookieConsentChoice) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(COOKIE_CONSENT_KEY, choice);
      }
      await AsyncStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch (e) {
      console.warn('Não foi possível salvar preferência de cookies:', e);
    } finally {
      setVisible(false);
    }
  };

  return (
    <>
      {visible && (
        <View style={styles.wrapper} pointerEvents="box-none">
          <View style={styles.bannerCard}>
            <View style={styles.headerRow}>
              <View style={styles.iconWrap}>
                <MaterialCommunityIcons name="shield-check-outline" size={18} color="#0284C7" />
              </View>
              <Text style={styles.title}>Privacidade e Cookies (LGPD)</Text>
            </View>

            <Text style={styles.message}>
              O MEDgama utiliza cookies e armazenamento local essenciais para manter sua sessão autenticada,
              proteger seus dados e sincronizar medicamentos e agenda com segurança.
            </Text>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                onPress={() => setShowPrivacyModal(true)}
                style={styles.policyLinkBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.policyLinkText}>Política de Privacidade</Text>
              </TouchableOpacity>

              <View style={styles.buttonsGroup}>
                <TouchableOpacity
                  style={styles.essentialBtn}
                  onPress={() => handleSaveChoice('essential_only')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.essentialBtnText}>Apenas essenciais</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={() => handleSaveChoice('accepted_all')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.acceptBtnText}>Aceitar todos</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Modal Resumo da Política de Privacidade (LGPD) */}
      <Modal
        visible={showPrivacyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPrivacyModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setShowPrivacyModal(false)}
          />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MaterialCommunityIcons name="shield-lock-outline" size={20} color="#0284C7" />
                <Text style={styles.modalTitle}>Política de Privacidade — MEDgama</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowPrivacyModal(false)}
                style={styles.modalCloseBtn}
              >
                <MaterialCommunityIcons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.policyHeading}>1. Finalidade e Dados Tratados (LGPD)</Text>
              <Text style={styles.policyParagraph}>
                O MEDgama coleta e armazena exclusivamente os dados necessários para o gerenciamento dos
                seus medicamentos, horários de doses, controle de estoque e agenda de consultas/exames,
                além de informações básicas de autenticação (e-mail e identificador de conta).
              </Text>

              <Text style={styles.policyHeading}>2. Cookies e Armazenamento Local</Text>
              <Text style={styles.policyParagraph}>
                Utilizamos armazenamento local (localStorage/AsyncStorage) e cookies estritamente
                necessários para manter seu login ativo (incluindo OAuth com Google via Supabase),
                garantir funcionamento offline e registrar sua preferência de privacidade. Não vendemos
                nem compartilhamos dados de saúde com anunciantes ou terceiros.
              </Text>

              <Text style={styles.policyHeading}>3. Segurança e Integridade</Text>
              <Text style={styles.policyParagraph}>
                Os registros locais contam com verificação de integridade SHA-256 contra adulterações, e
                a sincronização em nuvem no Supabase utiliza comunicação criptografada (HTTPS/TLS) com
                políticas de Row Level Security (RLS) restritas ao seu usuário autenticado.
              </Text>

              <Text style={styles.policyHeading}>4. Seus Direitos</Text>
              <Text style={styles.policyParagraph}>
                Você pode editar, exportar em backup assinado ou excluir seus medicamentos, agendamentos
                e registros a qualquer momento dentro do próprio aplicativo, bem como encerrar sua sessão
                ou utilizar o modo local offline.
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.modalConfirmBtn}
              onPress={() => setShowPrivacyModal(false)}
            >
              <Text style={styles.modalConfirmBtnText}>Entendi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 72,
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 999,
  },
  bannerCard: {
    width: '100%',
    maxWidth: 680,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  message: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  policyLinkBtn: {
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  policyLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284C7',
    textDecorationLine: 'underline',
  },
  buttonsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  essentialBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  essentialBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  acceptBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#0284C7',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  acceptBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 1100,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    width: '100%',
    maxWidth: 480,
    maxHeight: '82%',
    padding: 18,
    zIndex: 1101,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  modalBody: {
    marginBottom: 14,
  },
  policyHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
    marginBottom: 4,
  },
  policyParagraph: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  modalConfirmBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  modalConfirmBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
