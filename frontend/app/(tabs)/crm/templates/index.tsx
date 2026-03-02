import { useEffect, useMemo, useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { DEFAULT_WHATSAPP_TEMPLATES } from '@/constants/defaultTemplates';
import { notifyError, notifySuccess } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { TemplateCard } from '@/components/crm/TemplateCard';
import { CrmIndexHeader } from '@/components/crm/CrmIndexHeader';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import templatesService from '@/services/crm/templates.service';

export default function TemplatesScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'>(
    'ALL',
  );
  const [loading, setLoading] = useState(true);
  const [addingDefaults, setAddingDefaults] = useState(false);

  const allowed = role === 'ADMIN' || role === 'STORE_MANAGER';

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await templatesService.list<any>({}, { accessToken });
      setTemplates((res.data?.data || []) as MessageTemplate[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load templates' });
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (allowed) load();
  }, [accessToken, role]);

  const addDefaultTemplates = async () => {
    if (!accessToken || addingDefaults) return;
    const existingNames = new Set(templates.map(template => template.name.toLowerCase()));
    const missingTemplates = DEFAULT_WHATSAPP_TEMPLATES.filter(
      template => !existingNames.has(template.name.toLowerCase()),
    );

    if (!missingTemplates.length) {
      notifySuccess('Default templates already added');
      return;
    }

    setAddingDefaults(true);
    let createdCount = 0;
    let failedCount = 0;

    for (const template of missingTemplates) {
      try {
        await templatesService.create(template, { accessToken });
        createdCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    await load();
    setAddingDefaults(false);

    if (createdCount > 0) {
      notifySuccess(
        `${createdCount} default template${createdCount > 1 ? 's' : ''} added`,
        failedCount > 0 ? `${failedCount} failed to create` : undefined,
      );
      return;
    }

    notifyError('Failed to add default templates', { title: 'Template setup failed' });
  };

  if (!allowed) return <Redirect href={'/(tabs)/crm' as any} />;

  const filteredTemplates = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return templates.filter(item => {
      if (statusFilter !== 'ALL' && item.whatsappStatus !== statusFilter) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      const haystack = [item.name, item.displayName, item.type, item.category, item.whatsappStatus]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    });
  }, [search, statusFilter, templates]);

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CrmIndexHeader
        addAction={{
          button: {
            title: 'Add',
            icon: 'plus',
            onPress: () => router.push('/(tabs)/crm/templates/AddTemplate' as any),
          },
        }}
        importAction={{
          button: {
            title: addingDefaults ? 'Adding...' : 'Import',
            icon: 'upload',
            disabled: addingDefaults,
            onPress: addDefaultTemplates,
          },
        }}
        exportAction={{
          render: (
            <AdminExportModal
              buttonLabel="Export"
              endpoint="/templates/export"
              filters={{
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
              }}
              fullWidth
              title="Export Templates"
            />
          ),
        }}
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by template name, type, category, or status"
        isDark={isDark}
        filterSlot={
          <ScrollView className="px-4 mb-3" horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row justify-center bg-white dark:bg-gray-900 rounded-lg">
              {(['ALL', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'] as const).map(status => (
                <Pressable
                  key={status}
                  onPress={() => setStatusFilter(status)}
                  className={`mr-2 px-4 py-3 rounded-lg ${statusFilter === status ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
                >
                  <Text
                    className={`${statusFilter === status ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
                  >
                    {status}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        }
      />
      {loading ? (
        <View className="px-4">
          <ListSkeleton rows={5} />
        </View>
      ) : (
        <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
          {filteredTemplates.length === 0 ? (
            <CrmEmptyState
              icon="article"
              title="No Templates Yet"
              description="Create a template to reuse approved messaging quickly."
              actionLabel="Create Template"
              onAction={() => router.push('/(tabs)/crm/templates/AddTemplate' as any)}
            />
          ) : (
            filteredTemplates.map(item => (
              <TemplateCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/(tabs)/crm/templates/TemplateProfile?id=${item.id}` as any)}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}
