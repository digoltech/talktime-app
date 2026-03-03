import { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { AdminTask, TaskStatus } from '@/types/task.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { getTaskTargetRoute } from '@/lib/taskNavigation';
import adminTasksService from '@/services/adminTasks.service';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';
import { Button } from '@/components/ui/Button';

type AllTasksScreenProps = {
  title: string;
};

const statusStyleMap = {
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  PENDING: 'bg-amber-100 text-amber-700',
  REJECTED: 'bg-rose-100 text-rose-700',
  RESOLVED: 'bg-emerald-100 text-emerald-700',
} as const;

const statusLabelMap = {
  IN_PROGRESS: 'In Progress',
  PENDING: 'Pending',
  REJECTED: 'Rejected',
  RESOLVED: 'Resolved',
} as const;

export function AllTasksScreen({ title }: AllTasksScreenProps) {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [tasks, setTasks] = useState<AdminTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [selectedView, setSelectedView] = useState<'ALL' | 'ACTIVE' | 'RESOLVED'>('ALL');
  const [deleteTaskId, setDeleteTaskId] = useState<number | null>(null);
  const [statusTask, setStatusTask] = useState<AdminTask | null>(null);

  const loadTasks = async () => {
    if (!accessToken) return;
    if (!refreshing) setLoading(true);
    try {
      const res = await adminTasksService.list<any>({ includeResolved: true }, { accessToken });
      setTasks((res.data?.data || []) as AdminTask[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load tasks' });
      setTasks([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [accessToken]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTasks();
  };

  const onUpdateStatus = (task: AdminTask) => {
    setStatusTask(task);
  };

  const updateTaskStatus = async (taskId: number, status: TaskStatus) => {
    if (!accessToken) return;
    setBusyTaskId(taskId);
    try {
      await adminTasksService.update(taskId, { status }, { accessToken });
      notifySuccess('Task updated');
      await loadTasks();
    } catch (error) {
      notifyError(error, { title: 'Failed to update task' });
    } finally {
      setBusyTaskId(null);
    }
  };

  const onDeleteTask = (taskId: number) => {
    setDeleteTaskId(taskId);
  };

  const confirmDeleteTask = async () => {
    if (!accessToken || !deleteTaskId) return;
    setBusyTaskId(deleteTaskId);
    try {
      await adminTasksService.remove(deleteTaskId, { accessToken });
      notifySuccess('Task deleted');
      setDeleteTaskId(null);
      await loadTasks();
    } catch (error) {
      notifyError(error, { title: 'Failed to delete task' });
    } finally {
      setBusyTaskId(null);
    }
  };

  const openTaskEntity = (task: AdminTask) => {
    const route = getTaskTargetRoute(task);
    if (!route) {
      notifyError('No target screen linked for this task', { title: 'Go To unavailable' });
      return;
    }
    router.push(route as any);
  };

  const filteredTasks =
    selectedView === 'ACTIVE'
      ? tasks.filter(task => task.status === 'PENDING' || task.status === 'IN_PROGRESS')
      : selectedView === 'RESOLVED'
        ? tasks.filter(task => task.status === 'RESOLVED')
        : tasks;

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView
        className="px-4"
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View className="flex-row gap-2 mb-3">
          <Pressable
            onPress={() => setSelectedView('ALL')}
            className={`px-3 py-2 rounded-lg border ${selectedView === 'ALL' ? 'bg-violet-600 border-violet-600' : 'bg-white border-gray-200'}`}
          >
            <Text className={`text-xs font-semibold ${selectedView === 'ALL' ? 'text-white' : 'text-gray-700'}`}>
              All ({tasks.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSelectedView('ACTIVE')}
            className={`px-3 py-2 rounded-lg border ${selectedView === 'ACTIVE' ? 'bg-amber-600 border-amber-600' : 'bg-white border-gray-200'}`}
          >
            <Text className={`text-xs font-semibold ${selectedView === 'ACTIVE' ? 'text-white' : 'text-gray-700'}`}>
              Active ({tasks.filter(task => task.status === 'PENDING' || task.status === 'IN_PROGRESS').length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSelectedView('RESOLVED')}
            className={`px-3 py-2 rounded-lg border ${selectedView === 'RESOLVED' ? 'bg-emerald-600 border-emerald-600' : 'bg-white border-gray-200'}`}
          >
            <Text className={`text-xs font-semibold ${selectedView === 'RESOLVED' ? 'text-white' : 'text-gray-700'}`}>
              Resolved ({tasks.filter(task => task.status === 'RESOLVED').length})
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <Text className="text-gray-600 dark:text-gray-300">Loading tasks...</Text>
        ) : filteredTasks.length === 0 ? (
          <Text className="text-gray-600 dark:text-gray-300">No tasks found.</Text>
        ) : (
          <View className="gap-3">
            {filteredTasks.map(task => (
              <View
                key={task.id}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4"
              >
                <View className="flex-row justify-between items-start">
                  <Text className="text-sm font-semibold text-gray-900 dark:text-white flex-1 pr-2" numberOfLines={2}>
                    {task.title}
                  </Text>
                  <Text
                    className={`text-[10px] px-2 py-1 rounded-full ${statusStyleMap[task.status] || 'bg-gray-100 text-gray-700'}`}
                  >
                    {statusLabelMap[task.status] || task.status}
                  </Text>
                </View>
                {!!task.description && (
                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2" numberOfLines={2}>
                    {task.description}
                  </Text>
                )}
                <View className="flex-row items-center justify-between mt-3">
                  <Text className="text-xs text-gray-500 dark:text-gray-400">Priority: {task.priority}</Text>
                  <Text className="text-xs text-gray-500 dark:text-gray-400">#{task.id}</Text>
                </View>

                <View className="flex-row gap-2 mt-3">
                  <Pressable
                    onPress={() => openTaskEntity(task)}
                    className="flex-1 rounded-lg border border-indigo-300 bg-indigo-50 py-2"
                  >
                    <Text className="text-xs font-semibold text-center text-indigo-700">Go To</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onUpdateStatus(task)}
                    disabled={busyTaskId === task.id}
                    className="flex-1 rounded-lg border border-violet-300 bg-violet-50 py-2"
                  >
                    <Text className="text-xs font-semibold text-center text-violet-700">
                      {busyTaskId === task.id ? 'Updating...' : 'Update'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteTask(task.id)}
                    disabled={busyTaskId === task.id}
                    className="flex-1 rounded-lg border border-rose-300 bg-rose-50 py-2"
                  >
                    <Text className="text-xs font-semibold text-center text-rose-700">Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <DeleteConfirmationModal
        visible={deleteTaskId !== null}
        title="Confirm Task Deletion"
        message="Are you sure you want to delete this task? This action is irreversible."
        loading={deleteTaskId !== null && busyTaskId === deleteTaskId}
        onCancel={() => setDeleteTaskId(null)}
        onConfirm={confirmDeleteTask}
      />
      <Modal
        animationType="fade"
        transparent
        visible={statusTask !== null}
        onRequestClose={() => setStatusTask(null)}
      >
        <Pressable
          onPress={() => setStatusTask(null)}
          className="flex-1 justify-center items-center bg-black/50 px-4"
        >
          <Pressable onPress={() => {}} className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <Text className="text-lg font-bold text-gray-900 dark:text-white">Update Task Status</Text>
            <Text className="text-sm text-gray-600 dark:text-gray-400 mt-1 mb-5">
              Choose the next status for this task.
            </Text>

            <View className="gap-3">
              <Button
                title="Mark In Progress"
                variant="primary"
                size="small"
                onPress={() => {
                  if (!statusTask) return;
                  setStatusTask(null);
                  updateTaskStatus(statusTask.id, 'IN_PROGRESS');
                }}
                disabled={busyTaskId === statusTask?.id}
              />
              <Button
                title="Mark Resolved"
                variant="success"
                size="small"
                onPress={() => {
                  if (!statusTask) return;
                  setStatusTask(null);
                  updateTaskStatus(statusTask.id, 'RESOLVED');
                }}
                disabled={busyTaskId === statusTask?.id}
              />
              <Button
                title="Mark Rejected"
                variant="danger"
                size="small"
                onPress={() => {
                  if (!statusTask) return;
                  setStatusTask(null);
                  updateTaskStatus(statusTask.id, 'REJECTED');
                }}
                disabled={busyTaskId === statusTask?.id}
              />
              <Button
                title="Cancel"
                variant="outline"
                size="small"
                onPress={() => setStatusTask(null)}
                disabled={busyTaskId === statusTask?.id}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
