import { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, useColorScheme } from 'react-native';
import { Card, OptionTile } from '@/components/ui/Kit'; // ⬅️ import OptionTile from Kit
import type { OldPhoneFormData } from '@/types/oldPhone.types';

/* ------------------------------ Images ------------------------------ */
const IMAGES = {
  'Front-Camera': require('@/assets/images/form4/Front-Camera.png'),
  'Back-Camera': require('@/assets/images/form4/Back-Camera.png'),
  'Camera-Glass': require('@/assets/images/form4/Camera-Glass.png'),
  'Face-Sensor': require('@/assets/images/form4/Face-Sensor.png'),

  'Volume-Button': require('@/assets/images/form4/Volume-Button.png'),
  'Power-Button': require('@/assets/images/form4/Power-Button.png'),
  'Silent-Button': require('@/assets/images/form4/Silent-Button.png'),
  Vibration: require('@/assets/images/form4/Vibration.png'),

  Wifi: require('@/assets/images/form4/Wifi.png'),
  Bluetooth: require('@/assets/images/form4/Bluetooth.png'),

  'Faulty-Battery': require('@/assets/images/form4/Faulty-Battery.png'),
  'Charging-Port': require('@/assets/images/form4/Charging-Port.png'),

  'Speaker-Fault': require('@/assets/images/form4/Speaker-Fault.png'),
  'Audio-Receiver': require('@/assets/images/form4/Audio-Receiver.png'),
  Mic: require('@/assets/images/form4/Mic.png'),

  'Fingerprint-Sensor': require('@/assets/images/form4/Fingerprint-Sensor.png'),
  'Proximity-Sensor': require('@/assets/images/form4/Proximity-Sensor.png'),
} as const;

type ImageKey = keyof typeof IMAGES;

/* ------------------------------ Data ------------------------------ */
const categories: {
  title: string;
  description: string;
  issues: { label: string; image: ImageKey }[];
}[] = [
  {
    title: 'Camera & Display',
    description: 'Camera functionality and visual components',
    issues: [
      { label: 'Front camera not working', image: 'Front-Camera' },
      { label: 'Back camera not working', image: 'Back-Camera' },
      { label: 'Camera glass broken', image: 'Camera-Glass' },
      { label: 'Face sensor not working', image: 'Face-Sensor' },
    ],
  },
  {
    title: 'Hardware Controls',
    description: 'Physical buttons and controls',
    issues: [
      { label: 'Volume button not working', image: 'Volume-Button' },
      { label: 'Power button not working', image: 'Power-Button' },
      { label: 'Silent button not working', image: 'Silent-Button' },
      { label: 'Vibration not working', image: 'Vibration' },
    ],
  },
  {
    title: 'Connectivity',
    description: 'Wireless and network features',
    issues: [
      { label: 'Wifi not working', image: 'Wifi' },
      { label: 'Bluetooth not working', image: 'Bluetooth' },
    ],
  },
  {
    title: 'Power & Charging',
    description: 'Battery and charging functionality',
    issues: [
      { label: 'Faulty battery', image: 'Faulty-Battery' },
      { label: 'Charging port not working', image: 'Charging-Port' },
    ],
  },
  {
    title: 'Audio & Sound',
    description: 'Sound input and output components',
    issues: [
      { label: 'Speaker fault', image: 'Speaker-Fault' },
      { label: 'Audio receiver not working', image: 'Audio-Receiver' },
      { label: 'Mic not working', image: 'Mic' },
    ],
  },
  {
    title: 'Sensors & Security',
    description: 'Biometric and proximity sensors',
    issues: [
      { label: 'Fingerprint sensor not working', image: 'Fingerprint-Sensor' },
      { label: 'Proximity sensor not working', image: 'Proximity-Sensor' },
    ],
  },
];

const allIssues = categories.flatMap(c => c.issues.map(i => i.label));

/* ------------------------------ Section header ------------------------------ */
function SectionHeader({
  title,
  description,
  issueCount,
  selectedCount,
}: {
  title: string;
  description: string;
  issueCount: number;
  selectedCount: number;
}) {
  const progress = issueCount > 0 ? Math.min(100, Math.max(0, (selectedCount / issueCount) * 100)) : 0;

  return (
    <View className="mb-3 px-1">
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-1">
          <Text className="text-[16px] font-extrabold text-gray-900 dark:text-gray-100">{title}</Text>
          <Text className="text-[12px] text-gray-500 dark:text-gray-400">{description}</Text>
        </View>
        <View className="ml-3 px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg">
          <Text className="text-xs font-bold text-gray-800 dark:text-gray-200">
            {selectedCount}/{issueCount}
          </Text>
        </View>
      </View>

      <View className="h-[6px] bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mt-1.5">
        <View style={{ width: `${progress}%` }} className="h-full rounded-full" />
      </View>
    </View>
  );
}

/* ------------------------------ Overall progress ------------------------------ */
function OverallProgress({ totalIssues, selectedIssues }: { totalIssues: number; selectedIssues: number }) {
  const percentage = totalIssues > 0 ? (selectedIssues / totalIssues) * 100 : 0;
  const severity = selectedIssues === 0 ? 'good' : selectedIssues <= 3 ? 'fair' : 'poor';
  const barColor = severity === 'good' ? '#10b981' : severity === 'fair' ? '#f59e0b' : '#ef4444';
  const chipBg =
    severity === 'good'
      ? 'bg-emerald-100 dark:bg-emerald-900/20'
      : severity === 'fair'
      ? 'bg-amber-100 dark:bg-amber-900/20'
      : 'bg-red-100 dark:bg-red-900/20';
  const chipText =
    severity === 'good'
      ? 'text-emerald-700 dark:text-emerald-300'
      : severity === 'fair'
      ? 'text-amber-700 dark:text-amber-300'
      : 'text-red-700 dark:text-red-300';
  const label = severity === 'good' ? 'Excellent' : severity === 'fair' ? 'Fair' : 'Poor';

  return (
    <View className="mb-5 mt-1 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-1">
          <Text className="text-[16px] font-extrabold text-gray-900 dark:text-gray-100 mb-0.5">Device Health</Text>
          <Text className="text-[12px] text-gray-500 dark:text-gray-400">
            {selectedIssues} of {totalIssues} components flagged
          </Text>
        </View>
        <View className={`flex-row items-center px-3 py-1.5 rounded-lg ${chipBg}`}>
          <Text className={`font-bold text-[13px] ${chipText}`}>{label}</Text>
        </View>
      </View>
      <View className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-[10px] overflow-hidden">
        <View style={{ width: `${percentage}%`, height: '100%', borderRadius: 999, backgroundColor: barColor }} />
      </View>
    </View>
  );
}

/* ------------------------------ Main ------------------------------ */
export default function Form4Step({
  value,
  setField,
}: {
  value: OldPhoneFormData;
  setField: (field: string, value: any) => void;
}) {
  const [state, setState] = useState((value.cashifyForm4 as unknown as Record<string, boolean>) || {});
  const colorScheme = useColorScheme();

  const mirrorToParent = (next: Record<string, boolean>) => {
    setState(next);
    setField('cashifyForm4', next);
  };

  const toggle = (issue: string) => {
    const next = { ...state, [issue]: !state[issue] };
    mirrorToParent(next);
  };

  const clearAll = () => mirrorToParent({});
  const selectAll = () => {
    const next: Record<string, boolean> = {};
    allIssues.forEach(i => (next[i] = true));
    mirrorToParent(next);
  };

  const selectedCount = useMemo(() => Object.values(state).filter(Boolean).length, [state]);
  const totalCount = allIssues.length;

  return (
    <Card className="mx-1 mb-8 bg-white dark:bg-gray-900 rounded-3xl overflow-hidden">
      <View className="p-5">
        {/* Title */}
        <View className="mb-4">
          <Text className="text-[20px] font-extrabold text-gray-900 dark:text-gray-100 mb-0.5">
            Functional Assessment
          </Text>
          <Text className="text-[13px] text-gray-600 dark:text-gray-400">
            Select any hardware or software issues affecting your device
          </Text>
        </View>

        <OverallProgress totalIssues={totalCount} selectedIssues={selectedCount} />

        {/* Actions */}
        <View className="flex-row gap-3 mb-5">
          <Pressable
            onPress={selectAll}
            className="flex-1 px-4 py-3 rounded-xl bg-blue-600 items-center justify-center active:bg-blue-700"
            accessibilityRole="button"
            accessibilityLabel="Select all issues"
          >
            <Text className="text-white text-sm font-bold">Select All ({totalCount})</Text>
          </Pressable>
          <Pressable
            onPress={clearAll}
            className="flex-1 px-4 py-3 rounded-xl border-2 bg-white border-gray-300 dark:bg-gray-800 dark:border-gray-600 items-center justify-center  active:bg-gray-50 dark:active:bg-gray-750"
            accessibilityRole="button"
            accessibilityLabel="Clear all issues"
          >
            <Text className="text-gray-700 dark:text-gray-300 text-sm font-bold">
              Clear{selectedCount ? ` (${selectedCount})` : ''}
            </Text>
          </Pressable>
        </View>

        {/* Content */}
        <ScrollView showsVerticalScrollIndicator={false}>
          {categories.map(cat => {
            const selectedInCat = cat.issues.filter(i => state[i.label]).length;
            return (
              <View key={cat.title} className="mb-6">
                <SectionHeader
                  title={cat.title}
                  description={cat.description}
                  issueCount={cat.issues.length}
                  selectedCount={selectedInCat}
                />

                {/* 2-column grid via OptionTile's w-[48%] */}
                <View className="flex-row flex-wrap justify-between">
                  {cat.issues.map(issue => (
                    <OptionTile
                      key={issue.label}
                      label={issue.label}
                      image={IMAGES[issue.image]}
                      selected={!!state[issue.label]}
                      onPress={() => toggle(issue.label)}
                      severity="none"
                    />
                  ))}
                </View>
              </View>
            );
          })}

          {selectedCount > 0 && (
            <View className="mt-2 p-4 bg-blue-50 dark:bg-blue-950/30 rounded-2xl border-2 border-blue-200 dark:border-blue-800">
              <View className="mb-2">
                <Text className="text-sm font-bold text-blue-900 dark:text-blue-100">Selected Issues</Text>
              </View>
              <Text className="text-xs text-blue-700 dark:text-blue-300 mb-3">
                {selectedCount} functional {selectedCount === 1 ? 'issue' : 'issues'} may affect device valuation
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {Object.entries(state)
                  .filter(([, v]) => v)
                  .map(([issue]) => (
                    <View
                      key={issue}
                      className="flex-row items-center px-3 py-2 bg-blue-100 dark:bg-blue-900/40 rounded-xl border border-blue-200 dark:border-blue-700"
                    >
                      <Text className="text-xs font-semibold text-blue-800 dark:text-blue-200 mr-2">{issue}</Text>
                      <Pressable
                        onPress={() => toggle(issue)}
                        accessibilityLabel={`Remove "${issue}" issue`}
                        className="pl-1"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text className="text-[12px] text-blue-700 dark:text-blue-300">Remove</Text>
                      </Pressable>
                    </View>
                  ))}
              </View>
            </View>
          )}

          <View style={{ height: 16 }} />
        </ScrollView>
      </View>
    </Card>
  );
}
