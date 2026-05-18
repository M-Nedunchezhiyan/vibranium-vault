import Svg, {
  Defs,
  RadialGradient,
  LinearGradient,
  Stop,
  ClipPath,
  Rect,
  Ellipse,
  Circle,
  Path,
  Line,
  Filter,
  FeGaussianBlur,
  FeMerge,
  FeMergeNode,
  G,
} from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useEffect } from 'react';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface VibraniumLogoProps {
  size?: number;
  /** Show the outer pulsing glow ring — good for splash/onboarding */
  animated?: boolean;
}

export function VibraniumLogo({ size = 120, animated = false }: VibraniumLogoProps) {
  const vb = 1024;
  const scale = size / vb;

  // Animated outer ring opacity
  const ringOpacity = useSharedValue(0.25);

  useEffect(() => {
    if (animated) {
      ringOpacity.value = withRepeat(
        withSequence(
          withTiming(0.7, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.15, { duration: 1400, easing: Easing.inOut(Easing.sin) })
        ),
        -1
      );
    }
  }, [animated]);

  const animatedRingProps = useAnimatedProps(() => ({
    opacity: ringOpacity.value,
  }));

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`}>
      <Defs>
        {/* Background */}
        <RadialGradient id="vv_bg" cx="50%" cy="42%" r="58%">
          <Stop offset="0%" stopColor="#1C0A38" />
          <Stop offset="60%" stopColor="#0A0514" />
          <Stop offset="100%" stopColor="#05020D" />
        </RadialGradient>

        {/* Central glow */}
        <RadialGradient id="vv_glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#7C3AED" stopOpacity="0.55" />
          <Stop offset="55%" stopColor="#4C1D95" stopOpacity="0.2" />
          <Stop offset="100%" stopColor="#05020D" stopOpacity="0" />
        </RadialGradient>

        {/* Diamond border */}
        <LinearGradient id="vv_diamond" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#E2E8F0" />
          <Stop offset="35%"  stopColor="#C084FC" />
          <Stop offset="65%"  stopColor="#7C3AED" />
          <Stop offset="100%" stopColor="#F59E0B" />
        </LinearGradient>

        {/* Claw */}
        <LinearGradient id="vv_claw" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#DDD6FE" />
          <Stop offset="30%"  stopColor="#C084FC" />
          <Stop offset="70%"  stopColor="#7C3AED" />
          <Stop offset="100%" stopColor="#4C1D95" />
        </LinearGradient>

        {/* Gold */}
        <LinearGradient id="vv_gold" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#FCD34D" />
          <Stop offset="100%" stopColor="#D97706" />
        </LinearGradient>

        {/* Silver ring */}
        <LinearGradient id="vv_silver" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#CBD5E1" stopOpacity="0.6" />
          <Stop offset="50%"  stopColor="#A855F7" stopOpacity="0.4" />
          <Stop offset="100%" stopColor="#64748B" stopOpacity="0.3" />
        </LinearGradient>

        {/* Clip */}
        <ClipPath id="vv_clip">
          <Rect width="1024" height="1024" rx="224" />
        </ClipPath>
      </Defs>

      <G clipPath="url(#vv_clip)">
        {/* Background */}
        <Rect width="1024" height="1024" fill="url(#vv_bg)" />

        {/* Ambient glow */}
        <Ellipse cx="512" cy="480" rx="420" ry="390" fill="url(#vv_glow)" />

        {/* Outer rings */}
        <Circle cx="512" cy="512" r="456" stroke="url(#vv_silver)" strokeWidth="1.5" fill="none" />

        {/* Animated ring (visible if animated=true, otherwise static) */}
        {animated ? (
          <AnimatedCircle
            cx="512"
            cy="512"
            r="440"
            stroke="#A855F7"
            strokeWidth="1.2"
            fill="none"
            animatedProps={animatedRingProps}
          />
        ) : (
          <Circle cx="512" cy="512" r="440" stroke="#A855F7" strokeWidth="1.2" fill="none" opacity={0.25} />
        )}

        {/* Main diamond */}
        <Path
          d="M512 118 L902 512 L512 906 L122 512 Z"
          fill="#0B0620"
          stroke="url(#vv_diamond)"
          strokeWidth="3.5"
        />

        {/* Inner diamond rings */}
        <Path
          d="M512 220 L806 512 L512 804 L218 512 Z"
          fill="none"
          stroke="#A855F7"
          strokeWidth="1.2"
          opacity={0.5}
        />
        <Path
          d="M512 310 L718 512 L512 714 L306 512 Z"
          fill="none"
          stroke="#7C3AED"
          strokeWidth="0.8"
          opacity={0.35}
        />

        {/* Energy orb */}
        <Circle cx="512" cy="512" r="172" fill="#0D0520" stroke="#6D28D9" strokeWidth="1.5" opacity={0.9} />

        {/* ── THREE CLAW MARKS ── */}
        {/* Left claw */}
        <Path
          d="M432 298 C422 360 414 440 418 520 C421 590 428 650 442 726 C444 736 446 740 448 740 C452 740 454 736 454 726 C444 654 440 592 438 522 C436 442 444 362 456 298 Z"
          fill="url(#vv_claw)"
        />

        {/* Center claw (dominant) */}
        <Path
          d="M500 278 C496 355 494 440 496 524 C498 598 504 658 514 730 C515 742 517 746 520 746 C523 746 525 742 526 730 C534 660 540 598 540 524 C540 440 538 355 532 278 Z"
          fill="url(#vv_claw)"
        />

        {/* Right claw */}
        <Path
          d="M568 298 C580 362 588 442 586 522 C584 592 580 654 570 726 C570 736 572 740 576 740 C578 740 580 736 582 726 C596 650 603 590 606 520 C610 440 602 360 592 298 Z"
          fill="url(#vv_claw)"
        />

        {/* ── GOLD CROWN APEX ── */}
        <Path d="M512 118 L528 164 L512 150 L496 164 Z" fill="url(#vv_gold)" />
        <Circle cx="512" cy="120" r="10" fill="url(#vv_gold)" />

        {/* Silver vertex pips */}
        <Circle cx="900" cy="512" r="6" fill="#CBD5E1" opacity={0.5} />
        <Circle cx="512" cy="904" r="6" fill="#CBD5E1" opacity={0.5} />
        <Circle cx="124" cy="512" r="6" fill="#CBD5E1" opacity={0.5} />

        {/* Wakandan edge notches */}
        <Path d="M707 315 L720 302 L720 330 Z" fill="#A855F7" opacity={0.45} />
        <Path d="M707 709 L720 695 L720 722 Z" fill="#A855F7" opacity={0.45} />
        <Path d="M317 709 L304 695 L304 722 Z" fill="#A855F7" opacity={0.45} />
        <Path d="M317 315 L304 302 L304 330 Z" fill="#A855F7" opacity={0.45} />

        {/* Gold apex line */}
        <Line x1="512" y1="118" x2="512" y2="175" stroke="#F59E0B" strokeWidth="2" opacity={0.5} />
      </G>
    </Svg>
  );
}
