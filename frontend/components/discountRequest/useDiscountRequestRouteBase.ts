import { useSegments } from 'expo-router';

export function useDiscountRequestRouteBase() {
  const segments = useSegments() as readonly string[];
  const baseHref = segments.includes('admin-home')
    ? '/(tabs)/admin-home/discountRequest'
    : '/(tabs)/sales/discountRequest';

  return { baseHref };
}
