import { Platform } from 'react-native';
import * as Font from 'expo-font';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

let isLoaded = false;

export async function ensureIconsLoaded(): Promise<boolean> {
  if (isLoaded) return true;

  // 1. Injeção explícita no DOM para Web (Vercel, PWA, navegadores desktop e mobile)
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const styleId = 'medgama-mdi-fonts';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        @font-face {
          font-family: 'MaterialCommunityIcons';
          src: url('https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/fonts/materialdesignicons-webfont.woff2') format('woff2'),
               url('https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/fonts/materialdesignicons-webfont.ttf') format('truetype');
          font-weight: normal;
          font-style: normal;
          font-display: block;
        }
        @font-face {
          font-family: 'material-community';
          src: url('https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/fonts/materialdesignicons-webfont.woff2') format('woff2'),
               url('https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/fonts/materialdesignicons-webfont.ttf') format('truetype');
          font-weight: normal;
          font-style: normal;
          font-display: block;
        }
      `;
      document.head.appendChild(style);
    }
  }

  // 2. Carregamento explícito via expo-font
  try {
    await Font.loadAsync({
      'MaterialCommunityIcons': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf'),
      'material-community': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf'),
      ...(MaterialCommunityIcons.font || {}),
    });
    isLoaded = true;
    return true;
  } catch (err) {
    console.warn('Aviso no carregamento de fontes (fallback web ativo):', err);
    isLoaded = true;
    return true;
  }
}
