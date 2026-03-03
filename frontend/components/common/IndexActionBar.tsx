import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';

import { AdminExportModal } from './AdminExportModal';

type ActionConfig = {
  title: string;
  icon: keyof typeof FontAwesome.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ternary' | 'transparent' | 'outline' | 'success' | 'danger' | 'default' | 'disabled';
};

type ExportConfig = {
  endpoint: string;
  filters?: Record<string, unknown>;
  title?: string;
  buttonLabel?: string;
  icon?: keyof typeof FontAwesome.glyphMap;
};

type IndexActionBarProps = {
  addAction: ActionConfig;
  analysisAction?: ActionConfig;
  exportAction: ExportConfig;
};

export type AnalysisContext = 'general' | 'new-phone' | 'old-phone';

export const getAnalysisRoute = (role: string | null, context: AnalysisContext): string => {
  if (context === 'new-phone') {
    if (role === 'ADMIN') return '/(tabs)/admin-home/NewPhoneInventory';
    if (role === 'STORE_MANAGER') return '/(tabs)/manager-home/NewPhoneInventory';
    return '/(tabs)/crm/dashboard';
  }

  if (context === 'old-phone') {
    if (role === 'ADMIN') return '/(tabs)/admin-home/OldPhoneInventory';
    if (role === 'STORE_MANAGER') return '/(tabs)/manager-home/OldPhoneInventory';
    return '/(tabs)/crm/dashboard';
  }

  if (role === 'ADMIN') return '/(tabs)/admin-home/Dashboard';
  if (role === 'STORE_MANAGER') return '/(tabs)/manager-home/Dashboard';
  return '/(tabs)/crm/dashboard';
};

export function IndexActionBar({ addAction, analysisAction, exportAction }: IndexActionBarProps) {
  return (
    <View className="mx-4 mt-0 mb-4">
      <View className="flex-row" style={{ gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button
            title={addAction.title}
            icon={addAction.icon}
            variant={addAction.variant ?? (addAction.disabled ? 'disabled' : 'primary')}
            size="small"
            disabled={addAction.disabled}
            onPress={addAction.onPress}
            style={{ width: '100%' }}
          />
        </View>
        {analysisAction ? (
          <View style={{ flex: 1 }}>
            <Button
              title={analysisAction.title}
              icon={analysisAction.icon}
              variant={analysisAction.variant ?? (analysisAction.disabled ? 'disabled' : 'secondary')}
              size="small"
              disabled={analysisAction.disabled}
              onPress={analysisAction.onPress}
              style={{ width: '100%' }}
            />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <AdminExportModal
            buttonLabel={exportAction.buttonLabel ?? 'Export'}
            endpoint={exportAction.endpoint}
            filters={exportAction.filters}
            fullWidth
            icon={exportAction.icon ?? 'download'}
            title={exportAction.title}
          />
        </View>
      </View>
    </View>
  );
}
