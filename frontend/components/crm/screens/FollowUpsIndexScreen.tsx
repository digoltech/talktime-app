import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlatList, Linking, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import type { FollowUp } from '@/types/crm/followup.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import followUpsService from '@/services/crm/followUps.service';
import customersService from '@/services/crm/customers.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type Tab = 'done' | 'late' | 'missed' | 'today';
type Channel = 'CALL' | 'STORE_VISIT' | 'WHATSAPP';

const WHEN_CHOICES = [
  { hour: 18, label: 'Today 6 PM', offsetDays: 0 },
  { hour: 11, label: 'Tomorrow', offsetDays: 1 },
  { hour: 11, label: 'Pick date', offsetDays: 3 },
] as const;

const toIso = (offsetDays: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const formatDue = (iso?: string, overdue = false) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (!overdue) return t;
  return d.toDateString() === new Date().toDateString() ? `Was due ${t}` : 'Was due yesterday';
};

export default function FollowUpsIndexScreen() {
  const router = useRouter();
  const { accessToken, role, storeId, userId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [tab, setTab] = useState<Tab>('today');
  const [todayList, setTodayList] = useState<FollowUp[]>([]);
  const [overdueList, setOverdueList] = useState<FollowUp[]>([]);
  const [missedList, setMissedList] = useState<FollowUp[]>([]);
  const [allList, setAllList] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Selected row action modal
  const [activeRow, setActiveRow] = useState<FollowUp | null>(null);

  // Bottom sheet ("Remind me to...") state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [channel, setChannel] = useState<Channel>('CALL');
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [whenIdx, setWhenIdx] = useState<number>(1);
  const [customDate, setCustomDate] = useState('');
  const [note, setNote] = useState('');
  const [staff, setStaff] = useState<any[]>([]);
  const [assigneeId, setAssigneeId] = useState<number | null>(userId ? Number(userId) : null);
  const [assigneePickerOpen, setAssigneePickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken) return;
      try {
        if (!quiet) setLoading(true);
        setErrorMessage(null);
        const [tdRes, odRes, msRes, alRes] = await Promise.allSettled([
          followUpsService.today<any>({ accessToken }),
          followUpsService.overdue<any>({ accessToken }),
          followUpsService.missed<any>({ accessToken }),
          followUpsService.list<any>({ limit: 100 }, { accessToken }),
        ]);
        if (tdRes.status === 'fulfilled') setTodayList(C.asList(tdRes.value.data, ['followUps', 'items']));
        if (odRes.status === 'fulfilled') setOverdueList(C.asList(odRes.value.data, ['followUps', 'items']));
        if (msRes.status === 'fulfilled') setMissedList(C.asList(msRes.value.data, ['followUps', 'items']));
        if (alRes.status === 'fulfilled') setAllList(C.asList(alRes.value.data, ['followUps', 'items']));
        const allFailed = [tdRes, odRes, msRes, alRes].every(r => r.status === 'rejected');
        if (allFailed) {
          const reason = tdRes.status === 'rejected' ? tdRes.reason : undefined;
          setErrorMessage(mapApiError(reason, { action: 'Load follow-ups' }).message);
        }
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load follow-ups' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load follow-ups.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const doneList = useMemo(
    () => allList.filter(f => ['COMPLETED', 'DONE', 'RESOLVED'].includes(String(f.status || '').toUpperCase())),
    [allList],
  );

  const openReminderSheet = async () => {
    setSheetOpen(true);
    if (!accessToken) return;
    if (!customers.length) {
      customersService
        .list<any>({ limit: 60, page: 1 }, { accessToken })
        .then(res => {
          const list = C.asList(res.data, ['customers', 'items']);
          setCustomers(list);
          if (!selectedCustomer && list[0]) setSelectedCustomer(list[0]);
        })
        .catch(() => {});
    }
    if (!staff.length && role !== 'EMPLOYEE') {
      const req =
        role === 'STORE_MANAGER' && storeId
          ? usersService.get<any>(`/users/store/${storeId}`, { params: { limit: 60, page: 1 } }, { accessToken })
          : usersService.list<any>({ limit: 60, page: 1 }, { accessToken });
      req.then((res: any) => setStaff(C.asList(res.data, ['users', 'items']))).catch(() => {});
    }
  };

  const handleSaveReminder = async () => {
    if (!accessToken) return;
    if (!selectedCustomer?.id) {
      notifyError('Select a customer first.', { title: 'Customer needed' });
      return;
    }
    const when = WHEN_CHOICES[whenIdx];
    const followUpDate =
      whenIdx === 2 && customDate.trim()
        ? new Date(customDate.trim()).toISOString()
        : toIso(when.offsetDays, when.hour);
    try {
      setSaving(true);
      await followUpsService.create(
        {
          assignedToId: assigneeId || undefined,
          customerId: Number(selectedCustomer.id),
          followUpDate,
          note: note.trim() || undefined,
          type: channel,
        },
        { accessToken },
      );
      notifySuccess('Reminder saved');
      setSheetOpen(false);
      setNote('');
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to save reminder.' });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDone = async (item: FollowUp) => {
    if (!accessToken) return;
    try {
      await followUpsService.markDone(item.id, { accessToken });
      notifySuccess('Marked done');
      setActiveRow(null);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to update follow-up.' });
    }
  };

  const handleRescheduleTomorrow = async (item: FollowUp) => {
    if (!accessToken) return;
    try {
      await followUpsService.reschedule(item.id, { followUpDate: toIso(1, 11) }, { accessToken });
      notifySuccess('Moved to tomorrow');
      setActiveRow(null);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to reschedule.' });
    }
  };

  const callNumber = (phone?: string) => {
    const clean = String(phone || '').replace(/\D/g, '');
    if (!clean) return notifyInfo('No mobile number');
    void Linking.openURL(`tel:${clean}`);
  };

  const openWhatsApp = (phone?: string) => {
    const clean = String(phone || '').replace(/\D/g, '');
    if (!clean) return notifyInfo('No mobile number');
    const full = clean.length === 10 ? `91${clean}` : clean;
    void Linking.openURL(`https://wa.me/${full}`);
  };

  const renderGroup = (title: string, rows: FollowUp[], overdue = false) => {
    if (!rows.length) return null;
    return (
      <View className="mb-5">
        <Text className={`mb-2.5 text-[19px] font-extrabold ${C.ink}`}>{title}</Text>
        <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          {rows.map((f, idx) => {
            const cname = f.customer?.name || `Customer #${f.customerId}`;
            const timeLabel = formatDue(f.followUpDate, overdue);
            const subtitle = [timeLabel, f.note || f.type].filter(Boolean).join(' · ');
            return (
              <Pressable
                key={f.id}
                onPress={() => setActiveRow(f)}
                className={`flex-row items-center px-4 py-3.5 ${
                  idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                }`}
              >
                <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                  <Text className="text-[14px] font-extrabold text-[#5B4BFF]">{C.initials(cname)}</Text>
                </View>
                <View className="mr-2 min-w-0 flex-1">
                  <Text numberOfLines={1} className={`text-[15px] font-extrabold ${C.ink}`}>
                    {cname}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className={`mt-0.5 text-[12px] ${overdue ? 'font-semibold text-[#D93025]' : C.muted}`}
                  >
                    {subtitle || 'Follow-up'}
                  </Text>
                </View>
                <Pressable
                  onPress={e => {
                    e.stopPropagation?.();
                    openWhatsApp(f.customer?.phoneNumber);
                  }}
                  className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-[#E8F8EE]"
                >
                  <Feather name="message-circle" size={17} color="#15803D" />
                </Pressable>
                <Pressable
                  onPress={e => {
                    e.stopPropagation?.();
                    callNumber(f.customer?.phoneNumber);
                  }}
                  className="h-10 w-10 items-center justify-center rounded-full bg-[#EEECFF]"
                >
                  <Feather name="phone" size={17} color="#5B4BFF" />
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  const selectedAssigneeName =
    assigneeId && staff.find(u => Number(u.id) === assigneeId)?.name
      ? staff.find(u => Number(u.id) === assigneeId).name
      : 'Me';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 44 }}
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
        {/* Top Bar */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <C.MoreCircleButton
              accessibilityLabel="Back"
              icon="chevron-left"
              isDark={isDark}
              onPress={() => router.back()}
            />
            <View className="ml-3">
              <Text className={`text-[13px] font-semibold ${C.muted}`}>Calls and messages to do</Text>
              <Text className={`text-[28px] font-extrabold leading-8 ${C.ink}`}>Follow-ups</Text>
            </View>
          </View>
          <C.MoreCircleButton
            accessibilityLabel="Add reminder"
            icon="plus"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => void openReminderSheet()}
          />
        </View>

        {/* 4 Tabs */}
        <View className="mb-5 flex-row justify-between">
          {(
            [
              { count: todayList.length, id: 'today', label: 'Today' },
              { count: overdueList.length, id: 'late', label: 'Late' },
              { count: missedList.length, id: 'missed', label: 'Missed' },
              { count: doneList.length, id: 'done', label: 'Done' },
            ] as const
          ).map(item => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={active ? undefined : C.soft}
                className={`h-10 w-[23.5%] items-center justify-center rounded-full ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text numberOfLines={1} className={`text-[12px] font-bold ${active ? 'text-white' : C.ink}`}>
                  {item.label}{' '}
                  <Text className={active ? 'text-white/80' : 'text-[#5B4BFF]'}>
                    {item.count > 0 ? item.count : ''}
                  </Text>
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading && !todayList.length && !overdueList.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !todayList.length && !overdueList.length && !missedList.length && !doneList.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load follow-ups"
          />
        ) : (
          <>
            {tab === 'today' && (
              <>
                {renderGroup('Late', overdueList, true)}
                {renderGroup('Today', todayList, false)}
                {!overdueList.length && !todayList.length && (
                  <EmptyStateCard
                    description="Tap + above to add a reminder."
                    icon="check-circle"
                    iconBgClassName="bg-[#E8F8EE] dark:bg-emerald-950/50"
                    iconColor="#15803D"
                    title="All caught up today"
                  />
                )}
              </>
            )}
            {tab === 'late' &&
              (overdueList.length ? (
                renderGroup('Late', overdueList, true)
              ) : (
                <EmptyStateCard
                  description="No overdue follow-ups."
                  icon="check-circle"
                  iconBgClassName="bg-[#E8F8EE] dark:bg-emerald-950/50"
                  iconColor="#15803D"
                  title="Nothing overdue"
                />
              ))}
            {tab === 'missed' &&
              (missedList.length ? (
                renderGroup('Missed', missedList, true)
              ) : (
                <EmptyStateCard
                  description="No missed follow-ups."
                  icon="phone-missed"
                  title="No missed calls or messages"
                />
              ))}
            {tab === 'done' &&
              (doneList.length ? (
                renderGroup('Done', doneList, false)
              ) : (
                <EmptyStateCard
                  description="Completed follow-ups will appear here."
                  icon="check"
                  title="No completed follow-ups yet"
                />
              ))}
          </>
        )}
      </ScrollView>

      {/* Row Quick Action Sheet */}
      <Modal visible={!!activeRow} transparent animationType="slide" onRequestClose={() => setActiveRow(null)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <Text className={`mb-1 text-[18px] font-extrabold ${C.ink}`}>
              {activeRow?.customer?.name || 'Follow-up'}
            </Text>
            <Text className={`mb-4 text-[13px] ${C.muted}`}>{activeRow?.note || 'Update reminder status'}</Text>
            <Pressable
              onPress={() => activeRow && void handleMarkDone(activeRow)}
              className="mb-2.5 h-12 items-center justify-center rounded-full bg-[#15803D]"
            >
              <Text className="text-[15px] font-extrabold text-white">Mark done</Text>
            </Pressable>
            <Pressable
              onPress={() => activeRow && void handleRescheduleTomorrow(activeRow)}
              className="mb-2.5 h-12 items-center justify-center rounded-full bg-[#EEECFF]"
            >
              <Text className="text-[15px] font-extrabold text-[#5B4BFF]">Move to tomorrow</Text>
            </Pressable>
            <Pressable onPress={() => setActiveRow(null)} className="h-11 items-center justify-center">
              <Text className={`text-[14px] font-bold ${C.muted}`}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Screen 6: Remind me to... Bottom Sheet Modal */}
      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <View className="flex-1 justify-end bg-black/45">
          <Pressable className="flex-1" onPress={() => setSheetOpen(false)} />
          <View className="rounded-t-[30px] bg-[#F3F2F8] px-5 pb-7 pt-3 dark:bg-gray-950">
            <View className="mb-4 h-1 w-10 self-center rounded-full bg-gray-300 dark:bg-gray-700" />
            <Text className={`mb-4 text-[22px] font-extrabold ${C.ink}`}>Remind me to...</Text>

            {/* 3 Channel Cards */}
            <View className="mb-4 flex-row justify-between">
              {(
                [
                  { icon: 'phone', id: 'CALL', label: 'Call' },
                  { icon: 'message-circle', id: 'WHATSAPP', label: 'WhatsApp' },
                  { icon: 'shopping-bag', id: 'STORE_VISIT', label: 'Visit' },
                ] as const
              ).map(ch => {
                const active = channel === ch.id;
                return (
                  <Pressable
                    key={ch.id}
                    onPress={() => setChannel(ch.id)}
                    style={active ? undefined : C.soft}
                    className={`h-13 w-[31.5%] flex-row items-center justify-center rounded-[18px] bg-white py-3.5 dark:bg-gray-900 ${
                      active ? 'border-2 border-[#5B4BFF]' : ''
                    }`}
                  >
                    <Feather name={ch.icon} size={15} color={isDark ? '#FFFFFF' : '#15121F'} />
                    <Text className={`ml-1.5 text-[14px] font-bold ${C.ink}`}>{ch.label}</Text>
                    {active && (
                      <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                        <Feather name="check" size={11} color="#FFFFFF" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Text className={`mb-1.5 text-[13px] font-bold ${C.muted}`}>Customer</Text>
            <Pressable
              onPress={() => setCustomerPickerOpen(true)}
              style={C.soft}
              className="mb-4 h-13 flex-row items-center justify-between rounded-[18px] bg-white px-4 py-3.5 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-semibold ${selectedCustomer ? C.ink : 'text-[#9A96AE]'}`}>
                {selectedCustomer?.name || 'Choose customer'}
              </Text>
              <Feather name="chevron-right" size={17} color="#5B4BFF" />
            </Pressable>

            <Text className={`mb-1.5 text-[13px] font-bold ${C.muted}`}>When?</Text>
            <View className="mb-3 flex-row justify-between">
              {WHEN_CHOICES.map((w, idx) => {
                const active = whenIdx === idx;
                return (
                  <Pressable
                    key={w.label}
                    onPress={() => setWhenIdx(idx)}
                    style={active ? undefined : C.soft}
                    className={`w-[31.5%] items-center justify-center rounded-[18px] bg-white py-3.5 dark:bg-gray-900 ${
                      active ? 'border-2 border-[#5B4BFF]' : ''
                    }`}
                  >
                    <Text numberOfLines={1} className={`text-[13px] font-bold ${C.ink}`}>
                      {w.label}
                    </Text>
                    {active && (
                      <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                        <Feather name="check" size={11} color="#FFFFFF" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
            {whenIdx === 2 && (
              <TextInput
                value={customDate}
                onChangeText={setCustomDate}
                placeholder="YYYY-MM-DD HH:MM"
                placeholderTextColor="#9A96AE"
                style={{ minWidth: 0 }}
                className={`mb-3 h-12 rounded-[16px] bg-white px-4 text-[14px] dark:bg-gray-900 ${C.ink}`}
              />
            )}

            <Text className={`mb-1.5 text-[13px] font-bold ${C.muted}`}>Note</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Ask about cover and screen guard"
              placeholderTextColor="#9A96AE"
              style={[C.soft, { minWidth: 0 }]}
              className={`mb-4 h-13 rounded-[18px] bg-white px-4 py-3.5 text-[15px] font-medium dark:bg-gray-900 ${C.ink}`}
            />

            <Text className={`mb-1.5 text-[13px] font-bold ${C.muted}`}>Who will do it?</Text>
            <Pressable
              onPress={() => staff.length && setAssigneePickerOpen(true)}
              style={C.soft}
              className="mb-5 h-13 flex-row items-center justify-between rounded-[18px] bg-white px-4 py-3.5 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-semibold ${C.ink}`}>{selectedAssigneeName}</Text>
              <Feather name="chevron-down" size={17} color="#5B4BFF" />
            </Pressable>

            <Pressable
              disabled={saving}
              onPress={() => void handleSaveReminder()}
              className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]"
            >
              <Text className="text-[16px] font-extrabold text-white">{saving ? 'Saving…' : 'Save reminder'}</Text>
            </Pressable>
          </View>
        </View>

        {/* Customer Picker */}
        <Modal
          visible={customerPickerOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setCustomerPickerOpen(false)}
        >
          <View className="flex-1 justify-end bg-black/45">
            <View className="max-h-[68%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className={`text-[18px] font-extrabold ${C.ink}`}>Choose customer</Text>
                <Pressable onPress={() => setCustomerPickerOpen(false)}>
                  <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
                </Pressable>
              </View>
              <TextInput
                value={customerSearch}
                onChangeText={setCustomerSearch}
                placeholder="Search customer..."
                placeholderTextColor="#9A96AE"
                style={{ minWidth: 0 }}
                className={`mb-3 h-11 rounded-2xl bg-[#F6F5FA] px-4 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />
              <FlatList
                data={customers.filter(c =>
                  `${c.name} ${c.phoneNumber}`.toLowerCase().includes(customerSearch.trim().toLowerCase()),
                )}
                keyExtractor={item => String(item.id)}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      setSelectedCustomer(item);
                      setCustomerPickerOpen(false);
                    }}
                    className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3 dark:bg-gray-800"
                  >
                    <Text className={`text-[14px] font-bold ${C.ink}`}>{item.name}</Text>
                    <Text className={`text-[12px] ${C.muted}`}>{item.phoneNumber}</Text>
                  </Pressable>
                )}
              />
            </View>
          </View>
        </Modal>

        {/* Assignee Picker */}
        <Modal
          visible={assigneePickerOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setAssigneePickerOpen(false)}
        >
          <View className="flex-1 justify-end bg-black/45">
            <View className="max-h-[60%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className={`text-[18px] font-extrabold ${C.ink}`}>Assign to</Text>
                <Pressable onPress={() => setAssigneePickerOpen(false)}>
                  <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
                </Pressable>
              </View>
              <FlatList
                data={staff}
                keyExtractor={item => String(item.id)}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      setAssigneeId(Number(item.id));
                      setAssigneePickerOpen(false);
                    }}
                    className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3 dark:bg-gray-800"
                  >
                    <Text className={`text-[14px] font-bold ${C.ink}`}>{item.name}</Text>
                    <Text className={`text-[12px] ${C.muted}`}>{String(item.role || '').replace('_', ' ')}</Text>
                  </Pressable>
                )}
              />
            </View>
          </View>
        </Modal>
      </Modal>
    </SafeAreaView>
  );
}
