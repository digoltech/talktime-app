import { useRef, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from 'react-native';

import { set } from '@/lib/storage';

interface OnboardingScreenProps {
  onCompleted?: () => void;
}

const slides = [
  {
    description: 'Track phone inventory, monitor sales progress, and keep daily operations organized in one place.',
    emoji: '📱',
    title: 'Welcome to Talktime',
  },
  {
    description: 'Manage staff, follow store performance, and handle quick actions faster from a single workflow.',
    emoji: '⚡',
    title: 'Built for Teams',
  },
];

export default function OnboardingScreenComponent({ onCompleted }: OnboardingScreenProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { width } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const width = event.nativeEvent.layoutMeasurement.width;
    const offsetX = event.nativeEvent.contentOffset.x;
    const page = Math.round(offsetX / width);
    setCurrentIndex(page);
  };

  const finishOnboarding = async () => {
    await set('onboarding_completed', 'true');
    onCompleted?.();
  };

  const handlePrimaryAction = async () => {
    if (currentIndex < slides.length - 1) {
      scrollRef.current?.scrollTo({ animated: true, x: (currentIndex + 1) * (width - 48) });
      setCurrentIndex(prev => prev + 1);
      return;
    }

    await finishOnboarding();
  };

  return (
    <LinearGradient colors={isDark ? ['#12002B', '#2D0A4F'] : ['#F7F2FF', '#ECE2FF']} style={{ flex: 1 }}>
      <SafeAreaView className="flex-1">
        <View className="flex-1 px-6 py-6">
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleScrollEnd}
          >
            {slides.map(slide => (
              <View key={slide.title} style={{ width: width - 48 }}>
                <View className="flex-1 rounded-3xl bg-white/90 dark:bg-white/10 p-6 border border-white/40 dark:border-white/15 justify-center">
                  <Text className="text-6xl text-center mb-5">{slide.emoji}</Text>
                  <Text className="text-3xl font-bold text-gray-900 dark:text-white text-center">{slide.title}</Text>
                  <Text className="text-base text-gray-600 dark:text-gray-200 text-center mt-4 leading-6">
                    {slide.description}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View className="mt-6 mb-3 flex-row justify-center items-center gap-2">
            {slides.map((slide, index) => (
              <View
                key={slide.title}
                className={
                  index === currentIndex
                    ? 'h-2.5 w-7 rounded-full bg-violet-600'
                    : 'h-2.5 w-2.5 rounded-full bg-violet-300 dark:bg-violet-700'
                }
              />
            ))}
          </View>

          <TouchableOpacity
            onPress={handlePrimaryAction}
            className="bg-violet-700 dark:bg-violet-500 rounded-2xl py-4 px-6 active:opacity-85"
          >
            <Text className="text-white text-center text-lg font-semibold">
              {currentIndex < slides.length - 1 ? 'Next' : 'Continue'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={finishOnboarding} className="py-3 px-6 mt-2 active:opacity-80">
            <Text className="text-center text-sm font-medium text-violet-700 dark:text-violet-200">Skip</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
