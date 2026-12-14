/**
 * Skeleton Component
 *
 * Loading placeholder with shimmer animation.
 * Used while content is loading.
 */

import React, {useEffect} from 'react';
import {View, StyleSheet, ViewStyle, DimensionValue} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  interpolate,
  cancelAnimation,
} from 'react-native-reanimated';

import {useTheme} from '@/shared/context/theme.context';
import {BorderRadius} from '@/shared/styles/theme';

interface SkeletonProps {
  /**
   * Width (number or percentage string)
   */
  width?: DimensionValue;

  /**
   * Height
   */
  height?: number;

  /**
   * Border radius
   * @default 'sm'
   */
  radius?: 'none' | 'sm' | 'md' | 'lg' | 'full';

  /**
   * Circle shape (sets width = height and full radius)
   */
  circle?: boolean;

  /**
   * Custom style
   */
  style?: ViewStyle;
}

const Skeleton: React.FC<SkeletonProps> = ({width, height, radius, circle, style}) => {
  const {theme} = useTheme();
  const shimmer = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(withTiming(1, {duration: 1500, easing: Easing.linear}), -1, false);
    return () => {
      cancelAnimation(shimmer);
    };
  }, [shimmer]);

  const animatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(shimmer.value, [0, 0.5, 1], [0.3, 0.6, 0.3]);
    return {opacity};
  });

  // Get border radius
  const getBorderRadius = (): number => {
    if (circle) {
      return typeof height === 'number' ? height / 2 : 50;
    }
    switch (radius) {
      case 'none':
        return 0;
      case 'sm':
        return BorderRadius.sm;
      case 'md':
        return BorderRadius.md;
      case 'lg':
        return BorderRadius.lg;
      case 'full':
        return BorderRadius.full;
      default:
        return BorderRadius.sm;
    }
  };

  const dimensions = circle ? {width: height, height} : {width, height};

  return (
    <Animated.View
      style={[
        styles.container,
        {
          ...dimensions,
          borderRadius: getBorderRadius(),
          backgroundColor: theme.skeleton,
        },
        animatedStyle,
        style,
      ]}
    />
  );
};

// Preset skeleton layouts
export const SkeletonText: React.FC<{lines?: number; lastLineWidth?: DimensionValue}> = ({
  lines = 3,
  lastLineWidth,
}) => (
  <View style={styles.textContainer}>
    {Array.from({length: lines}, (_, i) => `skeleton-line-${String(i)}`).map((lineKey, index) => (
      <Skeleton
        key={lineKey}
        height={14}
        width={index === lines - 1 ? lastLineWidth : '100%'}
        style={index < lines - 1 ? styles.textLine : undefined}
      />
    ))}
  </View>
);

export const SkeletonAvatar: React.FC<{size?: number}> = ({size}) => (
  <Skeleton width={size} height={size} circle />
);

export const SkeletonCard: React.FC = () => {
  const {theme} = useTheme();

  return (
    <View style={[styles.card, {backgroundColor: theme.card}]}>
      <View style={styles.cardHeader}>
        <SkeletonAvatar size={48} />
        <View style={styles.cardHeaderText}>
          <Skeleton height={16} width="60%" />
          <Skeleton height={12} width="40%" style={{marginTop: 8}} />
        </View>
      </View>
      <SkeletonText lines={2} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  textContainer: {
    width: '100%',
  },
  textLine: {
    marginBottom: 8,
  },
  card: {
    padding: 16,
    borderRadius: BorderRadius.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  cardHeaderText: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
});

export default React.memo(Skeleton);
