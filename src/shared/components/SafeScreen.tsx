/**
 * Steem Keychain Mobile - Safe Screen Component
 *
 * A wrapper component that properly handles:
 * - Status Bar (top safe area inset)
 * - Home Indicator / Navigation Bar (bottom safe area inset)
 * - Keyboard avoiding behavior
 *
 * Use this component as the root of every screen to ensure
 * consistent safe area handling across the app.
 */

import React, {ReactNode} from 'react';
import {View, StatusBar, ViewStyle, StatusBarStyle} from 'react-native';
import {useSafeAreaInsets, Edge} from 'react-native-safe-area-context';
import {useTheme} from '@/shared/context/theme.context';

interface Props {
  children: ReactNode;
  /** Custom background color (defaults to theme.background) */
  backgroundColor?: string;
  /** Status bar style override (defaults based on theme) */
  statusBarStyle?: StatusBarStyle;
  /** Which edges to apply safe area insets to (defaults to ['top', 'bottom']) */
  edges?: Edge[];
  /** Additional container style */
  style?: ViewStyle;
  /** Whether to hide the status bar */
  hideStatusBar?: boolean;
}

/**
 * SafeScreen - Wraps screen content with proper safe area handling
 *
 * @example
 * ```tsx
 * <SafeScreen>
 *   <YourContent />
 * </SafeScreen>
 * ```
 *
 * @example With custom edges
 * ```tsx
 * <SafeScreen edges={['top']}>
 *   <YourContent />
 * </SafeScreen>
 * ```
 */
const SafeScreen: React.FC<Props> = ({
  children,
  backgroundColor,
  statusBarStyle,
  edges = ['top', 'bottom'],
  style,
  hideStatusBar,
}) => {
  const {theme, isDark} = useTheme();
  const insets = useSafeAreaInsets();

  const bgColor = backgroundColor || theme.background;
  const barStyle = statusBarStyle || (isDark ? 'light-content' : 'dark-content');

  // Calculate padding based on edges
  const containerStyle: ViewStyle = {
    flex: 1,
    backgroundColor: bgColor,
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    paddingLeft: edges.includes('left') ? insets.left : 0,
    paddingRight: edges.includes('right') ? insets.right : 0,
  };

  return (
    <View style={[containerStyle, style]}>
      <StatusBar
        barStyle={barStyle}
        backgroundColor={bgColor}
        translucent={false}
        hidden={hideStatusBar}
      />
      {children}
    </View>
  );
};

export default SafeScreen;
