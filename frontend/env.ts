import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra ?? Constants.manifest?.extra ?? {};

const apiUrl =
  (extra.API_URL as string | undefined) ??
  process.env.EXPO_PUBLIC_API_URL ??
  '';

export const env = {
  apiUrl,
};
