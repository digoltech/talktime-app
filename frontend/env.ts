import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra ?? Constants.manifest?.extra ?? {};

const apiUrl =
  (extra.apiUrl as string | undefined) ??
  (extra.API_URL as string | undefined) ??
  process.env.EXPO_PUBLIC_API_URL ??
  '';

const supabaseUrl =
  (extra.supabaseUrl as string | undefined) ??
  (extra.SUPABASE_URL as string | undefined) ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  '';

const supabaseAnonKey =
  (extra.supabaseAnonKey as string | undefined) ??
  (extra.SUPABASE_ANON_KEY as string | undefined) ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  '';

export const env = {
  apiUrl,
  supabaseAnonKey,
  supabaseUrl,
};
