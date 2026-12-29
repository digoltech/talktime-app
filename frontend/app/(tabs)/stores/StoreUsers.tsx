import { useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { StaffListScreen } from '@/components/users/StaffListScreen';

export default function StoreUsers() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { role, storeId } = useAuth();
  const effectiveStoreId = role === 'STORE_MANAGER' && storeId ? String(storeId) : id;

  return <StaffListScreen initialTab="active" scopedStoreId={effectiveStoreId} />;
}
