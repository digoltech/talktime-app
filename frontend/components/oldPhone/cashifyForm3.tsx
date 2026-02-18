import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Image,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';
import { Card, ToggleRow } from '@/components/ui/Kit';
import type { OldPhoneFormData } from '@/types/oldPhone.types';
import type { ImageSourcePropType } from 'react-native';

const IMAGES = {
  ScreenCrackedOptions: {
    '01': require('@/assets/images/form3/ScreenCrackedOptions/01.png'),
    '02': require('@/assets/images/form3/ScreenCrackedOptions/02.png'),
    '03': require('@/assets/images/form3/ScreenCrackedOptions/03.png'),
    '04': require('@/assets/images/form3/ScreenCrackedOptions/04.png'),
  },
  DeadPixelsOptions: {
    '01': require('@/assets/images/form3/DeadPixelsOptions/01.png'),
    '02': require('@/assets/images/form3/DeadPixelsOptions/02.png'),
    '03': require('@/assets/images/form3/DeadPixelsOptions/03.png'),
  },
  LinesOptions: {
    '01': require('@/assets/images/form3/LinesOptions/01.png'),
    '02': require('@/assets/images/form3/LinesOptions/02.png'),
    '03': require('@/assets/images/form3/LinesOptions/03.png'),
  },
  DiscolorationOptions: {
    '01': require('@/assets/images/form3/DiscolorationOptions/01.png'),
    '02': require('@/assets/images/form3/DiscolorationOptions/02.png'),
    '03': require('@/assets/images/form3/DiscolorationOptions/03.png'),
  },
  BodyScratchOptions: {
    '01': require('@/assets/images/form3/BodyScratchOptions/01.png'),
    '02': require('@/assets/images/form3/BodyScratchOptions/02.png'),
    '03': require('@/assets/images/form3/BodyScratchOptions/03.png'),
  },
  BodyDentOptions: {
    '01': require('@/assets/images/form3/BodyDentOptions/01.png'),
    '02': require('@/assets/images/form3/BodyDentOptions/02.png'),
    '03': require('@/assets/images/form3/BodyDentOptions/03.png'),
  },
  PanelConditionOptions: {
    '01': require('@/assets/images/form3/PanelConditionOptions/01.png'),
    '02': require('@/assets/images/form3/PanelConditionOptions/02.png'),
    '03': require('@/assets/images/form3/PanelConditionOptions/03.png'),
  },
  BentScreenOptions: {
    '01': require('@/assets/images/form3/BentScreenOptions/01.png'),
    '02': require('@/assets/images/form3/BentScreenOptions/02.png'),
    '03': require('@/assets/images/form3/BentScreenOptions/03.png'),
  },
} as const;

const TOGGLE_ROW_IMAGES = {
  screenIssues: require('@/assets/images/form3/01.png'),
  displayAnomalies: require('@/assets/images/form3/02.png'),
  bodyDamage: require('@/assets/images/form3/03.png'),
  panelDamage: require('@/assets/images/form3/04.png'),
};

type Severity = 'none' | 'low' | 'medium' | 'high';

type SubData = {
  screenCracked: { option: string };
  linesSpots: { deadPixels: string; lines: string; discoloration: string };
  scratchesDents: { scratches: string; dents: string };
  panelMissing: { panelCondition: string; bentScreen: string };
};

type GroupKey = keyof SubData;

const SCREEN_CRACKED_OPTIONS = [
  {
    key: 'glass_cracked',
    label: 'Screen/Glass cracked',
    image: IMAGES.ScreenCrackedOptions['01'],
    severity: 'high' as Severity,
  },
  {
    key: 'chip_outside',
    label: 'Chipped outside display',
    image: IMAGES.ScreenCrackedOptions['02'],
    severity: 'medium' as Severity,
  },
  {
    key: 'scratches_more_than_2',
    label: 'More than 2 scratches',
    image: IMAGES.ScreenCrackedOptions['03'],
    severity: 'medium' as Severity,
  },
  {
    key: 'scratches_less_than_2',
    label: '1–2 light scratches',
    image: IMAGES.ScreenCrackedOptions['04'],
    severity: 'low' as Severity,
  },
];

const DEAD_PIXELS_OPTIONS = [
  { key: 'none', label: 'None', image: IMAGES.DeadPixelsOptions['01'], severity: 'none' as Severity },
  {
    key: 'light_spots',
    label: 'Light small spots',
    image: IMAGES.DeadPixelsOptions['02'],
    severity: 'low' as Severity,
  },
  {
    key: 'heavy_spots',
    label: 'Large heavy spots',
    image: IMAGES.DeadPixelsOptions['03'],
    severity: 'high' as Severity,
  },
];

const LINES_OPTIONS = [
  { key: 'none', label: 'None', image: IMAGES.LinesOptions['01'], severity: 'none' as Severity },
  { key: 'single_lines', label: 'Single line', image: IMAGES.LinesOptions['02'], severity: 'medium' as Severity },
  { key: 'multiple_lines', label: 'Multiple lines', image: IMAGES.LinesOptions['03'], severity: 'high' as Severity },
];

const DISCOLORATION_OPTIONS = [
  { key: 'none', label: 'None', image: IMAGES.DiscolorationOptions['01'], severity: 'none' as Severity },
  {
    key: 'tint_screen',
    label: 'Color tint/patch',
    image: IMAGES.DiscolorationOptions['02'],
    severity: 'medium' as Severity,
  },
  {
    key: 'burnin_screen',
    label: 'Burn-in/ghosting',
    image: IMAGES.DiscolorationOptions['03'],
    severity: 'high' as Severity,
  },
];

const BODY_SCRATCH_OPTIONS = [
  { key: 'none', label: 'None', image: IMAGES.BodyScratchOptions['01'], severity: 'none' as Severity },
  {
    key: 'light_scratch',
    label: 'Light (hairline)',
    image: IMAGES.BodyScratchOptions['02'],
    severity: 'low' as Severity,
  },
  { key: 'heavy_scratch', label: 'Heavy (many)', image: IMAGES.BodyScratchOptions['03'], severity: 'high' as Severity },
];

const BODY_DENT_OPTIONS = [
  { key: 'none', label: 'None', image: IMAGES.BodyDentOptions['01'], severity: 'none' as Severity },
  { key: 'minor_dent', label: 'Minor dent', image: IMAGES.BodyDentOptions['02'], severity: 'medium' as Severity },
  {
    key: 'major_dent',
    label: 'Multiple/major dents',
    image: IMAGES.BodyDentOptions['03'],
    severity: 'high' as Severity,
  },
];

const PANEL_CONDITION_OPTIONS = [
  { key: 'intact', label: 'Panel intact', image: IMAGES.PanelConditionOptions['01'], severity: 'none' as Severity },
  {
    key: 'cracked_side_back',
    label: 'Cracked (side/back)',
    image: IMAGES.PanelConditionOptions['02'],
    severity: 'high' as Severity,
  },
  {
    key: 'missing_panel',
    label: 'Panel missing',
    image: IMAGES.PanelConditionOptions['03'],
    severity: 'high' as Severity,
  },
];

const BENT_SCREEN_OPTIONS = [
  { key: 'none', label: 'No bend', image: IMAGES.BentScreenOptions['01'], severity: 'none' as Severity },
  { key: 'slight_bend', label: 'Slight bend', image: IMAGES.BentScreenOptions['02'], severity: 'medium' as Severity },
  { key: 'high_bend', label: 'Severe bend', image: IMAGES.BentScreenOptions['03'], severity: 'high' as Severity },
];

/* ----------------------------------------------------------------------------
 * UI bits
 * --------------------------------------------------------------------------*/
function Chip({ text }: { text: string }) {
  return (
    <View className="px-2 py-1 bg-blue-100 dark:bg-blue-900/40 rounded-lg mr-2 mb-2">
      <Text className="text-[11px] text-blue-800 dark:text-blue-200">{text}</Text>
    </View>
  );
}

function SectionLite({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View className="mb-5">
      <Text className="text-[15px] font-semibold text-gray-900 dark:text-gray-100 mb-1">{title}</Text>
      {!!subtitle && <Text className="text-[12px] text-gray-600 dark:text-gray-400 mb-2">{subtitle}</Text>}
      {children}
    </View>
  );
}

function OptionTileLite({
  label,
  image,
  selected,
  severity,
  onPress,
}: {
  label: string;
  image: ImageSourcePropType;
  selected: boolean;
  severity?: Severity;
  onPress: () => void;
}) {
  const base = 'w-[48%] mb-3 rounded-xl overflow-hidden border';
  const notSel = 'border-purple-200 bg-red-50 dark:bg-red-900/20';

  return (
    <Pressable onPress={onPress} className={`${base} ${selected ? 'border-green-500 ' : notSel}`}>
      <Image
        source={image}
        style={{ width: '100%', height: 100, resizeMode: 'cover', backgroundColor: '#fff' }}
        resizeMode="contain"
      />
      <View className={`${selected ? 'bg-blue-50 dark:bg-blue-900/20' : 'bg-white dark:bg-gray-900'} p-2`}>
        <Text
          className={`text-[12px] text-center ${
            selected ? 'text-green-700 dark:text-green-300 font-medium' : 'text-gray-800 dark:text-gray-200'
          }`}
        >
          {label}
        </Text>
      </View>
      {selected && (
        <View className="absolute top-1 right-1 w-5 h-5 rounded-full bg-green-600 items-center justify-center">
          <Text className="text-white text-[10px] font-bold">✓</Text>
        </View>
      )}
    </Pressable>
  );
}

const DEFAULTS: SubData = {
  screenCracked: { option: 'none' },
  linesSpots: { deadPixels: 'none', lines: 'none', discoloration: 'none' },
  scratchesDents: { scratches: 'none', dents: 'none' },
  panelMissing: { panelCondition: 'intact', bentScreen: 'none' },
};

function normalizeIn(v?: Partial<SubData>): SubData {
  return {
    screenCracked: { option: v?.screenCracked?.option?.trim() || DEFAULTS.screenCracked.option },
    linesSpots: {
      deadPixels: v?.linesSpots?.deadPixels?.trim() || DEFAULTS.linesSpots.deadPixels,
      lines: v?.linesSpots?.lines?.trim() || DEFAULTS.linesSpots.lines,
      discoloration: v?.linesSpots?.discoloration?.trim() || DEFAULTS.linesSpots.discoloration,
    },
    scratchesDents: {
      scratches: v?.scratchesDents?.scratches?.trim() || DEFAULTS.scratchesDents.scratches,
      dents: v?.scratchesDents?.dents?.trim() || DEFAULTS.scratchesDents.dents,
    },
    panelMissing: {
      panelCondition: v?.panelMissing?.panelCondition?.trim() || DEFAULTS.panelMissing.panelCondition,
      bentScreen: v?.panelMissing?.bentScreen?.trim() || DEFAULTS.panelMissing.bentScreen,
    },
  };
}

function isNoneGroup(k: GroupKey, s: SubData) {
  if (k === 'screenCracked') return s.screenCracked.option === 'none';
  if (k === 'linesSpots')
    return s.linesSpots.deadPixels === 'none' && s.linesSpots.lines === 'none' && s.linesSpots.discoloration === 'none';
  if (k === 'scratchesDents') return s.scratchesDents.scratches === 'none' && s.scratchesDents.dents === 'none';
  return s.panelMissing.panelCondition === 'intact' && s.panelMissing.bentScreen === 'none';
}

function CustomModal({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!visible) return null;

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View className="absolute inset-0 z-50 bg-white dark:bg-gray-900">
        {/* If keyboard may overlap inputs, keep this */}
        <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={{ flex: 1 }}>
          {/* Header */}
          <View className="px-4 py-6 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between">
            <Text className="text-[16px] font-semibold text-gray-900 dark:text-gray-100">{title}</Text>
            <TouchableOpacity onPress={onClose} className="px-2 py-2 rounded-lg bg-gray-100 dark:bg-gray-800">
              <Text className="text-[15px] text-gray-700 dark:text-gray-300">Close</Text>
            </TouchableOpacity>
          </View>

          {/* Scrollable body must live inside a flex-1 wrapper */}
          <View style={{ flex: 1 }}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingTop: 16,
                paddingBottom: 32, // replaces the spacer view
              }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export default function Form3Step({
  value,
  setField,
}: {
  value: OldPhoneFormData;
  setField: (k: keyof OldPhoneFormData, v: any) => void;
}) {
  const [subData, setSubData] = useState<SubData>(() => normalizeIn(value.cashifyForm3 as SubData));

  useEffect(() => {
    setField('cashifyForm3', subData);
  }, [subData, setField]);

  const defects = {
    screenCracked: !isNoneGroup('screenCracked', subData),
    linesSpots: !isNoneGroup('linesSpots', subData),
    scratchesDents: !isNoneGroup('scratchesDents', subData),
    panelMissing: !isNoneGroup('panelMissing', subData),
  };

  const [modalVisible, setModalVisible] = useState(false);
  const [currentDefect, setCurrentDefect] = useState<GroupKey>('screenCracked');

  const chipsFor = (k: GroupKey) =>
    k === 'screenCracked'
      ? subData.screenCracked.option !== 'none'
        ? [subData.screenCracked.option]
        : []
      : k === 'linesSpots'
      ? [subData.linesSpots.deadPixels, subData.linesSpots.lines, subData.linesSpots.discoloration].filter(
          x => x && x !== 'none',
        )
      : k === 'scratchesDents'
      ? [subData.scratchesDents.scratches, subData.scratchesDents.dents].filter(x => x && x !== 'none')
      : [subData.panelMissing.panelCondition, subData.panelMissing.bentScreen].filter(
          x => x && !(x === 'intact' || x === 'none'),
        );

  const openGroup = (k: GroupKey) => {
    setCurrentDefect(k);
    setModalVisible(true);
  };

  const toggle = (k: GroupKey) => {
    if (defects[k]) {
      setSubData(sd => {
        const nn = { ...sd };
        if (k === 'screenCracked') nn.screenCracked = { option: 'none' };
        if (k === 'linesSpots') nn.linesSpots = { deadPixels: 'none', lines: 'none', discoloration: 'none' };
        if (k === 'scratchesDents') nn.scratchesDents = { scratches: 'none', dents: 'none' };
        if (k === 'panelMissing') nn.panelMissing = { panelCondition: 'intact', bentScreen: 'none' };
        return nn;
      });
    } else {
      openGroup(k);
    }
  };

  const choose = (group: GroupKey, field: string, val: string) =>
    setSubData(prev => ({ ...prev, [group]: { ...(prev as any)[group], [field]: val } }));

  const hasScreen = subData.screenCracked.option !== 'none';
  const hasLines = !isNoneGroup('linesSpots', subData);
  const hasScratch = !isNoneGroup('scratchesDents', subData);
  const hasPanel = !isNoneGroup('panelMissing', subData);

  const progress = useMemo(() => {
    const n = [hasScreen, hasLines, hasScratch, hasPanel].filter(Boolean).length;
    return { n, pct: (n / 4) * 100 };
  }, [hasScreen, hasLines, hasScratch, hasPanel]);

  const modalTitle =
    currentDefect === 'screenCracked'
      ? 'Screen damage'
      : currentDefect === 'linesSpots'
      ? 'Display anomalies'
      : currentDefect === 'scratchesDents'
      ? 'Body condition'
      : 'Panel / Frame';

  const shouldCloseAfterSelect = (group: GroupKey, field: string, val: string) => {
    if (group === 'screenCracked') return val !== 'none';
    return false;
  };

  const handleSelect = (group: GroupKey, field: string, val: string, defaultSentinel: string) => {
    choose(group, field, val);
    if (shouldCloseAfterSelect(group, field, val) && val !== defaultSentinel) {
      setModalVisible(true);
    }
  };

  return (
    <>
      <Card className="mx-3 mb-6 rounded-2xl">
        <Text className="text-[18px] font-bold text-gray-900 dark:text-gray-100 mb-1 px-4 pt-4">Device Condition</Text>
        <Text className="text-[13px] text-gray-600 dark:text-gray-400 mb-4 px-4">Mark issues and add details.</Text>

        <View className="mb-4 px-4">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[13px] font-medium text-gray-800 dark:text-gray-200">Progress</Text>
            <Text className="text-[13px] text-gray-600 dark:text-gray-400">{progress.n}/4</Text>
          </View>
          <View className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
            <View className="h-2 bg-green-600" style={{ width: `${progress.pct}%` }} />
          </View>
        </View>

        {/* 2x2 Grid for ToggleRow */}
        <View className="px-4 pb-4 flex-row flex-wrap justify-between">
          <View className="w-[48%] mb-3">
            <ToggleRow
              title="Screen issues"
              subtitle="Cracks, chips, scratches"
              value={defects.screenCracked}
              onToggle={() => toggle('screenCracked')}
              chips={chipsFor('screenCracked')}
              image={TOGGLE_ROW_IMAGES.screenIssues}
            />
          </View>
          <View className="w-[48%] mb-3">
            <ToggleRow
              title="Display Issues"
              subtitle="Dead pixels, lines, discoloration"
              value={defects.linesSpots}
              onToggle={() => toggle('linesSpots')}
              chips={chipsFor('linesSpots')}
              image={TOGGLE_ROW_IMAGES.displayAnomalies}
            />
          </View>
          <View className="w-[48%] mb-3">
            <ToggleRow
              title="Body damage"
              subtitle="Scratches or dents on Phone/Body"
              value={defects.scratchesDents}
              onToggle={() => toggle('scratchesDents')}
              chips={chipsFor('scratchesDents')}
              image={TOGGLE_ROW_IMAGES.bodyDamage}
            />
          </View>
          <View className="w-[48%] mb-3">
            <ToggleRow
              title="Panel / frame"
              subtitle="Back/side panel or bends"
              value={defects.panelMissing}
              onToggle={() => toggle('panelMissing')}
              chips={chipsFor('panelMissing')}
              image={TOGGLE_ROW_IMAGES.panelDamage}
            />
          </View>
        </View>
      </Card>

      <CustomModal visible={modalVisible} onClose={() => setModalVisible(false)} title={modalTitle}>
        {currentDefect === 'screenCracked' && (
          <SectionLite title="Screen condition" subtitle="Choose the best match">
            <View className="flex-row justify-between flex-wrap">
              {SCREEN_CRACKED_OPTIONS.map(opt => (
                <OptionTileLite
                  key={opt.key}
                  label={opt.label}
                  image={opt.image}
                  severity={opt.severity}
                  selected={subData.screenCracked.option === opt.key}
                  onPress={() => handleSelect('screenCracked', 'option', opt.key, 'none')}
                />
              ))}
            </View>
          </SectionLite>
        )}

        {currentDefect === 'linesSpots' && (
          <>
            <SectionLite title="Dead pixels">
              <View className="flex-row justify-between flex-wrap">
                {DEAD_PIXELS_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.linesSpots.deadPixels === opt.key}
                    onPress={() => handleSelect('linesSpots', 'deadPixels', opt.key, 'none')}
                  />
                ))}
              </View>
            </SectionLite>

            <SectionLite title="Lines">
              <View className="flex-row justify-between flex-wrap">
                {LINES_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.linesSpots.lines === opt.key}
                    onPress={() => handleSelect('linesSpots', 'lines', opt.key, 'none')}
                  />
                ))}
              </View>
            </SectionLite>

            <SectionLite title="Discoloration">
              <View className="flex-row justify-between flex-wrap">
                {DISCOLORATION_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.linesSpots.discoloration === opt.key}
                    onPress={() => handleSelect('linesSpots', 'discoloration', opt.key, 'none')}
                  />
                ))}
              </View>
            </SectionLite>
          </>
        )}

        {currentDefect === 'scratchesDents' && (
          <>
            <SectionLite title="Scratches">
              <View className="flex-row justify-between flex-wrap">
                {BODY_SCRATCH_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.scratchesDents.scratches === opt.key}
                    onPress={() => handleSelect('scratchesDents', 'scratches', opt.key, 'none')}
                  />
                ))}
              </View>
            </SectionLite>

            <SectionLite title="Dents">
              <View className="flex-row justify-between flex-wrap">
                {BODY_DENT_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.scratchesDents.dents === opt.key}
                    onPress={() => handleSelect('scratchesDents', 'dents', opt.key, 'none')}
                  />
                ))}
              </View>
            </SectionLite>
          </>
        )}

        {currentDefect === 'panelMissing' && (
          <>
            <SectionLite title="Panel condition">
              <View className="flex-row justify-between flex-wrap">
                {PANEL_CONDITION_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.panelMissing.panelCondition === opt.key}
                    onPress={() => handleSelect('panelMissing', 'panelCondition', opt.key, 'intact')}
                  />
                ))}
              </View>
            </SectionLite>

            <SectionLite title="Frame/bend">
              <View className="flex-row justify-between flex-wrap">
                {BENT_SCREEN_OPTIONS.map(opt => (
                  <OptionTileLite
                    key={opt.key}
                    label={opt.label}
                    image={opt.image}
                    severity={opt.severity}
                    selected={subData.panelMissing.bentScreen === opt.key}
                    onPress={() => handleSelect('panelMissing', 'bentScreen', opt.key, 'none')}
                  />
                ))}
              </View>
            </SectionLite>
          </>
        )}
      </CustomModal>
    </>
  );
}
