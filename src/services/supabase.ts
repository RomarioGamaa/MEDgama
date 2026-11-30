import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { AuthUser } from '../types';

WebBrowser.maybeCompleteAuthSession();

// Lê variáveis de ambiente do Expo
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://demo.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('demo.supabase.co') &&
  supabaseAnonKey !== 'demo-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

const GUEST_STORAGE_KEY = 'medgama_guest_user';

export const AuthService = {
  // Retorna usuário logado (seja via Supabase ou Convidado Offline)
  async getCurrentUser(): Promise<AuthUser | null> {
    try {
      if (isSupabaseConfigured) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          return {
            id: user.id,
            email: user.email || '',
            name: user.user_metadata?.full_name || user.email?.split('@')[0],
            avatarUrl: user.user_metadata?.avatar_url,
            isGuest: false,
          };
        }
      }

      // Checa sessão local de convidado ou login offline
      const guestData = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
      if (guestData) {
        return JSON.parse(guestData);
      }

      return null;
    } catch {
      return null;
    }
  },

  // Cadastro por e-mail e senha
  async signUp(email: string, password: string, name?: string): Promise<{ user: AuthUser | null; error?: string }> {
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name || email.split('@')[0] },
          },
        });

        if (error) return { user: null, error: error.message };
        if (data.user) {
          const u: AuthUser = {
            id: data.user.id,
            email: data.user.email || email,
            name: name || email.split('@')[0],
            isGuest: false,
          };
          await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
          return { user: u };
        }
      }

      // Modo local / demonstração
      const u: AuthUser = {
        id: `user-${Date.now()}`,
        email,
        name: name || email.split('@')[0],
        isGuest: false,
      };
      await AsyncStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(u));
      return { user: u };
    } catch (e: any) {
      return { user: null, error: e.message || 'Erro ao criar conta.' };
    }
  },

  // Login por e-mail e senha
  async signIn(email: string, password: string): Promise<{ user: AuthUser | null; error?: string }> {
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) return { user: null, error: error.message };
        if (data.user) {
          const u: AuthUser = {
            id: data.user.id,
            email: data.user.email || email,
            name: data.user.user_metadata?.full_name || email.split('@')[0],
            avatarUrl: data.user.user_metadata?.avatar_url,
            isGuest: false,
          };
          await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
          return { user: u };
        }
      }

      // Modo local / demonstração
      const u: AuthUser = {
        id: `user-${Date.now()}`,
        email,
        name: email.split('@')[0],
        isGuest: false,
      };
      await AsyncStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(u));
      return { user: u };
    } catch (e: any) {
      return { user: null, error: e.message || 'Erro ao realizar login.' };
    }
  },

  // Conectar com Google (OAuth)
  async signInWithGoogle(): Promise<{ user: AuthUser | null; error?: string }> {
    try {
      if (isSupabaseConfigured) {
        const redirectUrl = Linking.createURL('auth/callback');

        if (Platform.OS === 'web') {
          const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: window.location.origin,
            },
          });
          if (error) return { user: null, error: error.message };
          return { user: null };
        } else {
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: redirectUrl,
              skipBrowserRedirect: true,
            },
          });

          if (error) return { user: null, error: error.message };

          if (data?.url) {
            const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
            if (result.type === 'success' && result.url) {
              // Extrai tokens da URL de retorno
              const params = new URL(result.url).searchParams;
              const accessToken = params.get('access_token');
              const refreshToken = params.get('refresh_token');

              if (accessToken && refreshToken) {
                const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                });

                if (sessionError) return { user: null, error: sessionError.message };
                if (sessionData.user) {
                  return {
                    user: {
                      id: sessionData.user.id,
                      email: sessionData.user.email || '',
                      name: sessionData.user.user_metadata?.full_name || 'Usuário Google',
                      avatarUrl: sessionData.user.user_metadata?.avatar_url,
                      isGuest: false,
                    },
                  };
                }
              }
            }
          }
        }
      }

      // Modo demonstração
      const u: AuthUser = {
        id: `google-${Date.now()}`,
        email: 'usuario.google@medgama.com',
        name: 'Usuário Google',
        isGuest: false,
      };
      await AsyncStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(u));
      return { user: u };
    } catch (e: any) {
      return { user: null, error: e.message || 'Erro na autenticação com Google.' };
    }
  },

  // Recuperação de senha
  async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: Linking.createURL('auth/reset-password'),
        });
        if (error) return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Erro ao enviar e-mail de recuperação.' };
    }
  },

  // Continuar offline como convidado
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

  // Logout
  async signOut(): Promise<void> {
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.signOut();
      }
      await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
    } catch (e) {
      console.warn('Erro ao sair:', e);
    }
  },
};
