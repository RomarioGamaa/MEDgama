import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import * as Linking from 'expo-linking';
import { AuthUser } from '../types';

WebBrowser.maybeCompleteAuthSession();

// Leitura limpa das variáveis de ambiente do Expo
const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const rawKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabaseUrl = rawUrl.trim();
export const supabaseAnonKey = rawKey.trim();

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('demo.supabase.co') &&
  supabaseAnonKey !== 'demo-anon-key';

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  }
);

export const GUEST_STORAGE_KEY = 'medgama_guest_user';

function mapSupabaseUser(user: any): AuthUser {
  return {
    id: user.id,
    email: user.email || '',
    name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0],
    avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture,
    isGuest: false,
  };
}

function extractAuthParamsFromUrl(url: string): {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  errorDescription: string | null;
} {
  try {
    const parsed = new URL(url);
    const hashParams = new URLSearchParams(parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash);
    const queryParams = parsed.searchParams;

    return {
      code: queryParams.get('code') || hashParams.get('code'),
      accessToken: hashParams.get('access_token') || queryParams.get('access_token'),
      refreshToken: hashParams.get('refresh_token') || queryParams.get('refresh_token'),
      errorDescription:
        queryParams.get('error_description') ||
        hashParams.get('error_description') ||
        queryParams.get('error') ||
        hashParams.get('error'),
    };
  } catch {
    return { code: null, accessToken: null, refreshToken: null, errorDescription: null };
  }
}

export const AuthService = {
  // Retorna usuário logado real do Supabase ou sessão offline de convidado
  async getCurrentUser(): Promise<AuthUser | null> {
    try {
      if (isSupabaseConfigured) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
          return mapSupabaseUser(session.user);
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
          return mapSupabaseUser(user);
        }
      }

      // Checa sessão local de convidado se não houver usuário Supabase ativo
      const guestData = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
      if (guestData) {
        return JSON.parse(guestData);
      }

      return null;
    } catch {
      return null;
    }
  },

  // Cadastro real por e-mail e senha no Supabase
  async signUp(email: string, password: string, name?: string): Promise<{ user: AuthUser | null; error?: string }> {
    try {
      if (!isSupabaseConfigured) {
        return {
          user: null,
          error: 'Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env.',
        };
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: name?.trim() || email.split('@')[0] },
        },
      });

      if (error) {
        return { user: null, error: error.message };
      }

      if (data.user) {
        const u = mapSupabaseUser({
          ...data.user,
          user_metadata: {
            ...data.user.user_metadata,
            full_name: name?.trim() || data.user.user_metadata?.full_name || email.split('@')[0],
          },
        });
        await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
        return { user: u };
      }

      return { user: null, error: 'Não foi possível concluir o cadastro.' };
    } catch (e: any) {
      return { user: null, error: e.message || 'Erro ao criar conta no Supabase.' };
    }
  },

  // Login real por e-mail e senha no Supabase
  async signIn(email: string, password: string): Promise<{ user: AuthUser | null; error?: string }> {
    try {
      if (!isSupabaseConfigured) {
        return {
          user: null,
          error: 'Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env.',
        };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { user: null, error: error.message };
      }

      if (data.user) {
        const u = mapSupabaseUser(data.user);
        await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
        return { user: u };
      }

      return { user: null, error: 'Credenciais inválidas.' };
    } catch (e: any) {
      return { user: null, error: e.message || 'Erro ao realizar login no Supabase.' };
    }
  },

  // Autenticação Real com Google (OAuth via Supabase) para Web e Mobile
  async signInWithGoogle(): Promise<{ user: AuthUser | null; error?: string; pendingRedirect?: boolean }> {
    try {
      if (!isSupabaseConfigured) {
        return {
          user: null,
          error: 'Supabase não configurado. Configure as chaves de conexão com o Supabase no .env.',
        };
      }

      if (Platform.OS === 'web') {
        const redirectTo = typeof window !== 'undefined' ? window.location.origin : '';
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            queryParams: {
              access_type: 'offline',
              prompt: 'select_account',
            },
          },
        });
        if (error) {
          return { user: null, error: error.message };
        }
        // Redirecionamento em andamento; sessão será capturada automaticamente ao retornar para o origin
        return { user: null, pendingRedirect: true };
      }

      // Android / iOS: usa expo-auth-session (makeRedirectUri) + expo-web-browser
      const redirectTo = makeRedirectUri({
        scheme: 'medgama',
        path: 'auth/callback',
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        return { user: null, error: error.message };
      }

      if (!data?.url) {
        return { user: null, error: 'Não foi possível obter a URL de autenticação do Google.' };
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type === 'success' && result.url) {
        const { code, accessToken, refreshToken, errorDescription } = extractAuthParamsFromUrl(result.url);

        if (errorDescription) {
          return { user: null, error: decodeURIComponent(errorDescription) };
        }

        if (code) {
          const { data: sessionData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            return { user: null, error: exchangeError.message };
          }
          if (sessionData.user) {
            await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
            return { user: mapSupabaseUser(sessionData.user) };
          }
        }

        if (accessToken && refreshToken) {
          const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            return { user: null, error: sessionError.message };
          }
          if (sessionData.user) {
            await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
            return { user: mapSupabaseUser(sessionData.user) };
          }
        }

        // Fallback: verifica se a sessão já foi estabelecida no cliente
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
          return { user: mapSupabaseUser(session.user) };
        }

        return { user: null, error: 'Sessão não retornada pelo provedor Google.' };
      }

      if (result.type === 'cancel' || result.type === 'dismiss') {
        return { user: null, error: 'Login com Google cancelado pelo usuário.' };
      }

      return { user: null, error: 'Não foi possível concluir a autenticação com o Google.' };
    } catch (e: any) {
      return { user: null, error: e.message || 'Erro na autenticação com Google.' };
    }
  },

  // Recuperação de senha real via Supabase
  async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      if (!isSupabaseConfigured) {
        return {
          success: false,
          error: 'Supabase não configurado. Verifique as credenciais no .env.',
        };
      }

      const redirectUrl = Platform.OS === 'web'
        ? (typeof window !== 'undefined' ? window.location.origin : '')
        : Linking.createURL('auth/reset-password');

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl,
      });

      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Erro ao enviar e-mail de recuperação.' };
    }
  },

  // Continuar offline como convidado (armazenamento local)
  async continueAsGuest(): Promise<AuthUser> {
    const guestUser: AuthUser = {
      id: 'local-guest',
      email: 'convidado@medgama.local',
      name: 'Uso Local Offline',
      isGuest: true,
    };
    await AsyncStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guestUser));
    return guestUser;
  },

  // Sair da conta de forma limpa
  async signOut(): Promise<void> {
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
    } catch (e) {
      console.warn('Erro ao sair do Supabase:', e);
    }

    try {
      await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
      if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.startsWith('sb-') || key.includes('supabase') || key.includes('medgama_guest'))) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
      }
    } catch (e) {
      console.warn('Erro ao limpar dados locais no logout:', e);
    }
  },
};
