import { useSegments } from 'expo-router';

export function useCrmRouteBase() {
  const segments = useSegments();
  const segmentList = segments as readonly string[];
  const namespace = segmentList.includes('sales') ? 'sales' : 'crm';
  const baseHref = `/(tabs)/${namespace}` as const;

  return { baseHref, namespace };
}
