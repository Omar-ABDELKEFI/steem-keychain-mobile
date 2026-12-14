/**
 * ScreenToggle Component
 *
 * A tabbed navigation component that displays different content
 * based on selected menu item. Used for Explore/Recent/Favorites in browser.
 */

import React, {useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, StyleProp, ViewStyle} from 'react-native';
import {useSharedValue, withTiming, Easing} from 'react-native-reanimated';
import {useTheme} from '@/shared/context/theme.context';

interface Props {
  /** Array of React components to render for each tab */
  components: React.ReactNode[];
  /** Array of menu labels */
  menu: string[];
  /** Optional style for the toggle header */
  style?: StyleProp<ViewStyle>;
  /** Optional style for the content area */
  contentStyle?: StyleProp<ViewStyle>;
  /** Initial active index */
  initialIndex?: number;
  /** Callback when tab changes */
  onIndexChanged?: (index: number) => void;
}

const ScreenToggle: React.FC<Props> = ({
  components,
  menu,
  style,
  contentStyle,
  initialIndex = 0,
  onIndexChanged,
}) => {
  const {theme} = useTheme();
  const [activeIndex, setActiveIndex] = useState<number>(initialIndex);
  const animatedIndex = useSharedValue(initialIndex);

  const handleTabPress = (index: number) => {
    setActiveIndex(index);
    animatedIndex.value = withTiming(index, {
      duration: 200,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
    onIndexChanged?.(index);
  };

  const tabWidth = 100 / menu.length;

  return (
    <View style={styles.wrapper}>
      {/* Tab Header */}
      <View style={[styles.header, {backgroundColor: theme.surface}, style]}>
        {menu.map((label, index) => {
          const isActive = index === activeIndex;
          return (
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              key={label}
              activeOpacity={0.7}
              onPress={() => {
                handleTabPress(index);
              }}
              style={[
                styles.tab,
                {width: `${String(tabWidth)}%` as unknown as import('react-native').DimensionValue},
                isActive && [styles.activeTab, {backgroundColor: theme.primary}],
              ]}>
              <Text
                style={[
                  styles.tabText,
                  {color: isActive ? '#FFFFFF' : theme.textSecondary},
                  isActive && styles.activeTabText,
                ]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content Area */}
      <View style={[styles.content, contentStyle]}>{Reflect.get(components, activeIndex)}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontFamily: 'Inter-Medium',
    fontSize: 13,
  },
  activeTabText: {
    fontFamily: 'Inter-SemiBold',
  },
  content: {
    flex: 1,
    marginTop: 8,
  },
});

export default ScreenToggle;
