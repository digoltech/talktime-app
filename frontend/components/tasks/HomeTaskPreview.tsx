import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';

import type { AdminTask } from '@/types/task.types';

type HomeTaskPreviewProps = {
  tasks: AdminTask[];
  loading?: boolean;
  onViewAll: () => void;
};

const statusLabelMap = {
  IN_PROGRESS: 'In Progress',
  PENDING: 'Pending',
  REJECTED: 'Rejected',
  RESOLVED: 'Resolved',
} as const;

const priorityConfig: Record<string, { color: string; bg: string; darkBg: string }> = {
  HIGH: { color: '#EF4444', bg: 'bg-red-50', darkBg: 'dark:bg-red-900/20' },
  MEDIUM: { color: '#F59E0B', bg: 'bg-amber-50', darkBg: 'dark:bg-amber-900/20' },
  LOW: { color: '#10B981', bg: 'bg-emerald-50', darkBg: 'dark:bg-emerald-900/20' },
};

function PriorityDot({ priority }: { priority?: string }) {
  const cfg = priorityConfig[priority?.toUpperCase() ?? ''];
  if (!cfg) return null;
  return <View className="w-1.5 h-1.5 rounded-full mr-1" style={{ backgroundColor: cfg.color }} />;
}

function StatChip({
  label,
  value,
  gradientColors,
}: {
  label: string;
  value: number;
  gradientColors: [string, string];
}) {
  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className="flex-1 rounded-2xl px-4 py-3"
      style={{
        shadowColor: gradientColors[0],
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
      }}
    >
      <Text className="text-2xl font-bold text-white">{value}</Text>
      <Text className="text-[11px] font-semibold text-white/70 uppercase tracking-widest mt-0.5">{label}</Text>
    </LinearGradient>
  );
}

function FeaturedTaskCard({ task }: { task: AdminTask }) {
  return (
    <LinearGradient
      colors={['#7C10E8', '#4F00A8']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className="rounded-2xl p-4 mb-2 overflow-hidden"
      style={{
        shadowColor: '#6D00D9',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 6,
      }}
    >
      {/* Decorative circle */}
      <View className="absolute -top-6 -right-6 w-24 h-24 rounded-full bg-white/5" pointerEvents="none" />

      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center px-2 py-1 rounded-full bg-white/15">
          <View className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1.5" />
          <Text className="text-[10px] font-bold text-white uppercase tracking-widest">Active</Text>
        </View>
        <View className="flex-row items-center">
          <PriorityDot priority={task.priority} />
          <Text className="text-[10px] font-semibold text-white/60 uppercase tracking-wide">{task.priority}</Text>
        </View>
      </View>

      <Text className="text-base font-bold text-white leading-snug" numberOfLines={2}>
        {task.title}
      </Text>

      <View className="flex-row items-center justify-between mt-3">
        <View className="px-2.5 py-1 rounded-full bg-white/15">
          <Text className="text-[10px] font-semibold text-white/80">{statusLabelMap[task.status] || task.status}</Text>
        </View>
        <MaterialIcons name="arrow-forward" size={14} color="rgba(255,255,255,0.5)" />
      </View>
    </LinearGradient>
  );
}

function ActiveTaskRow({ task }: { task: AdminTask }) {
  return (
    <View
      className="flex-row items-center rounded-xl px-3 py-3 mb-2 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800"
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
      }}
    >
      <View className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-900/30 items-center justify-center mr-3">
        <MaterialIcons name="pending-actions" size={16} color="#D97706" />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-gray-900 dark:text-white" numberOfLines={1}>
          {task.title}
        </Text>
        <View className="flex-row items-center mt-0.5">
          <PriorityDot priority={task.priority} />
          <Text className="text-xs text-gray-400 dark:text-gray-500">{statusLabelMap[task.status] || task.status}</Text>
        </View>
      </View>
      <View className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30">
        <Text className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase">{task.priority}</Text>
      </View>
    </View>
  );
}

function ResolvedTaskRow({ task }: { task: AdminTask }) {
  return (
    <View className="flex-row items-center rounded-xl px-3 py-2.5 mb-2 bg-emerald-50/60 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/50">
      <View className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/40 items-center justify-center mr-2.5">
        <MaterialIcons name="check" size={12} color="#059669" />
      </View>
      <Text className="text-xs font-medium text-gray-600 dark:text-gray-300 flex-1" numberOfLines={1}>
        {task.title}
      </Text>
    </View>
  );
}

export function HomeTaskPreview({ tasks, loading = false, onViewAll }: HomeTaskPreviewProps) {
  const activeTasks = tasks.filter(t => t.status === 'PENDING' || t.status === 'IN_PROGRESS');
  const resolvedTasks = tasks.filter(t => t.status === 'RESOLVED');
  const featuredTask = activeTasks[0];

  return (
    <View
      className="bg-gray-50 dark:bg-gray-950 rounded-3xl p-4 border border-gray-100 dark:border-gray-800"
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 12,
        elevation: 3,
      }}
    >
      {/* Header */}
      <View className="flex-row justify-between items-center mb-4">
        <View className="flex-row items-center gap-2">
          <View className="w-8 h-8 rounded-xl bg-violet-100 dark:bg-violet-900/40 items-center justify-center">
            <MaterialIcons name="task" size={16} color="#6D00D9" />
          </View>
          <Text className="text-base font-bold text-gray-900 dark:text-white tracking-tight">Task Center</Text>
        </View>
        <Pressable
          onPress={onViewAll}
          className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800"
        >
          <Text className="text-xs font-semibold text-violet-700 dark:text-violet-300">View All</Text>
          <MaterialIcons name="chevron-right" size={12} color="#6D00D9" />
        </Pressable>
      </View>

      {/* Stats row */}
      <View className="flex-row gap-3 mb-4">
        <StatChip label="Active" value={activeTasks.length} gradientColors={['#F59E0B', '#D97706']} />
        <StatChip label="Resolved" value={resolvedTasks.length} gradientColors={['#10B981', '#059669']} />
      </View>

      {/* Body */}
      {loading ? (
        <View className="items-center py-6">
          <MaterialIcons name="hourglass-empty" size={24} color="#6D00D9" />
          <Text className="text-sm text-gray-400 mt-2">Loading tasks…</Text>
        </View>
      ) : tasks.length === 0 ? (
        <View className="items-center py-6 border border-dashed border-gray-200 dark:border-gray-700 rounded-2xl">
          <MaterialIcons name="task-alt" size={28} color="#D1D5DB" />
          <Text className="text-sm text-gray-400 dark:text-gray-500 mt-2">No tasks available</Text>
        </View>
      ) : (
        <>
          {/* Featured task */}
          {!!featuredTask && <FeaturedTaskCard task={featuredTask} />}

          {/* Remaining active tasks */}
          {activeTasks.slice(1, 3).map(task => (
            <ActiveTaskRow key={task.id} task={task} />
          ))}

          {/* Resolved tasks */}
          {resolvedTasks.length > 0 && (
            <View className="mt-1">
              <View className="flex-row items-center gap-1.5 mb-2">
                <View className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest">
                  Recently Resolved
                </Text>
              </View>
              {resolvedTasks.slice(0, 2).map(task => (
                <ResolvedTaskRow key={task.id} task={task} />
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}
