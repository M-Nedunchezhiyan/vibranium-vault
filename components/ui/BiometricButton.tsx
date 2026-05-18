import { useEffect } from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import { VIBRANIUM } from '@/constants/theme';

export type BiometricStatus = 'idle' | 'scanning' | 'success' | 'error';

interface BiometricButtonProps {
  onPress: () => void;
  label?: string;
  disabled?: boolean;
  status?: BiometricStatus;
}

const STATUS_COLORS: Record<BiometricStatus, string> = {
  idle: VIBRANIUM.glow,
  scanning: VIBRANIUM.glowBright,
  success: VIBRANIUM.gold,
  error: VIBRANIUM.error,
};

const RING_SIZE = 80;

export function BiometricButton({
  onPress,
  label = 'Touch to unlock',
  disabled = false,
  status = 'idle',
}: BiometricButtonProps) {
  const color = STATUS_COLORS[status];

  // Three pulse rings emanating outward
  const ring1 = useSharedValue(1);
  const ring1Opacity = useSharedValue(0.5);
  const ring2 = useSharedValue(1);
  const ring2Opacity = useSharedValue(0.35);
  const ring3 = useSharedValue(1);
  const ring3Opacity = useSharedValue(0.2);

  // Icon scale bounce
  const iconScale = useSharedValue(1);
  // Glow behind icon
  const glowOpacity = useSharedValue(0.3);

  useEffect(() => {
    if (status === 'scanning') {
      const dur = 900;
      const ease = Easing.out(Easing.sin);

      ring1.value = withRepeat(
        withSequence(withTiming(1.7, { duration: dur, easing: ease }), withTiming(1, { duration: 0 })),
        -1
      );
      ring1Opacity.value = withRepeat(
        withSequence(withTiming(0, { duration: dur }), withTiming(0.5, { duration: 0 })),
        -1
      );

      ring2.value = withDelay(
        280,
        withRepeat(
          withSequence(withTiming(2.1, { duration: dur, easing: ease }), withTiming(1, { duration: 0 })),
          -1
        )
      );
      ring2Opacity.value = withDelay(
        280,
        withRepeat(
          withSequence(withTiming(0, { duration: dur }), withTiming(0.35, { duration: 0 })),
          -1
        )
      );

      ring3.value = withDelay(
        560,
        withRepeat(
          withSequence(withTiming(2.5, { duration: dur, easing: ease }), withTiming(1, { duration: 0 })),
          -1
        )
      );
      ring3Opacity.value = withDelay(
        560,
        withRepeat(
          withSequence(withTiming(0, { duration: dur }), withTiming(0.2, { duration: 0 })),
          -1
        )
      );

      iconScale.value = withRepeat(
        withSequence(withTiming(1.12, { duration: 450 }), withTiming(1, { duration: 450 })),
        -1
      );

      glowOpacity.value = withRepeat(
        withSequence(withTiming(0.7, { duration: 700 }), withTiming(0.3, { duration: 700 })),
        -1
      );
    } else if (status === 'success') {
      cancelAnimation(ring1);
      cancelAnimation(ring2);
      cancelAnimation(ring3);
      cancelAnimation(iconScale);
      cancelAnimation(glowOpacity);

      iconScale.value = withSequence(
        withTiming(1.3, { duration: 180 }),
        withTiming(0.95, { duration: 100 }),
        withTiming(1.1, { duration: 120 })
      );
      glowOpacity.value = withTiming(0.8, { duration: 300 });

      // Single celebratory ring burst
      ring1.value = withTiming(2.5, { duration: 600, easing: Easing.out(Easing.quad) });
      ring1Opacity.value = withTiming(0, { duration: 600 });
    } else if (status === 'error') {
      cancelAnimation(ring1);
      cancelAnimation(ring2);
      cancelAnimation(ring3);
      cancelAnimation(iconScale);
      cancelAnimation(glowOpacity);

      // Shake effect
      iconScale.value = withSequence(
        withTiming(0.9, { duration: 60 }),
        withTiming(1.1, { duration: 60 }),
        withTiming(0.9, { duration: 60 }),
        withTiming(1.1, { duration: 60 }),
        withTiming(1, { duration: 60 })
      );
      glowOpacity.value = withTiming(0.2, { duration: 300 });
    } else {
      // Idle — gentle breathe
      cancelAnimation(ring1);
      cancelAnimation(ring2);
      cancelAnimation(ring3);
      cancelAnimation(glowOpacity);

      ring1.value = withTiming(1, { duration: 300 });
      ring2.value = withTiming(1, { duration: 300 });
      ring3.value = withTiming(1, { duration: 300 });
      ring1Opacity.value = withTiming(0.5, { duration: 300 });
      ring2Opacity.value = withTiming(0.35, { duration: 300 });
      ring3Opacity.value = withTiming(0.2, { duration: 300 });

      iconScale.value = withRepeat(
        withSequence(withTiming(1.04, { duration: 1400 }), withTiming(1, { duration: 1400 })),
        -1
      );
      glowOpacity.value = withRepeat(
        withSequence(withTiming(0.5, { duration: 1400 }), withTiming(0.2, { duration: 1400 })),
        -1
      );
    }
  }, [status]);

  const ring1Style = useAnimatedStyle(() => ({
    transform: [{ scale: ring1.value }],
    opacity: ring1Opacity.value,
  }));
  const ring2Style = useAnimatedStyle(() => ({
    transform: [{ scale: ring2.value }],
    opacity: ring2Opacity.value,
  }));
  const ring3Style = useAnimatedStyle(() => ({
    transform: [{ scale: ring3.value }],
    opacity: ring3Opacity.value,
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.75}
      style={styles.touchable}
    >
      <View style={styles.ringWrapper}>
        {/* Outermost ring */}
        <Animated.View
          style={[styles.ring, { width: RING_SIZE, height: RING_SIZE, borderRadius: RING_SIZE / 2, borderColor: color }, ring3Style]}
        />
        {/* Middle ring */}
        <Animated.View
          style={[styles.ring, { width: RING_SIZE, height: RING_SIZE, borderRadius: RING_SIZE / 2, borderColor: color }, ring2Style]}
        />
        {/* Inner ring */}
        <Animated.View
          style={[styles.ring, { width: RING_SIZE, height: RING_SIZE, borderRadius: RING_SIZE / 2, borderColor: color }, ring1Style]}
        />

        {/* Glow blob behind icon */}
        <Animated.View
          style={[
            styles.glow,
            { backgroundColor: color },
            glowStyle,
          ]}
        />

        {/* Fingerprint icon */}
        <Animated.View style={[styles.iconContainer, { borderColor: color }, iconStyle]}>
          <MaterialCommunityIcons
            name="fingerprint"
            size={44}
            color={color}
          />
        </Animated.View>
      </View>

      <Text style={[styles.label, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  touchable: {
    alignItems: 'center',
    gap: 16,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  glow: {
    position: 'absolute',
    width: RING_SIZE * 0.85,
    height: RING_SIZE * 0.85,
    borderRadius: (RING_SIZE * 0.85) / 2,
    // blur via shadow
    shadowColor: VIBRANIUM.glow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    width: RING_SIZE * 0.85,
    height: RING_SIZE * 0.85,
    borderRadius: (RING_SIZE * 0.85) / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10, 5, 20, 0.8)',
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
});
