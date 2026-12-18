import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PinLockService, PinState } from '../security/pinLock';
import { StorageService } from '../services/storage';
import { showPlatformAlert } from '../utils/platformAlert';

interface SecurityViewProps {
  pinState: PinState;
  onRefreshPinState: () => void;
}

export const SecurityView: React.FC<SecurityViewProps> = ({
  pinState,
  onRefreshPinState,
}) => {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [currentPinToDisable, setCurrentPinToDisable] = useState('');
  const [isConfiguringPin, setIsConfiguringPin] = useState(false);
  const [backupText, setBackupText] = useState('');
  const [showBackupImport, setShowBackupImport] = useState(false);

  const handleSaveNewPin = async () => {
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      showPlatformAlert('PIN Inválido', 'O PIN deve ser composto exatamente por 4 números.');
      return;
    }
    if (newPin !== confirmPin) {
      showPlatformAlert('Erro', 'Os PINs digitados não coincidem.');
      return;
    }

    const ok = await PinLockService.setPin(newPin);
    if (ok) {
      showPlatformAlert('Sucesso', 'Bloqueio por PIN ativado com sucesso! O MedGama agora está protegido.');
      setNewPin('');
      setConfirmPin('');
      setIsConfiguringPin(false);
      onRefreshPinState();
    } else {
      showPlatformAlert('Erro', 'Não foi possível salvar o PIN.');
    }
  };

  const handleDisablePin = async () => {
    if (currentPinToDisable.length !== 4) {
      showPlatformAlert('Atenção', 'Digite o PIN atual de 4 dígitos para desativar.');
      return;
    }

    const ok = await PinLockService.disablePin(currentPinToDisable);
    if (ok) {
      showPlatformAlert('PIN Desativado', 'A proteção por PIN foi removida.');
      setCurrentPinToDisable('');
      onRefreshPinState();
    } else {
      showPlatformAlert('PIN Incorreto', 'O PIN informado não confere.');
    }
  };

  const handleExportBackup = async () => {
    try {
      await StorageService.exportBackup();
      showPlatformAlert(
        'Backup Criptografado Gerado!',
        'O backup assinado digitalmente foi gerado com sucesso para garantir a segurança dos seus dados.'
      );
    } catch {
      showPlatformAlert('Erro', 'Não foi possível exportar os dados.');
    }
  };

  const handleImportBackup = async () => {
    if (!backupText.trim()) {
      showPlatformAlert('Atenção', 'Cole o texto do backup antes de restaurar.');
      return;
    }

    const res = await StorageService.importBackup(backupText.trim());
    if (res.success) {
      showPlatformAlert('Sucesso', res.message);
      setBackupText('');
      setShowBackupImport(false);
    } else {
      showPlatformAlert('Erro de Segurança', res.message);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header de Segurança */}
      <View style={styles.heroBanner}>
        <View style={styles.heroIconBox}>
          <MaterialCommunityIcons name="shield-lock" size={32} color="#FFFFFF" />
        </View>
        <Text style={styles.heroTitle}>Central de Segurança MedGama</Text>
        <Text style={styles.heroSubtitle}>
          Proteção de dados médicos, criptografia local e blindagem contra ataques
        </Text>
      </View>

      {/* Camadas de Segurança Ativas */}
      <Text style={styles.sectionTitle}>Status de Proteção do Aplicativo</Text>

      <View style={styles.securityGrid}>
        <View style={styles.securityItem}>
          <MaterialCommunityIcons name="check-decagram" size={22} color="#059669" />
          <View style={styles.itemTextWrap}>
            <Text style={styles.itemTitle}>Criptografia & Checksums SHA-256</Text>
            <Text style={styles.itemDesc}>
              Cada registro possui assinatura criptográfica para impedir manipulação indevida ou
              adulteração de banco de dados.
            </Text>
          </View>
        </View>

        <View style={styles.securityItem}>
          <MaterialCommunityIcons name="check-decagram" size={22} color="#059669" />
          <View style={styles.itemTextWrap}>
            <Text style={styles.itemTitle}>Proteção contra Extração USB (`allowBackup: false`)</Text>
            <Text style={styles.itemDesc}>
              Bloqueia ferramentas de extração física e depuração adb para proteger seu histórico de
              saúde.
            </Text>
          </View>
        </View>

        <View style={styles.securityItem}>
          <MaterialCommunityIcons name="check-decagram" size={22} color="#059669" />
          <View style={styles.itemTextWrap}>
            <Text style={styles.itemTitle}>Tráfego Seguro Obrigatório (`usesCleartextTraffic: false`)</Text>
            <Text style={styles.itemDesc}>
              Impede tráfego não criptografado HTTP, blindando contra ataques Man-in-the-Middle (MITM).
            </Text>
          </View>
        </View>

        <View style={styles.securityItem}>
          <MaterialCommunityIcons name="check-decagram" size={22} color="#059669" />
          <View style={styles.itemTextWrap}>
            <Text style={styles.itemTitle}>Sanitização Ativa de Entradas (Anti-XSS / Injection)</Text>
            <Text style={styles.itemDesc}>
              Nenhum script, comando malicioso ou caractere perigoso é aceito nos campos de cadastro.
            </Text>
          </View>
        </View>
      </View>

      {/* Bloqueio por PIN */}
      <Text style={styles.sectionTitle}>Privacidade Pessoal: Bloqueio por PIN</Text>
      <View style={styles.pinCard}>
        <View style={styles.pinHeader}>
          <View style={styles.pinTitleRow}>
            <MaterialCommunityIcons
              name={pinState.enabled ? 'lock' : 'lock-open-outline'}
              size={24}
              color={pinState.enabled ? '#059669' : '#64748B'}
            />
            <View style={{ marginLeft: 10 }}>
              <Text style={styles.pinTitle}>Bloqueio de Acesso com Senha</Text>
              <Text style={styles.pinSubtitle}>
                {pinState.enabled
                  ? 'Ativado: O MedGama exige PIN de 4 dígitos para abrir'
                  : 'Desativado: O aplicativo abre diretamente'}
              </Text>
            </View>
          </View>
        </View>

        {!pinState.enabled ? (
          !isConfiguringPin ? (
            <TouchableOpacity
              style={styles.enablePinBtn}
              onPress={() => setIsConfiguringPin(true)}
            >
              <MaterialCommunityIcons name="plus-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.enablePinBtnText}>Configurar PIN de 4 dígitos</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.pinForm}>
              <Text style={styles.inputLabel}>Digite o novo PIN (4 dígitos):</Text>
              <TextInput
                style={styles.pinInput}
                value={newPin}
                onChangeText={setNewPin}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
                placeholder="****"
              />

              <Text style={styles.inputLabel}>Confirme o novo PIN:</Text>
              <TextInput
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={setConfirmPin}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
                placeholder="****"
              />

              <View style={styles.pinActions}>
                <TouchableOpacity
                  style={styles.cancelPinBtn}
                  onPress={() => setIsConfiguringPin(false)}
                >
                  <Text style={styles.cancelPinText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.savePinBtn} onPress={handleSaveNewPin}>
                  <Text style={styles.savePinText}>Ativar PIN</Text>
                </TouchableOpacity>
              </View>
            </View>
          )
        ) : (
          <View style={styles.disablePinBox}>
            <Text style={styles.inputLabel}>Para desativar o PIN, digite a senha atual:</Text>
            <View style={styles.disableRow}>
              <TextInput
                style={[styles.pinInput, { flex: 1, marginBottom: 0 }]}
                value={currentPinToDisable}
                onChangeText={setCurrentPinToDisable}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
                placeholder="****"
              />
              <TouchableOpacity style={styles.disableBtn} onPress={handleDisablePin}>
                <Text style={styles.disableBtnText}>Desativar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Backup Seguro */}
      <Text style={styles.sectionTitle}>Backup Criptografado & Portabilidade</Text>
      <View style={styles.backupCard}>
        <Text style={styles.backupDesc}>
          Exporte seus medicamentos e histórico para uma cópia de segurança assinada
          criptograficamente, permitindo restauração segura em outro aparelho.
        </Text>

        <TouchableOpacity style={styles.backupBtn} onPress={handleExportBackup}>
          <MaterialCommunityIcons name="cloud-download-outline" size={20} color="#0284C7" />
          <Text style={styles.backupBtnText}>Exportar Backup Assinado</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.importToggleBtn}
          onPress={() => setShowBackupImport(!showBackupImport)}
        >
          <Text style={styles.importToggleText}>
            {showBackupImport ? 'Ocultar importador' : 'Restaurar dados de um backup'}
          </Text>
        </TouchableOpacity>

        {showBackupImport && (
          <View style={styles.importBox}>
            <TextInput
              style={styles.backupTextArea}
              value={backupText}
              onChangeText={setBackupText}
              placeholder="Cole aqui o conteúdo assinado do backup..."
              multiline
            />
            <TouchableOpacity style={styles.doImportBtn} onPress={handleImportBackup}>
              <Text style={styles.doImportBtnText}>Validar & Restaurar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
  },
  heroBanner: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  heroIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
    marginTop: 10,
  },
  securityGrid: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
    marginBottom: 20,
  },
  securityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  itemTextWrap: {
    marginLeft: 10,
    flex: 1,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 15,
  },
  pinCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  pinHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pinTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pinTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  pinSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  enablePinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284C7',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 14,
    gap: 6,
  },
  enablePinBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  pinForm: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  pinInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    letterSpacing: 8,
    textAlign: 'center',
    marginBottom: 10,
  },
  pinActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelPinBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelPinText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 13,
  },
  savePinBtn: {
    flex: 2,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    alignItems: 'center',
  },
  savePinText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  disablePinBox: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  disableRow: {
    flexDirection: 'row',
    gap: 8,
  },
  disableBtn: {
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  disableBtnText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
  },
  backupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  backupDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginBottom: 12,
  },
  backupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 8,
  },
  backupBtnText: {
    color: '#0284C7',
    fontWeight: '700',
    fontSize: 13,
  },
  importToggleBtn: {
    marginTop: 10,
    alignItems: 'center',
  },
  importToggleText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  importBox: {
    marginTop: 12,
  },
  backupTextArea: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  doImportBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  doImportBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
