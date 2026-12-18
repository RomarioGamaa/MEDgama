import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AuthService } from '../services/supabase';
import { MigrationService } from '../services/migration';
import { AuthUser } from '../types';
import { showPlatformAlert } from '../utils/platformAlert';

interface AuthModalProps {
  visible: boolean;
  onClose: () => void;
  onAuthSuccess: (user: AuthUser, migratedCount: number) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  visible,
  onClose,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFinishAuth = async (user: AuthUser) => {
    // Executa migração segura de dados locais para a nuvem
    let count = 0;
    try {
      const res = await MigrationService.migrateLocalDataToCloud(user);
      count = res.migratedCount;
    } catch (e) {
      console.warn('Erro migração:', e);
    }

    setIsLoading(false);
    onAuthSuccess(user, count);
    onClose();
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    if (!email.trim()) {
      setErrorMessage('Por favor, informe seu e-mail.');
      return;
    }

    if (mode === 'forgot') {
      setIsLoading(true);
      const res = await AuthService.resetPassword(email.trim());
      setIsLoading(false);
      if (res.success) {
        showPlatformAlert(
          'E-mail Enviado!',
          'Enviamos um link para você redefinir sua senha. Verifique sua caixa de entrada e spam.',
          () => setMode('login')
        );
      } else {
        setErrorMessage(res.error || 'Erro ao solicitar recuperação de senha.');
      }
      return;
    }

    if (!password || password.length < 6) {
      setErrorMessage('A senha deve conter no mínimo 6 caracteres.');
      return;
    }

    setIsLoading(true);

    if (mode === 'signup') {
      const res = await AuthService.signUp(email.trim(), password, name.trim());
      if (res.user) {
        await handleFinishAuth(res.user);
      } else {
        setIsLoading(false);
        setErrorMessage(res.error || 'Erro ao criar conta.');
      }
    } else {
      const res = await AuthService.signIn(email.trim(), password);
      if (res.user) {
        await handleFinishAuth(res.user);
      } else {
        setIsLoading(false);
        setErrorMessage(res.error || 'E-mail ou senha incorretos.');
      }
    }
  };

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    setErrorMessage(null);
    const res = await AuthService.signInWithGoogle();
    if (res.user) {
      setIsGoogleLoading(false);
      await handleFinishAuth(res.user);
    } else if (res.pendingRedirect) {
      // Na Web o navegador está redirecionando para a página do Google
      return;
    } else if (res.error) {
      setIsGoogleLoading(false);
      setErrorMessage(res.error);
    } else {
      setIsGoogleLoading(false);
    }
  };

  const handleGuestMode = async () => {
    setIsLoading(true);
    const guest = await AuthService.continueAsGuest();
    setIsLoading(false);
    onAuthSuccess(guest, 0);
    onClose();
  };

  const busy = isLoading || isGoogleLoading;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetContainer}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {/* Top Bar com fechar */}
            <View style={styles.topRow}>
              <View style={styles.brandRow}>
                <View style={styles.logoBadge}>
                  <MaterialCommunityIcons name="pill" size={20} color="#FFFFFF" />
                </View>
                <Text style={styles.brandText}>MEDgama</Text>
              </View>

              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <MaterialCommunityIcons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Alternador Entrar / Cadastrar */}
            {mode !== 'forgot' ? (
              <View style={styles.tabContainer}>
                <TouchableOpacity
                  style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
                  onPress={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                >
                  <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                    Entrar
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabBtn, mode === 'signup' && styles.tabBtnActive]}
                  onPress={() => {
                    setMode('signup');
                    setErrorMessage(null);
                  }}
                >
                  <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>
                    Criar Conta
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.forgotHeader}>
                <TouchableOpacity onPress={() => setMode('login')} style={styles.backBtn}>
                  <MaterialCommunityIcons name="arrow-left" size={20} color="#0284C7" />
                  <Text style={styles.backBtnText}>Voltar ao login</Text>
                </TouchableOpacity>
                <Text style={styles.forgotTitle}>Recuperar Senha</Text>
                <Text style={styles.forgotDesc}>
                  Informe seu e-mail cadastrado para receber as instruções de redefinição de senha.
                </Text>
              </View>
            )}

            {/* Mensagem de Erro */}
            {errorMessage ? (
              <View style={styles.errorBox}>
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Campos do Formulário */}
            {mode === 'signup' && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Seu Nome</Text>
                <View style={styles.inputWrapper}>
                  <MaterialCommunityIcons name="account-outline" size={20} color="#64748B" />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Nome completo"
                    placeholderTextColor="#94A3B8"
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>E-mail</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons name="email-outline" size={20} color="#64748B" />
                <TextInput
                  style={styles.textInput}
                  placeholder="seu@email.com"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            {mode !== 'forgot' && (
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.inputLabel}>Senha</Text>
                  {mode === 'login' && (
                    <TouchableOpacity onPress={() => setMode('forgot')}>
                      <Text style={styles.forgotLink}>Esqueceu a senha?</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={styles.inputWrapper}>
                  <MaterialCommunityIcons name="lock-outline" size={20} color="#64748B" />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                </View>
              </View>
            )}

            {/* Botão Principal de Ação */}
            <TouchableOpacity
              style={[styles.primaryBtn, busy && styles.btnDisabled]}
              onPress={handleSubmit}
              disabled={busy}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {mode === 'login' ? 'Entrar no MEDgama' : mode === 'signup' ? 'Cadastrar e Sincronizar' : 'Enviar Link'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Divisor OU */}
            {mode !== 'forgot' && (
              <>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OU</Text>
                  <View style={styles.dividerLine} />
                </View>

                {/* Botão Google */}
                <TouchableOpacity
                  style={[styles.googleBtn, busy && styles.btnDisabled]}
                  onPress={handleGoogleLogin}
                  disabled={busy}
                  activeOpacity={0.8}
                >
                  {isGoogleLoading ? (
                    <>
                      <ActivityIndicator color="#0284C7" size="small" />
                      <Text style={styles.googleBtnText}>Conectando com Google...</Text>
                    </>
                  ) : (
                    <>
                      <MaterialCommunityIcons name="google" size={20} color="#EA4335" />
                      <Text style={styles.googleBtnText}>Conectar com Google</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Continuar como convidado offline */}
                <TouchableOpacity
                  style={styles.guestBtn}
                  onPress={handleGuestMode}
                  disabled={busy}
                >
                  <MaterialCommunityIcons name="cellphone-check" size={16} color="#64748B" />
                  <Text style={styles.guestBtnText}>Continuar sem login (Uso Offline)</Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.privacyNote}>
              <MaterialCommunityIcons name="shield-check" size={14} color="#059669" />
              <Text style={styles.privacyText}>
                Seus dados de saúde são criptografados com padrões rígidos de privacidade (LGPD).
              </Text>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
  },
  scrollContent: {
    padding: 20,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#0284C7',
    fontWeight: '700',
  },
  forgotHeader: {
    marginBottom: 16,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  backBtnText: {
    fontSize: 13,
    color: '#0284C7',
    fontWeight: '600',
  },
  forgotTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  forgotDesc: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
    gap: 6,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  inputGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  forgotLink: {
    fontSize: 12,
    color: '#0284C7',
    fontWeight: '600',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  primaryBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  btnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  googleBtnText: {
    color: '#1E293B',
    fontWeight: '700',
    fontSize: 14,
  },
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 8,
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  guestBtnText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    gap: 6,
    paddingHorizontal: 10,
  },
  privacyText: {
    fontSize: 11,
    color: '#059669',
    textAlign: 'center',
    fontWeight: '500',
  },
});
