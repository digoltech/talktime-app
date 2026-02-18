import { Stack } from 'expo-router';

import { SaleFormProvider } from '@/context/SaleFormContext';

export const unstable_settings = {
  headerShown: false,
  initialRouteName: 'index',
  tabBarVisible: false,
};
export default function AddSaleLayout() {
  return (
    <SaleFormProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ title: 'Customer Selection' }} />
        <Stack.Screen name="InventorySelectionStep" options={{ title: 'Inventory Selection' }} />
        <Stack.Screen name="PaymentSelectionStep" options={{ title: 'Payment & Discount' }} />
        <Stack.Screen name="SaleSuccessStep" options={{ title: 'Sale Success' }} />
      </Stack>
    </SaleFormProvider>
  );
}
