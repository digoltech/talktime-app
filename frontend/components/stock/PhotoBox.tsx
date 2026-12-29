import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Animated, Easing, Image, Pressable, Text, View } from 'react-native';

import { soft } from '@/components/stock/kit';

const SIZE = 80;

/* Water slowly rising while the photo uploads */
function Water({ progress }: { progress: number }) {
  const [level] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { duration: 2600, easing: Easing.linear, toValue: 1, useNativeDriver: false }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  useEffect(() => {
    // progress is 0-100; keep a little water visible from the start
    Animated.timing(level, {
      duration: 900,
      easing: Easing.out(Easing.quad),
      toValue: Math.max(10, Math.min(progress, 100)),
      useNativeDriver: false,
    }).start();
  }, [level, progress]);

  const top = level.interpolate({ inputRange: [0, 100], outputRange: [SIZE, -10] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Animated.View style={{ left: -SIZE / 2, position: 'absolute', top }}>
      <Animated.View
        style={{
          backgroundColor: 'rgba(91, 75, 255, 0.45)',
          borderRadius: SIZE * 0.82,
          height: SIZE * 2,
          transform: [{ rotate }],
          width: SIZE * 2,
        }}
      />
    </Animated.View>
  );
}

type Props = { uri: string; uploading: boolean; progress: number | null; onPress: () => void };

export function PhotoBox({ onPress, progress, uploading, uri }: Props) {
  return (
    <Pressable
      accessibilityLabel="Phone photo"
      disabled={uploading}
      onPress={onPress}
      style={[soft, { height: SIZE, width: SIZE }]}
      className="mr-3.5 rounded-3xl overflow-hidden items-center justify-center bg-white dark:bg-gray-900"
    >
      {!!uri && !uploading && <Image source={{ uri }} resizeMode="cover" style={{ height: SIZE, width: SIZE }} />}
      {uploading && <Water progress={progress ?? 0} />}
      {(!uri || uploading) && (
        <View className="absolute items-center">
          <Feather name="camera" size={24} color={uploading ? '#FFFFFF' : '#8A869E'} />
          {!uploading && <Text className="mt-1 text-[11px] font-semibold text-[#6B6780]">Photo</Text>}
        </View>
      )}
    </Pressable>
  );
}
