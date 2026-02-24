import { Redirect } from 'expo-router';

export default function CRMIndexRedirect() {
  return <Redirect href={'/(tabs)/crm/dashboard' as any} />;
}
