import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { Lead, LeadIntelligence } from '@/types/crm/lead.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

export function LeadProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const [lead, setLead] = useState<Lead | null>(null);
  const [intelligence, setIntelligence] = useState<LeadIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [lostOpen, setLostOpen] = useState(false);
  const [lossReason, setLossReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken || !id) return;
      try {
        if (!quiet) setLoading(true);
        const [ldRes, inRes] = await Promise.allSettled([
          leadsService.getById<any>(id, { accessToken }),
          leadsService.getIntelligence<any>(id, { accessToken }),
        ]);
        if (ldRes.status === 'fulfilled') setLead(ldRes.value.data?.data ?? null);
        if (inRes.status === 'fulfilled') setIntelligence(inRes.value.data?.data ?? null);
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load lead profile.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, id],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const currentStage = String(lead?.pipelineStage || lead?.status || 'NEW_LEAD').toUpperCase();
  const activeStepIdx = useMemo(() => {
    const idx = C.STAGE_STEPS.findIndex(s => s.key === currentStage);
    return idx >= 0 ? idx : 0;
  }, [currentStage]);

  const handleStageTap = async (stageKey: string) => {
    if (!accessToken || !id || stageKey === currentStage) return;
    try {
      await leadsService.updateStatus(id, { status: stageKey }, { accessToken });
      notifySuccess(`Moved to ${C.stageShortLabel(stageKey)}`);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to update stage.' });
    }
  };

  const handleCall = () => {
    const phone = String(lead?.customer?.phoneNumber || '').replace(/\D/g, '');
    if (!phone) return notifyInfo('No phone number saved');
    void Linking.openURL(`tel:${phone}`);
  };

  const handleSendPrice = () => {
    const phone = String(lead?.customer?.phoneNumber || '').replace(/\D/g, '');
    const device = [lead?.brand, lead?.model].filter(Boolean).join(' ') || 'your phone';
    if (!phone) {
      router.push('/(tabs)/quotes' as any);
      return;
    }
    const full = phone.length === 10 ? `91${phone}` : phone;
    const msg = encodeURIComponent(
      `Hi ${lead?.customer?.name || ''}, sharing latest price & offer for ${device} at TalkTime Mobile.`,
    );
    void Linking.openURL(`https://wa.me/${full}?text=${msg}`);
  };

  const handleHoldPhone = () => {
    if (lead?.customer?.id) {
      router.push(`/(tabs)/customers/CustomerProfile?id=${lead.customer.id}` as any);
    } else {
      notifyInfo('Customer record required to place a hold.');
    }
  };

  const handleMarkWonAndBill = async () => {
    if (!accessToken || !id) return;
    try {
      setSaving(true);
      await leadsService.updateStatus(id, { status: 'WON', winReason: 'Billed from lead profile' }, { accessToken });
      notifySuccess('Lead marked Won');
      router.push((lead?.customerId ? `/(tabs)/sales/add?customerId=${lead.customerId}` : '/(tabs)/sales/add') as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to mark lead won.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmLost = async () => {
    if (!accessToken || !id) return;
    if (!lossReason.trim()) {
      notifyError('Enter a reason why this lead was lost.');
      return;
    }
    try {
      setSaving(true);
      await leadsService.updateStatus(id, { lossReason: lossReason.trim(), status: 'LOST' }, { accessToken });
      notifySuccess('Lead marked Lost');
      setLostOpen(false);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to mark lead lost.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async () => {
    if (!accessToken || !id || !noteText.trim()) return;
    try {
      setSaving(true);
      await leadsService.addNote(id, { note: noteText.trim() }, { accessToken });
      notifySuccess('Note added');
      setNoteText('');
      setNoteOpen(false);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to add note.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRecompute = async () => {
    if (!accessToken || !id) return;
    setMenuOpen(false);
    try {
      await leadsService.recomputeScore(id, { accessToken });
      notifySuccess('Score updated');
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to recompute score.' });
    }
  };

  const handleDelete = async () => {
    if (!accessToken || !id) return;
    setMenuOpen(false);
    try {
      await leadsService.remove(id, { accessToken });
      notifySuccess('Lead removed');
      router.replace(`${baseHref}/leads` as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to delete lead.' });
    }
  };

  const scoreBadge = C.scoreTone(lead?.leadScore);
  const latestRec = intelligence?.latestRecommendation;
  const bestStepTitle = latestRec
    ? C.recommendedActionLabel(latestRec.recommendedAction)
    : currentStage === 'PROPOSAL_SENT'
      ? 'Follow up on offer'
      : 'Call now';

  const historyItems = useMemo(() => {
    const acts = (lead?.activities ?? []).map(a => ({
      date: a.createdAt,
      desc: a.description || C.sourceShortLabel(lead?.leadSource),
      id: `act-${a.id}`,
      title: String(a.activityType || 'Update')
        .toLowerCase()
        .replaceAll('_', ' '),
    }));
    const fups = (lead?.followUps ?? []).map(f => ({
      date: f.followUpDate,
      desc: f.note || f.status,
      id: `fu-${f.id}`,
      title: `Follow-up (${String(f.status || 'PENDING').toLowerCase()})`,
    }));
    return [...acts, ...fups].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [lead?.activities, lead?.followUps, lead?.leadSource]);

  const formatShortDate = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-row items-center justify-between px-5 py-3">
        <C.MoreCircleButton
          accessibilityLabel="Back"
          icon="chevron-left"
          isDark={isDark}
          onPress={() => router.back()}
        />
        <C.MoreCircleButton
          accessibilityLabel="More actions"
          icon="more-horizontal"
          isDark={isDark}
          onPress={() => setMenuOpen(true)}
        />
      </View>

      {loading && !lead ? (
        <ActivityIndicator size="small" color="#5B4BFF" className="my-12" />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={{ padding: 20, paddingBottom: 110, paddingTop: 4 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void load(true);
                }}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            {/* Identity Header */}
            <View className="mb-4 flex-row items-center justify-between">
              <View className="mr-3 flex-1 flex-row items-center">
                <View className="mr-3.5 h-14 w-14 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                  <Text className="text-[18px] font-extrabold text-[#5B4BFF]">
                    {C.initials(lead?.customer?.name || 'L')}
                  </Text>
                </View>
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className={`text-[22px] font-extrabold ${C.ink}`}>
                    {lead?.customer?.name || `Lead #${id}`}
                  </Text>
                  <Text numberOfLines={2} className={`mt-0.5 text-[12px] ${C.muted}`}>
                    {[
                      C.mask(lead?.customer?.phoneNumber),
                      C.sourceShortLabel(lead?.leadSource),
                      lead?.owner?.name ? `owner ${lead.owner.name}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              </View>
              <View className={`rounded-full px-3 py-1 ${scoreBadge.bg}`}>
                <Text className={`text-[12px] font-bold ${scoreBadge.text}`}>{scoreBadge.label}</Text>
              </View>
            </View>

            {/* 6-step Progress Bar */}
            <View className="mb-5 flex-row justify-between">
              {C.STAGE_STEPS.map((st, idx) => {
                const done = idx <= activeStepIdx;
                return (
                  <Pressable
                    key={st.key}
                    onPress={() => void handleStageTap(st.key)}
                    className="w-[15.5%] items-center"
                  >
                    <View
                      className={`mb-1.5 h-1.5 w-full rounded-full ${
                        done ? 'bg-[#5B4BFF]' : 'bg-[#DEDCE8] dark:bg-gray-800'
                      }`}
                    />
                    <Text numberOfLines={1} className={`text-[11px] font-bold ${done ? 'text-[#5B4BFF]' : C.muted}`}>
                      {st.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Best Next Step Card */}
            <View
              style={C.soft}
              className="mb-4 flex-row items-center rounded-[24px] bg-[#EEECFF] p-4 dark:bg-violet-950/40"
            >
              <Feather name="zap" size={20} color="#5B4BFF" />
              <View className="mx-3.5 min-w-0 flex-1">
                <Text className="text-[12px] font-bold text-[#5B4BFF]">Best next step</Text>
                <Text numberOfLines={2} className={`mt-0.5 text-[15px] font-extrabold ${C.ink}`}>
                  {bestStepTitle}
                  {lead?.budgetNotes ? ` · ${lead.budgetNotes}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={handleCall}
                className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
              >
                <Feather name="phone" size={18} color="#5B4BFF" />
              </Pressable>
            </View>

            {/* Details White Card */}
            <View style={C.soft} className="mb-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
              {[
                ['Wants', [lead?.brand, lead?.model, lead?.color].filter(Boolean).join(' · ') || 'Not specified'],
                [
                  'Budget',
                  lead?.budgetMin || lead?.budgetMax
                    ? `${lead?.budgetMin ? C.rupees(lead.budgetMin) : ''} – ${lead?.budgetMax ? C.rupees(lead.budgetMax) : ''}`
                    : lead?.budgetNotes || 'Not set',
                ],
                ['Buying', C.timelineShortLabel(lead?.purchaseTimeline)],
                [
                  'Pays by',
                  [
                    lead?.preferredPaymentMethod ? String(lead.preferredPaymentMethod).replaceAll('_', ' ') : null,
                    lead?.preferredPaymentBank,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Not set',
                ],
              ].map(([label, val], idx) => (
                <View
                  key={label}
                  className={`flex-row items-center justify-between px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <Text className={`text-[14px] ${C.muted}`}>{label}</Text>
                  <Text numberOfLines={1} className={`ml-4 flex-1 text-right text-[14px] font-extrabold ${C.ink}`}>
                    {val}
                  </Text>
                </View>
              ))}
            </View>

            {/* Hold phone / Send price pills */}
            <View className="mb-5 flex-row justify-between">
              <Pressable
                onPress={handleHoldPhone}
                className="h-12 w-[48.5%] flex-row items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50"
              >
                <Feather name="lock" size={16} color="#5B4BFF" />
                <Text className="ml-2 text-[14px] font-extrabold text-[#5B4BFF]">Hold phone</Text>
              </Pressable>
              <Pressable
                onPress={handleSendPrice}
                className="h-12 w-[48.5%] flex-row items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50"
              >
                <Feather name="file-text" size={16} color="#5B4BFF" />
                <Text className="ml-2 text-[14px] font-extrabold text-[#5B4BFF]">Send price</Text>
              </Pressable>
            </View>

            {/* History Timeline */}
            <Text className={`mb-2.5 text-[18px] font-extrabold ${C.ink}`}>History</Text>
            <View style={C.soft} className="rounded-[24px] bg-white p-4 dark:bg-gray-900">
              {historyItems.length === 0 ? (
                <Text className={`py-2 text-center text-[13px] ${C.muted}`}>No activity logged yet.</Text>
              ) : (
                historyItems.map((item, idx) => (
                  <View key={item.id} className="flex-row">
                    <View className="mr-3 items-center">
                      <View className="mt-1 h-3 w-3 rounded-full bg-[#5B4BFF]" />
                      {idx < historyItems.length - 1 && (
                        <View className="my-1 w-0.5 flex-1 bg-[#D6D2FA]" style={{ minHeight: 28 }} />
                      )}
                    </View>
                    <View className={`flex-1 ${idx < historyItems.length - 1 ? 'pb-4' : ''}`}>
                      <Text className={`text-[14px] font-extrabold capitalize ${C.ink}`}>{item.title}</Text>
                      <Text className={`mt-0.5 text-[12px] ${C.muted}`}>
                        {item.desc}
                        {item.date ? ` · ${formatShortDate(item.date)}` : ''}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>

          {/* Bottom Sticky Footer */}
          <View className="absolute bottom-0 left-0 right-0 flex-row justify-between bg-[#F3F2F8] px-5 pb-5 pt-3 dark:bg-gray-950">
            <Pressable
              disabled={saving}
              onPress={() => setLostOpen(true)}
              style={C.soft}
              className="h-13 w-[48.5%] items-center justify-center rounded-full bg-white py-3.5 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-extrabold ${C.ink}`}>Lost</Text>
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={() => void handleMarkWonAndBill()}
              className="h-13 w-[48.5%] flex-row items-center justify-center rounded-full bg-[#15803D] py-3.5"
            >
              <Feather name="check" size={17} color="#FFFFFF" />
              <Text className="ml-1.5 text-[15px] font-extrabold text-white">Make bill · Won</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Action Sheet Menu */}
      <Modal visible={menuOpen} transparent animationType="slide" onRequestClose={() => setMenuOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Lead options</Text>
              <Pressable onPress={() => setMenuOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                setNoteOpen(true);
              }}
              className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3.5 dark:bg-gray-800"
            >
              <Text className={`text-[15px] font-bold ${C.ink}`}>Add note</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleRecompute()}
              className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3.5 dark:bg-gray-800"
            >
              <Text className={`text-[15px] font-bold ${C.ink}`}>Recompute hot score</Text>
            </Pressable>
            <Pressable onPress={() => void handleDelete()} className="rounded-2xl bg-[#FDECEC] px-4 py-3.5">
              <Text className="text-[15px] font-bold text-[#D93025]">Delete lead</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Add Note Modal */}
      <Modal visible={noteOpen} transparent animationType="fade" onRequestClose={() => setNoteOpen(false)}>
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-[26px] bg-white p-5 dark:bg-gray-900">
            <Text className={`mb-2 text-[17px] font-extrabold ${C.ink}`}>Add note</Text>
            <TextInput
              multiline
              value={noteText}
              onChangeText={setNoteText}
              placeholder="Customer asked for exchange price..."
              placeholderTextColor="#9A96AE"
              style={{ minHeight: 84, minWidth: 0 }}
              textAlignVertical="top"
              className={`rounded-2xl bg-[#F6F5FA] p-3 text-[14px] dark:bg-gray-800 ${C.ink}`}
            />
            <View className="mt-4 flex-row justify-between">
              <Pressable
                onPress={() => setNoteOpen(false)}
                className="h-11 w-[48%] items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800"
              >
                <Text className={`text-[14px] font-bold ${C.ink}`}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleAddNote()}
                className="h-11 w-[48%] items-center justify-center rounded-full bg-[#5B4BFF]"
              >
                <Text className="text-[14px] font-bold text-white">Save note</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Lost Reason Modal */}
      <Modal visible={lostOpen} transparent animationType="fade" onRequestClose={() => setLostOpen(false)}>
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-[26px] bg-white p-5 dark:bg-gray-900">
            <Text className={`mb-2 text-[17px] font-extrabold ${C.ink}`}>Mark lead lost</Text>
            <TextInput
              value={lossReason}
              onChangeText={setLossReason}
              placeholder="Reason (e.g. bought elsewhere, budget mismatch)"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`h-12 rounded-2xl bg-[#F6F5FA] px-3.5 text-[14px] dark:bg-gray-800 ${C.ink}`}
            />
            <View className="mt-4 flex-row justify-between">
              <Pressable
                onPress={() => setLostOpen(false)}
                className="h-11 w-[48%] items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800"
              >
                <Text className={`text-[14px] font-bold ${C.ink}`}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleConfirmLost()}
                className="h-11 w-[48%] items-center justify-center rounded-full bg-[#D93025]"
              >
                <Text className="text-[14px] font-bold text-white">Mark lost</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
