import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { Campaign, CampaignFilter } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import campaignsService from '@/services/crm/campaigns.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';
import { Button } from '@/components/ui/Button';

export default function CampaignProfileScreen() {
  const recipientStatusFilters = ['ALL', 'PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED'] as const;
  const leadStageFilters = ['ALL', 'NEW_LEAD', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'WON', 'LOST'] as const;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [recipientStatusFilter, setRecipientStatusFilter] =
    useState<(typeof recipientStatusFilters)[number]>('ALL');
  const [leadStageFilter, setLeadStageFilter] = useState<(typeof leadStageFilters)[number]>('ALL');

  const getRecipientStatusClasses = (status?: string) => {
    switch (status) {
      case 'READ':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300';
      case 'DELIVERED':
        return 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300';
      case 'SENT':
        return 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300';
      case 'FAILED':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'PENDING':
      default:
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
    }
  };

  const visibleRecipients =
    campaign?.recipients
      ?.map(recipient => {
        const filteredLeads =
          recipient.customer?.leads?.filter(lead =>
            leadStageFilter === 'ALL' ? true : lead.pipelineStage === leadStageFilter
          ) || [];

        return {
          ...recipient,
          customer: recipient.customer
            ? {
                ...recipient.customer,
                leads: filteredLeads,
              }
            : recipient.customer,
        };
      })
      .filter(recipient => {
        const matchesRecipientStatus =
          recipientStatusFilter === 'ALL'
            ? true
            : (recipient.deliveryStatus || recipient.status) === recipientStatusFilter;
        const matchesLeadStage =
          leadStageFilter === 'ALL' ? true : (recipient.customer?.leads?.length || 0) > 0;
        return matchesRecipientStatus && matchesLeadStage;
      }) || [];

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await campaignsService.getById<any>(id, { accessToken });
      const c = (res.data?.data?.campaign || null) as Campaign | null;
      setCampaign(c);
      setTitle(c?.title || '');
      setMessage(c?.message || '');
      setLastUpdatedAt(new Date());
    } catch (error) {
      notifyError(error, { title: 'Failed to load campaign' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

  useEffect(() => {
    if (campaign?.status !== 'SENDING') {
      return;
    }

    const timer = setInterval(() => {
      void load();
    }, 3000);

    return () => clearInterval(timer);
  }, [campaign?.status, id, accessToken]);

  const save = async () => {
    if (!accessToken || !id) return;
    if (!title.trim() || !message.trim()) {
      notifyError('Title and message are required', { title: 'Validation error' });
      return;
    }
    setSaving(true);
    try {
      await campaignsService.update(id, { message, title }, { accessToken });
      notifySuccess('Campaign updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update campaign' });
    } finally {
      setSaving(false);
    }
  };

  const addFiltered = async (filter: CampaignFilter) => {
    if (!accessToken || !id) return;
    setAdding(true);
    try {
      await campaignsService.addFilteredRecipients(id, { filter }, { accessToken });
      notifySuccess('Recipients added');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to add recipients' });
    } finally {
      setAdding(false);
    }
  };

  const send = async (whatsapp: boolean) => {
    if (!accessToken || !id) return;
    try {
      if (whatsapp) {
        await campaignsService.sendWhatsApp(id, { accessToken });
      } else {
        await campaignsService.send(id, { accessToken });
      }
      notifySuccess(
        whatsapp
          ? 'WhatsApp queue started. Delivery updates are running in simulated mode.'
          : 'Campaign sent'
      );
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to send campaign' });
    }
  };

  const remove = () => {
    if (!accessToken || !id) return;
    setDeleteModalVisible(true);
  };

  const confirmRemove = async () => {
    if (!accessToken || !id) return;
    try {
      await campaignsService.remove(id, { accessToken });
      notifySuccess('Campaign deleted');
      setDeleteModalVisible(false);
      router.replace('/(tabs)/crm/campaigns' as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to delete campaign' });
    }
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : !campaign ? (
          <Text className="text-gray-600 dark:text-gray-300">Campaign not found.</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-row items-center flex-1">
                  <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
                    <MaterialIcons name="record-voice-over" size={20} color="#6D00D9" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-900 dark:text-white">{campaign.title}</Text>
                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Campaign #{campaign.id}</Text>
                  </View>
                </View>
                <Text className="text-xs px-2 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300">
                  {campaign.status}
                </Text>
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Edit Campaign</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Campaign title"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Campaign message"
                placeholderTextColor="#9CA3AF"
                multiline
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700 min-h-[100px]"
              />
              <View className="flex-row mt-3">
                <View className="flex-1 mr-2">
                  <Button
                    title={saving ? 'Saving...' : 'Save'}
                    variant="primary"
                    size="small"
                    onPress={save}
                    loading={saving}
                    disabled={saving}
                  />
                </View>
                <View style={{ width: 120 }}>
                  <Button title="Delete" variant="danger" size="small" onPress={remove} />
                </View>
              </View>
            </View>

            {!!campaign.messageTemplate && (
              <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-semibold text-gray-900 dark:text-white">Linked Template</Text>
                    <Text className="mt-1 text-sm text-gray-700 dark:text-gray-200">
                      {campaign.messageTemplate.displayName}
                    </Text>
                    <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {campaign.messageTemplate.whatsappStatus || 'DRAFT'}
                      {campaign.messageTemplate.whatsappTemplateName
                        ? ` • ${campaign.messageTemplate.whatsappTemplateName}`
                        : ''}
                    </Text>
                  </View>
                  <View style={{ width: 120 }}>
                    <Button
                      title="Open Template"
                      variant="outline"
                      size="small"
                      onPress={() =>
                        router.push(
                          `/(tabs)/crm/templates/TemplateProfile?id=${campaign.messageTemplate?.id}` as any
                        )
                      }
                    />
                  </View>
                </View>
              </View>
            )}

            <View className="flex-row mb-4">
              <View className="flex-1 mr-2 bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">Recipients</Text>
                <Text className="text-2xl font-bold text-gray-900 dark:text-white">
                  {campaign._count?.recipients ?? campaign.sentToCount ?? 0}
                </Text>
              </View>
              <View className="flex-1 mr-2 bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">Delivered</Text>
                <Text className="text-2xl font-bold text-gray-900 dark:text-white">{campaign.deliveredCount ?? 0}</Text>
              </View>
              <View className="flex-1 bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">Failed</Text>
                <Text className="text-2xl font-bold text-gray-900 dark:text-white">{campaign.failedCount ?? 0}</Text>
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Actions</Text>
              <View className="flex-row items-start rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 mb-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <MaterialIcons name="bolt" size={16} color="#047857" />
                <Text className="flex-1 ml-2 text-xs leading-5 text-emerald-800 dark:text-emerald-200">
                  WhatsApp sends are currently simulated. Counters and recipient delivery states will update
                  automatically after queueing, without an external provider.
                </Text>
              </View>
              {campaign.status === 'SENDING' && (
                <View className="flex-row items-start rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 mb-3 dark:border-sky-900/50 dark:bg-sky-950/30">
                  <MaterialIcons name="sync" size={16} color="#0369A1" />
                  <View className="ml-2 flex-1">
                    <Text className="text-xs leading-5 text-sky-800 dark:text-sky-200">
                      This campaign is progressing through simulated sent, delivered, and read states.
                    </Text>
                    <View className="mt-2 flex-row items-center justify-between">
                      <View className="flex-row items-center">
                        <View className="mr-2 h-2 w-2 rounded-full bg-emerald-500" />
                        <Text className="mr-3 text-[11px] text-emerald-700 dark:text-emerald-300">Auto-refreshing</Text>
                        <Text className="text-[11px] text-sky-700 dark:text-sky-300">
                          Last updated: {lastUpdatedAt ? lastUpdatedAt.toLocaleTimeString() : 'Waiting...'}
                        </Text>
                      </View>
                      <Button title="Refresh" variant="outline" size="small" onPress={() => void load()} />
                    </View>
                  </View>
                </View>
              )}
              <View className="flex-row">
                <View className="flex-1 mr-2">
                  <Button title="Send" icon="send" variant="primary" size="small" onPress={() => send(false)} />
                </View>
                <View className="flex-1">
                  <Button
                    title="Send WhatsApp"
                    icon="comment"
                    variant="success"
                    size="small"
                    onPress={() => send(true)}
                  />
                </View>
              </View>
            </View>

            <FilterBuilder onApply={addFiltered} loading={adding} />

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mt-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Affected Leads & Customers</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                <View className="flex-row">
                  {recipientStatusFilters.map(status => {
                    const active = recipientStatusFilter === status;
                    return (
                      <Pressable
                        key={status}
                        onPress={() => setRecipientStatusFilter(status)}
                        className={`mr-2 rounded-full px-3 py-1.5 border ${
                          active
                            ? 'bg-violet-100 border-violet-300 dark:bg-violet-900/30 dark:border-violet-700'
                            : 'bg-white border-gray-200 dark:bg-gray-900 dark:border-gray-700'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-semibold ${
                            active
                              ? 'text-violet-800 dark:text-violet-300'
                              : 'text-gray-600 dark:text-gray-300'
                          }`}
                        >
                          {status.replaceAll('_', ' ')}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
                <View className="flex-row">
                  {leadStageFilters.map(stage => {
                    const active = leadStageFilter === stage;
                    return (
                      <Pressable
                        key={stage}
                        onPress={() => setLeadStageFilter(stage)}
                        className={`mr-2 rounded-full px-3 py-1.5 border ${
                          active
                            ? 'bg-amber-100 border-amber-300 dark:bg-amber-900/30 dark:border-amber-700'
                            : 'bg-white border-gray-200 dark:bg-gray-900 dark:border-gray-700'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-semibold ${
                            active
                              ? 'text-amber-800 dark:text-amber-300'
                              : 'text-gray-600 dark:text-gray-300'
                          }`}
                        >
                          {stage.replaceAll('_', ' ')}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              {visibleRecipients.length ? (
                visibleRecipients.map(recipient => (
                  <View
                    key={recipient.id}
                    className="mb-3 rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/60"
                  >
                    <View className="flex-row items-center justify-between">
                      <Pressable
                        className="flex-1 pr-3"
                        disabled={!recipient.customer?.id}
                        onPress={() => {
                          if (!recipient.customer?.id) return;
                          router.push(`/(tabs)/customers/CustomerProfile?id=${recipient.customer.id}` as any);
                        }}
                      >
                        <View className="flex-row items-start">
                          <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-900/30">
                            <Text className="text-xs font-bold text-violet-700 dark:text-violet-300">
                              {(recipient.customer?.name || 'CU')
                                .split(' ')
                                .filter(Boolean)
                                .slice(0, 2)
                                .map(part => part[0]?.toUpperCase() || '')
                                .join('')}
                            </Text>
                          </View>
                          <View className="flex-1">
                            <View className="flex-row items-center flex-wrap">
                              <Text className="text-sm font-semibold text-gray-900 dark:text-white">
                                {recipient.customer?.name || `Customer #${recipient.customer?.id ?? recipient.id}`}
                              </Text>
                              <View className="ml-2 rounded-full bg-sky-100 px-2 py-1 dark:bg-sky-900/30">
                                <Text className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                                  CUSTOMER
                                </Text>
                              </View>
                            </View>
                            <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              {[recipient.customer?.phoneNumber, recipient.customer?.city].filter(Boolean).join(' • ')}
                            </Text>
                            <Text className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                              {[
                                recipient.customer?.preferredPaymentMethod
                                  ? `Payment: ${recipient.customer.preferredPaymentMethod.replaceAll('_', ' ')}`
                                  : '',
                                recipient.customer?.preferredPaymentBank
                                  ? `Bank: ${recipient.customer.preferredPaymentBank}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </Text>
                          </View>
                        </View>
                        <View className="mt-2 flex-row items-center">
                          <Text className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                            Open customer
                          </Text>
                          <MaterialIcons name="chevron-right" size={14} color="#6D28D9" />
                        </View>
                      </Pressable>
                      <View className="items-end">
                        <Text
                          className={`rounded-full px-2 py-1 text-[10px] font-semibold ${getRecipientStatusClasses(
                            recipient.deliveryStatus || recipient.status
                          )}`}
                        >
                          {recipient.deliveryStatus || recipient.status}
                        </Text>
                        {!!recipient.sentAt && (
                          <Text className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">
                            {new Date(recipient.sentAt).toLocaleString()}
                          </Text>
                        )}
                      </View>
                    </View>

                    {!!recipient.customer?.leads?.length && (
                      <View className="mt-3 border-t border-gray-200 pt-3 dark:border-gray-700">
                        <Text className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                          Included Leads
                        </Text>
                        {recipient.customer.leads.map(lead => (
                          <Pressable
                            key={lead.id}
                            className="mb-2 rounded-lg bg-white px-3 py-2 dark:bg-gray-900"
                            onPress={() => router.push(`/(tabs)/crm/leads/LeadProfile?id=${lead.id}` as any)}
                          >
                            <View className="flex-row items-start">
                              <View className="mr-2 mt-0.5 h-7 w-7 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
                                <MaterialIcons name="trending-up" size={14} color="#B45309" />
                              </View>
                              <View className="flex-1">
                                <Text className="text-xs font-semibold text-gray-900 dark:text-white">
                                  {[lead.brand, lead.model, lead.color].filter(Boolean).join(' • ') || `Lead #${lead.id}`}
                                </Text>
                                <View className="mt-1 flex-row flex-wrap items-center">
                                  {!!lead.pipelineStage && (
                                    <View className="mr-2 mb-1 rounded-full bg-amber-100 px-2 py-1 dark:bg-amber-900/30">
                                      <Text className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                        {lead.pipelineStage.replaceAll('_', ' ')}
                                      </Text>
                                    </View>
                                  )}
                                  {!!lead.leadSource && (
                                    <View className="mr-2 mb-1 rounded-full bg-emerald-100 px-2 py-1 dark:bg-emerald-900/30">
                                      <Text className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                        {lead.leadSource.replaceAll('_', ' ')}
                                      </Text>
                                    </View>
                                  )}
                                </View>
                              </View>
                            </View>
                            <Text className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                              {[
                                lead.budgetMin || lead.budgetMax
                                  ? `Budget: ${lead.budgetMin ?? '-'} - ${lead.budgetMax ?? '-'}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </Text>
                            <View className="mt-1 flex-row items-center">
                              <Text className="text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                Open lead
                              </Text>
                              <MaterialIcons name="chevron-right" size={12} color="#6D28D9" />
                            </View>
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                ))
              ) : (
                <Text className="text-xs text-gray-500 dark:text-gray-400">
                  {campaign.recipients?.length
                    ? 'No recipients match the selected status filter.'
                    : 'No recipients added yet. Use the audience filter above to add matching customers and their active leads.'}
                </Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Confirm Campaign Deletion"
        message="Are you sure you want to delete this campaign? This action is irreversible."
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={confirmRemove}
      />
    </View>
  );
}
