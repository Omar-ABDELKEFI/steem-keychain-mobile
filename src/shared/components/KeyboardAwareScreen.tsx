/**
 * KeyboardAwareScreen Component
 *
 * A smart wrapper component that handles keyboard behavior automatically.
 * Uses react-native-keyboard-controller for smooth, reliable keyboard handling
 * on both iOS and Android.
 *
 * Features:
 * - Automatically scrolls to focused input
 * - Adjusts content when keyboard opens/closes
 * - Smooth 60fps animations with native driver
 * - Works consistently on both platforms
 * - Proper safe area handling
 * - No over-scrolling or under-scrolling issues
 *
 * ─── Enforced Design Rules (from mobile-ui-design-rules.md) ───
 *
 * 1. Keyboard NEVER covers inputs:
 *    - bottomOffset=50 ensures focused input sits ~50px above keyboard
 *    - extraKeyboardSpace >= 150 gives enough room to scroll below last input
 *
 * 2. Safe areas always respected:
 *    - includeTop/includeBottom default to true
 *    - Set includeTop=false when used with <Header includeSafeArea />
 *      to avoid double safe-area padding
 *
 * 3. Native-feel keyboard interaction:
 *    - keyboardDismissMode="interactive" (iOS swipe-to-dismiss)
 *    - KeyboardToolbar for iOS prev/next input navigation
 *    - Tap-to-dismiss via onScrollBeginDrag
 *
 * 4. StatusBar consistency:
 *    - Always renders StatusBar translucent={false}
 *    - Must match KeyboardProvider statusBarTranslucent={false} in SteemApp
 *
 * 5. Input height standard: 56px (enforced in each screen's styles)
 *    Touch target minimum: 44px (enforced in each screen's styles)
 *
 * IMPORTANT: KeyboardProvider in SteemApp.tsx MUST have
 * statusBarTranslucent={false} to match — otherwise Android keyboard
 * height calculation will be wrong and inputs will be covered.
 */

import React, {ReactNode} from 'react';
import {
  View,
  StyleSheet,
  ViewStyle,
  StatusBar,
  StatusBarStyle,
  Keyboard,
  Platform,
  RefreshControlProps,
} from 'react-native';
import {KeyboardAwareScrollView, KeyboardToolbar} from 'react-native-keyboard-controller';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '@/shared/context/theme.context';

/**
 * Design-rule constants (from mobile-ui-design-rules.md)
 * Centralised here so every screen inherits correct keyboard behavior.
 */
const KEYBOARD_DEFAULTS = {
  /** Gap between keyboard top and focused input caret (px) */
  BOTTOM_OFFSET: 50,
  /** Extra scrollable space added below content when keyboard is open */
  EXTRA_KEYBOARD_SPACE: 150,
  /** Default extra scroll height passed by screens */
  EXTRA_SCROLL_HEIGHT: 120,
  /** Bottom padding when keyboard is closed (scrollContent) */
  RESTING_BOTTOM_PADDING: 50,
} as const;

interface KeyboardAwareScreenProps {
  children: ReactNode;
  /** Whether to wrap content in a ScrollView (default: true) */
  scrollable?: boolean;
  /** Additional padding at the bottom for better UX */
  bottomOffset?: number;
  /** Whether to dismiss keyboard on tap outside */
  dismissOnTap?: boolean;
  /** Custom background color */
  backgroundColor?: string;
  /** Status bar style override */
  statusBarStyle?: StatusBarStyle;
  /** Container style */
  style?: ViewStyle;
  /** Content container style (for ScrollView) */
  contentContainerStyle?: ViewStyle;
  /** Whether to include top safe area */
  includeTop?: boolean;
  /** Whether to include bottom safe area (when keyboard is hidden) */
  includeBottom?: boolean;
  /** Header component to render above scrollable content */
  header?: ReactNode;
  /** Footer component that stays at bottom (above keyboard) */
  footer?: ReactNode;
  /** Show keyboard toolbar with navigation (iOS style) */
  showKeyboardToolbar?: boolean;
  /** Extra scroll offset when focusing an input */
  extraScrollHeight?: number;
  /** Enable elastic bouncing on iOS */
  bounces?: boolean;
  /** RefreshControl component for pull-to-refresh */
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

const KeyboardAwareScreen: React.FC<KeyboardAwareScreenProps> = ({
  children,
  scrollable = true,
  bottomOffset = KEYBOARD_DEFAULTS.BOTTOM_OFFSET,
  dismissOnTap = true,
  backgroundColor,
  statusBarStyle,
  style,
  contentContainerStyle,
  includeTop = true,
  includeBottom = true,
  header,
  footer,
  showKeyboardToolbar = false,
  extraScrollHeight = KEYBOARD_DEFAULTS.EXTRA_SCROLL_HEIGHT,
  bounces = true,
  refreshControl,
}) => {
  const {theme, isDark} = useTheme();
  const insets = useSafeAreaInsets();

  const bgColor = backgroundColor || theme.background;
  const barStyle = statusBarStyle || (isDark ? 'light-content' : 'dark-content');

  const containerStyle: ViewStyle = {
    flex: 1,
    backgroundColor: bgColor,
    paddingTop: includeTop ? insets.top : 0,
  };

  // Footer needs enough height for button + padding + safe area
  const footerHeight = footer ? 80 + (includeBottom ? insets.bottom : 0) : 0;

  const effectiveBottomOffset = footer
    ? footerHeight
    : (bottomOffset ?? KEYBOARD_DEFAULTS.BOTTOM_OFFSET);

  // Scrollable content with keyboard awareness
  if (scrollable) {
    return (
      <View style={[containerStyle, style]}>
        <StatusBar barStyle={barStyle} backgroundColor={bgColor} translucent={false} />
        {header}
        <KeyboardAwareScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: footer
                ? footerHeight // Extra space for footer
                : includeBottom
                  ? insets.bottom + (bottomOffset ?? KEYBOARD_DEFAULTS.BOTTOM_OFFSET)
                  : (bottomOffset ?? KEYBOARD_DEFAULTS.BOTTOM_OFFSET),
            },
            contentContainerStyle,
          ]}
          bottomOffset={effectiveBottomOffset}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          extraKeyboardSpace={Math.max(
            extraScrollHeight ?? 0,
            KEYBOARD_DEFAULTS.EXTRA_KEYBOARD_SPACE,
          )}
          bounces={bounces}
          scrollEventThrottle={16}
          overScrollMode="always"
          alwaysBounceVertical={Platform.OS === 'ios'}
          keyboardDismissMode="interactive"
          onScrollBeginDrag={dismissOnTap ? Keyboard.dismiss : undefined}
          refreshControl={refreshControl}>
          {children}
        </KeyboardAwareScrollView>
        {footer && (
          <View
            style={[
              styles.footer,
              {
                paddingBottom: includeBottom ? insets.bottom + 8 : 8,
                backgroundColor: bgColor,
              },
            ]}>
            {footer}
          </View>
        )}
        {showKeyboardToolbar && Platform.OS === 'ios' && <KeyboardToolbar />}
      </View>
    );
  }

  // Non-scrollable content
  return (
    <View style={[containerStyle, style]}>
      <StatusBar barStyle={barStyle} backgroundColor={bgColor} translucent={false} />
      {header}
      <View style={[styles.contentContainer, contentContainerStyle]}>{children}</View>
      {footer && (
        <View style={[styles.footer, {paddingBottom: includeBottom ? insets.bottom : 0}]}>
          {footer}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
});

export default React.memo(KeyboardAwareScreen);
