import { useRouter } from 'expo-router';

import { AddLeadForm } from '@/components/crm/AddLeadForm';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

export default function LeadAddScreen() {
  const router = useRouter();
  const { baseHref } = useCrmRouteBase();

  return <AddLeadForm onSuccessNavigate={() => router.replace(`${baseHref}/leads` as any)} />;
}
