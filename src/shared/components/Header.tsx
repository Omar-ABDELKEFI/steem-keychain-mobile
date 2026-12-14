/**
 * Header Component
 *
 * Reusable screen header matching the SettingsScreen style.
 * Features:
 * - "Back" text + chevron-back icon (primary color)
 * - Centered title (fontSize 18, fontWeight 600)
 * - flex:1 / flex:2 / flex:1 layout for back / title / right
 * - Optional right-side content (ReactNode or action icons)
 * - Safe area handling (paddingTop from useSafeAreaInsets)
 * - Transparent mode for overlay headers (e.g., ScanQR camera)
 * - Custom back label text
 * - Border bottom with theme.border
 */

import React, {ReactNode} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ViewStyle, StatusBar} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';

interface HeaderProps {
  /** Header title text */
  title?: string;

  /** Show back button (default: true) */
  showBack?: boolean;

  /** Custom back handler (overrides navigation.goBack) */
  onBack?: () => void;

  /** Custom label for back button (default: "Back") */
  backLabel?: string;

  /** Custom right-side content (takes priority over rightIcon) */
  rightContent?: ReactNode;

  /** Simple right-side icon button */
  rightIcon?: keyof typeof Ionicons.glyphMap;

  /** Handler for rightIcon press */
  onRightPress?: () => void;

  /** Transparent background (for overlay headers like camera screens) */
  transparent?: boolean;

  /** Custom text/icon color override (useful for transparent mode) */
  tintColor?: string;

  /** Whether to include safe area top padding (default: true) */
  includeSafeArea?: boolean;

  /** Hide bottom border */
  noBorder?: boolean;

  /** Custom container style */
  style?: ViewStyle;
}

const Header: React.FC<HeaderProps> = ({
  title,
  showBack = true,
  onBack,
  backLabel = 'Back',
  rightContent,
  rightIcon,
  onRightPress,
  transparent = false,
  tintColor,
  includeSafeArea = true,
  noBorder = false,
  style,
}) => {
  const {theme} = useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      try {
        (navigation as unknown as {navigate: (route: string) => void}).navigate('Wallet');
      } catch {
        // Fallback no-op if outside MainStack
      }
    }
  };

  const canGoBack = showBack;

  // Resolve colors — tintColor overrides theme defaults
  const backColor = tintColor || theme.primary;
  const titleColor = tintColor || theme.text;
  const bgColor = transparent ? 'transparent' : theme.background;

  const containerStyles: ViewStyle[] = [
    styles.container,
    {
      backgroundColor: bgColor,
      paddingTop: includeSafeArea ? insets.top : 0,
      borderBottomWidth: noBorder || transparent ? 0 : 1,
      borderBottomColor: theme.border,
    },
    ...(style ? [style] : []),
  ];

  return (
    <View style={containerStyles}>
      {/* Only manage StatusBar when Header owns the safe area.
          When includeSafeArea=false, a parent (e.g. KeyboardAwareScreen) handles it. */}
      {includeSafeArea && (
        <StatusBar
          barStyle={theme.statusBar}
          backgroundColor={transparent ? 'transparent' : bgColor}
          translucent={true}
        />
      )}

      <View style={styles.row}>
        {/* Left — Back button */}
        <View style={styles.left}>
          {canGoBack && (
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityLabel="Go back"
              accessibilityRole="button">
              <Ionicons name="chevron-back" size={24} color={backColor} />
              <Text style={[styles.backText, {color: backColor}]}>{backLabel}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Center — Title */}
        <View style={styles.center}>
          {title ? (
            <Text style={[styles.title, {color: titleColor}]} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
        </View>

        {/* Right — Custom content or icon */}
        <View style={styles.right}>
          {rightContent ? (
            rightContent
          ) : rightIcon && onRightPress ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onRightPress}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              style={styles.rightIconButton}>
              <Ionicons name={rightIcon} size={22} color={tintColor || theme.primary} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  left: {
    flex: 1,
    alignItems: 'flex-start',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backText: {
    fontSize: 17,
  },
  center: {
    flex: 2,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  right: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rightIconButton: {
    padding: 4,
  },
});

export default React.memo(Header);
