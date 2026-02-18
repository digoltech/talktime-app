import * as SecureStore from 'expo-secure-store';
export const set = async (key: string, value: string) => {
  await SecureStore.setItemAsync(key, value);
};

export const get = async (key: string): Promise<string | null> => {
  return await SecureStore.getItemAsync(key);
};

export const remove = async (key: string) => {
  await SecureStore.deleteItemAsync(key);
};
