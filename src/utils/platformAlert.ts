import { Alert, Platform } from 'react-native';

/**
 * Exibe alerta simples compatível com Web, Android e iOS.
 */
export function showPlatformAlert(title: string, message: string, onOk?: () => void): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.alert(title ? `${title}\n\n${message}` : message);
    }
    if (onOk) onOk();
    return;
  }

  Alert.alert(title, message, [
    { text: 'OK', onPress: onOk },
  ]);
}

/**
 * Exibe diálogo de confirmação compatível com Web (window.confirm) e Android/iOS (Alert.alert).
 */
export function confirmPlatformAction(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  confirmLabel: string = 'Confirmar',
  isDestructive: boolean = false
): void {
  if (Platform.OS === 'web') {
    const confirmed =
      typeof window !== 'undefined'
        ? window.confirm(`${title}\n\n${message}`)
        : true;
    if (confirmed) {
      void onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    {
      text: confirmLabel,
      style: isDestructive ? 'destructive' : 'default',
      onPress: () => {
        void onConfirm();
      },
    },
  ]);
}
