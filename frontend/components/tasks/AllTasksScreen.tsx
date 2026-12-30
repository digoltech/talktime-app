import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import { notifyError, notifySuccess } from '@/lib/toast';
import adminTasksService from '@/services/adminTasks.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type TabKey = 'doing' | 'done' | 'todo';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
const PRIORITY_LABEL: Record<string, string> = { HIGH: 'High', LOW: 'Low', MEDIUM: 'Medium', URGENT: 'Urgent' };
const PRIORITY_TONE: Record<string, { bg: string; text: string }> = {
  HIGH: { bg: 'bg-[#FDF3E3]', text: 'text-[#B45309]' },
  LOW: { bg: 'bg-[#F3F2F8]', text: 'text-[#6B6780]' },
  MEDIUM: { bg: 'bg-[#EEECFF]', text: 'text-[#5B4BFF]' },
  URGENT: { bg: 'bg-[#FDECEC]', text: 'text-[#D93025]' },
};
const DUE_OPTIONS = [
  { days: 0, label: 'Today' },
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: 'In 3 days' },
  { days: 7, label: 'Next week' },
];

export function AllTasksScreen(_props: { title?: string }) {
  const { accessToken, storeId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [tab, setTab] = useState<TabKey>('todo');
  const [tasks, setTasks] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [createOpen, setCreateOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDetails, setTaskDetails] = useState('');
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>('URGENT');
  const [assigneeId, setAssigneeId] = useState<number | null>(null);
  const [dueDays, setDueDays] = useState(0);
  const [picker, setPicker] = useState<'due' | 'staff' | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      setErrorMessage(null);
      setNowMs(Date.now());
      const [taskRes, staffRes] = await Promise.allSettled([
        adminTasksService.list<any>({ includeResolved: true }, { accessToken }),
        usersService.list<any>({ limit: 50, page: 1 }, { accessToken }),
      ]);
      if (taskRes.status === 'fulfilled') {
        const rows = taskRes.value.data?.tasks ?? taskRes.value.data?.data ?? [];
        setTasks(Array.isArray(rows) ? rows : []);
      } else {
        setErrorMessage(mapApiError(taskRes.reason, { action: 'Load tasks' }).message);
      }
      if (staffRes.status === 'fulfilled') {
        const rows = staffRes.value.data?.users ?? staffRes.value.data?.data ?? [];
        setStaff(Array.isArray(rows) ? rows : []);
      }
    } catch (error) {
      setErrorMessage(mapApiError(error, { action: 'Load tasks' }).message);
      notifyError(error, { fallbackMessage: 'Failed to load tasks.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const grouped = useMemo(() => {
    const todo = tasks.filter(t => ['OPEN', 'PENDING', 'TODO'].includes(String(t.status).toUpperCase()));
    const doing = tasks.filter(t => ['IN_PROGRESS', 'DOING'].includes(String(t.status).toUpperCase()));
    const done = tasks.filter(t => ['COMPLETED', 'DONE', 'RESOLVED'].includes(String(t.status).toUpperCase()));
    return { doing, done, todo };
  }, [tasks]);

  const openCount = grouped.todo.length + grouped.doing.length;
  const lateCount = useMemo(
    () =>
      [...grouped.todo, ...grouped.doing].filter(t => {
        if (!t.dueDate) return false;
        return new Date(t.dueDate).getTime() < nowMs;
      }).length,
    [grouped.doing, grouped.todo, nowMs],
  );

  const advanceStatus = async (task: any) => {
    const st = String(task.status).toUpperCase();
    const next = ['OPEN', 'PENDING', 'TODO'].includes(st) ? 'IN_PROGRESS' : 'COMPLETED';
    try {
      await adminTasksService.update(task.id, { status: next as any }, { accessToken });
      notifySuccess(next === 'COMPLETED' ? 'Task completed' : 'Moved to Doing');
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not update task.' });
    }
  };

  const handleCreate = async () => {
    if (!taskTitle.trim()) {
      return notifyError('Enter what needs to be done.', { title: 'Title Required' });
    }
    const due = new Date();
    due.setDate(due.getDate() + dueDays);
    try {
      setSaving(true);
      await usersService.post(
        '/admin-tasks',
        {
          assignedToId: assigneeId ?? undefined,
          description: taskDetails.trim() || undefined,
          dueDate: due.toISOString(),
          priority,
          storeId: storeId ?? undefined,
          title: taskTitle.trim(),
        },
        undefined,
        { accessToken },
      );
      notifySuccess('Task created');
      setCreateOpen(false);
      setTaskTitle('');
      setTaskDetails('');
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not create task.' });
    } finally {
      setSaving(false);
    }
  };

  const visible = grouped[tab];
  const selectedStaff = staff.find(s => Number(s.id) === Number(assigneeId));

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <View className="mb-4 flex-row items-center justify-between">
          <View>
            <Text className={`text-[13px] font-semibold ${M.muted}`}>
              {openCount} open · {lateCount} late
            </Text>
            <Text className={`text-[28px] font-extrabold ${M.ink}`}>Tasks</Text>
          </View>
          <M.MoreCircleButton
            accessibilityLabel="New task"
            icon="plus"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => setCreateOpen(true)}
          />
        </View>

        <View className="mb-4 flex-row justify-between">
          {(
            [
              ['todo', 'To do', grouped.todo.length],
              ['doing', 'Doing', grouped.doing.length],
              ['done', 'Done', undefined],
            ] as const
          ).map(([key, label, count]) => {
            const active = tab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                style={active ? undefined : M.soft}
                className={`h-10 w-[31.8%] flex-row items-center justify-center rounded-full px-3 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[14px] font-bold ${active ? 'text-white' : M.ink}`}>{label}</Text>
                {count !== undefined && (
                  <Text className={`ml-1.5 text-[12px] font-bold ${active ? 'text-white/90' : 'text-[#5B4BFF]'}`}>
                    {count}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        {loading && !tasks.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !tasks.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load()}
            title="Could not load tasks"
          />
        ) : visible.length === 0 ? (
          <EmptyStateCard description="No tasks in this list yet." icon="check-square" title="No tasks" />
        ) : (
          visible.map(t => {
            const pKey = String(t.priority || 'MEDIUM').toUpperCase();
            const tone = PRIORITY_TONE[pKey] ?? PRIORITY_TONE.MEDIUM;
            const assignee = t.assignedTo?.name || 'Unassigned';
            return (
              <Pressable
                key={t.id}
                onPress={() => (tab !== 'done' ? void advanceStatus(t) : undefined)}
                style={M.soft}
                className="mb-3 rounded-[24px] bg-white p-4 dark:bg-gray-900"
              >
                <View className="flex-row items-start justify-between">
                  <Text numberOfLines={2} className={`mr-2 flex-1 text-[16px] font-bold ${M.ink}`}>
                    {t.title}
                  </Text>
                  <View className={`rounded-full px-3 py-1 ${tone.bg}`}>
                    <Text className={`text-[12px] font-bold ${tone.text}`}>{PRIORITY_LABEL[pKey] || pKey}</Text>
                  </View>
                </View>
                {!!t.description && (
                  <Text numberOfLines={2} className={`mt-1.5 text-[13px] ${M.muted}`}>
                    {t.description}
                  </Text>
                )}
                <View className="mt-3 flex-row items-center">
                  <View className="mr-2 h-6 w-6 items-center justify-center rounded-full bg-[#EEECFF]">
                    <Text className="text-[10px] font-extrabold text-[#5B4BFF]">{M.initials(assignee)}</Text>
                  </View>
                  <Feather name="clock" size={13} color="#8A869E" />
                  <Text className={`ml-1.5 text-[12px] font-medium ${M.muted}`}>
                    {t.dueDate
                      ? new Date(t.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                      : 'Due today'}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* New Task Modal (Mockup #4) */}
      <Modal visible={createOpen} animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
          <View className="flex-row items-center justify-between px-5 pt-3 pb-4">
            <Text onPress={() => setCreateOpen(false)} className="text-[15px] font-bold text-[#5B4BFF]">
              Cancel
            </Text>
            <Text className={`text-[17px] font-extrabold ${M.ink}`}>New task</Text>
            <Text
              onPress={saving ? undefined : () => void handleCreate()}
              className="text-[15px] font-bold text-[#5B4BFF]"
            >
              {saving ? 'Saving…' : 'Save'}
            </Text>
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 32, paddingHorizontal: 20 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>What to do?</Text>
            <TextInput
              value={taskTitle}
              onChangeText={setTaskTitle}
              placeholder="Restock Galaxy A35 Lilac"
              placeholderTextColor="#9CA3AF"
              style={[M.soft, { minWidth: 0 }]}
              className={`mb-4 h-12 rounded-[18px] border-2 border-[#5B4BFF] bg-white px-4 text-[15px] font-medium dark:bg-gray-900 ${M.ink}`}
            />

            <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>Details</Text>
            <View
              style={M.soft}
              className="mb-4 min-h-[100px] overflow-hidden rounded-[20px] bg-white p-4 dark:bg-gray-900"
            >
              <TextInput
                value={taskDetails}
                onChangeText={setTaskDetails}
                placeholder="Order 10 pcs from distributor"
                placeholderTextColor="#9CA3AF"
                multiline
                textAlignVertical="top"
                style={{ minWidth: 0, width: '100%' }}
                className={`min-h-[68px] text-[15px] ${M.ink}`}
              />
            </View>

            <Text className={`mb-2 text-[13px] font-semibold ${M.muted}`}>How urgent?</Text>
            <View className="mb-4 flex-row justify-between">
              {PRIORITIES.map(p => {
                const active = priority === p;
                return (
                  <Pressable
                    key={p}
                    onPress={() => setPriority(p)}
                    style={M.soft}
                    className={`h-12 w-[23.5%] items-center justify-center rounded-[16px] border-2 bg-white dark:bg-gray-900 ${
                      active ? 'border-[#5B4BFF]' : 'border-transparent'
                    }`}
                  >
                    <Text className={`text-[13px] font-bold ${M.ink}`}>{PRIORITY_LABEL[p]}</Text>
                    {active && (
                      <View className="absolute -right-1 -top-2 h-[18px] w-[18px] items-center justify-center rounded-full bg-[#5B4BFF]">
                        <Feather name="check" size={11} color="#FFFFFF" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            <View className="flex-row justify-between">
              <View className="w-[48.5%]">
                <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>Give to</Text>
                <Pressable
                  onPress={() => setPicker('staff')}
                  style={M.soft}
                  className="h-12 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
                >
                  <Text numberOfLines={1} className={`flex-1 text-[15px] font-medium ${M.ink}`}>
                    {selectedStaff?.name?.split(' ')[0] || 'Anyone'}
                  </Text>
                  <Feather name="chevron-down" size={17} color="#5B4BFF" />
                </Pressable>
              </View>
              <View className="w-[48.5%]">
                <Text className={`mb-1.5 text-[13px] font-semibold ${M.muted}`}>By</Text>
                <Pressable
                  onPress={() => setPicker('due')}
                  style={M.soft}
                  className="h-12 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
                >
                  <Text numberOfLines={1} className={`flex-1 text-[15px] font-medium ${M.ink}`}>
                    {DUE_OPTIONS.find(d => d.days === dueDays)?.label || 'Today'}
                  </Text>
                  <Feather name="calendar" size={17} color="#5B4BFF" />
                </Pressable>
              </View>
            </View>
          </ScrollView>

          <Modal visible={Boolean(picker)} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
            <View className="flex-1 justify-end bg-black/30">
              <Pressable className="flex-1" onPress={() => setPicker(null)} />
              <View className="rounded-t-[28px] bg-[#F3F2F8] p-5 dark:bg-gray-950">
                <View className="mb-3 flex-row items-center justify-between">
                  <Text className={`text-[18px] font-extrabold ${M.ink}`}>
                    {picker === 'staff' ? 'Assign to staff' : 'Due date'}
                  </Text>
                  <Text onPress={() => setPicker(null)} className="text-[14px] font-bold text-[#5B4BFF]">
                    Close
                  </Text>
                </View>
                <View className="flex-row flex-wrap gap-2.5">
                  {picker === 'staff'
                    ? staff.map(s => (
                        <M.MorePill
                          key={s.id}
                          active={Number(assigneeId) === Number(s.id)}
                          label={s.name}
                          onPress={() => {
                            setAssigneeId(Number(s.id));
                            setPicker(null);
                          }}
                        />
                      ))
                    : DUE_OPTIONS.map(d => (
                        <M.MorePill
                          key={d.days}
                          active={dueDays === d.days}
                          label={d.label}
                          onPress={() => {
                            setDueDays(d.days);
                            setPicker(null);
                          }}
                        />
                      ))}
                </View>
              </View>
            </View>
          </Modal>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
