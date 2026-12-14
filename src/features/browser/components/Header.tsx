/**
 * Steem Keychain Mobile - Browser Header
 *
 * Browser header with URL bar and navigation controls.
 * Features:
 * - Safe area handling for iPhone notch
 * - Back/Forward navigation
 * - Favorite toggle
 * - Home button
 * - Tab management
 */

import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useNavigation} from '@react-navigation/native';
import {useTheme} from '@/shared/context/theme.context';

interface Props {
  url: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: () => void;
  onShowTabs: () => void;
  onShowUrlModal: () => void;
  onGoHome: () => void;
  tabCount: number;
  isLoading?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  isHomePage?: boolean;
}

const Header: React.FC<Props> = ({
  url,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  onReload,
  onShowTabs,
  onShowUrlModal,
  onGoHome,
  tabCount,
  isLoading,
  isFavorite,
  onToggleFavorite,
  isHomePage,
}) => {
  const {theme} = useTheme();
  const navigation = useNavigation();

  const getDisplayUrl = (): string => {
    if (!url || isHomePage) {
      return 'Search or enter URL';
    }
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return url;
    }
  };

  const handleCloseBrowser = () => {
    navigation.goBack();
  };

  return (
    <View style={[styles.container, {backgroundColor: theme.surface}]}>
      {/* Close Browser Button */}
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.navButton}
        onPress={handleCloseBrowser}
        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
        <Ionicons name="close" size={22} color={theme.text} />
      </TouchableOpacity>

      {/* Back Button */}
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.navButton}
        onPress={onGoBack}
        disabled={!canGoBack}
        accessibilityLabel="Go back"
        hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
        <Ionicons
          name="chevron-back"
          size={22}
          color={canGoBack ? theme.text : theme.textTertiary}
        />
      </TouchableOpacity>

      {/* Forward Button */}
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.navButton}
        onPress={onGoForward}
        disabled={!canGoForward}
        accessibilityLabel="Go forward"
        hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
        <Ionicons
          name="chevron-forward"
          size={22}
          color={canGoForward ? theme.text : theme.textTertiary}
        />
      </TouchableOpacity>

      {/* URL Bar - Opens Modal on Press */}
      <TouchableOpacity
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityRole="button"
        style={[styles.urlBar, {backgroundColor: theme.background, borderColor: theme.border}]}
        onPress={onShowUrlModal}
        activeOpacity={0.7}>
        {isLoading ? (
          <Ionicons name="hourglass-outline" size={15} color={theme.textSecondary} />
        ) : isHomePage ? (
          <Ionicons name="search-outline" size={15} color={theme.textSecondary} />
        ) : url.startsWith('https://') ? (
          <Ionicons name="lock-closed-outline" size={15} color={theme.primary} />
        ) : url.startsWith('http://') ? (
          <Ionicons name="lock-open-outline" size={15} color="#F59E0B" />
        ) : (
          <Ionicons name="globe-outline" size={15} color={theme.textSecondary} />
        )}
        <Text
          style={[styles.urlText, {color: isHomePage ? theme.textTertiary : theme.text}]}
          numberOfLines={1}>
          {getDisplayUrl()}
        </Text>
      </TouchableOpacity>

      {/* Home Button - Only show when not on home page */}
      {!isHomePage && (
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.navButton}
          onPress={onGoHome}
          hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
          <Ionicons name="home-outline" size={20} color={theme.text} />
        </TouchableOpacity>
      )}

      {/* Favorite Button - Only show when not on home page */}
      {!isHomePage && onToggleFavorite && (
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.navButton}
          onPress={onToggleFavorite}
          hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={20}
            color={isFavorite ? theme.primary : theme.text}
          />
        </TouchableOpacity>
      )}

      {/* Reload Button - Only show when not on home page */}
      {!isHomePage && (
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.navButton}
          onPress={onReload}
          hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}>
          <Ionicons name={isLoading ? 'close' : 'reload'} size={18} color={theme.text} />
        </TouchableOpacity>
      )}

      {/* Tabs Button */}
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.tabsButton}
        onPress={onShowTabs}
        hitSlop={{top: 8, bottom: 8, left: 4, right: 8}}>
        <View style={[styles.tabsIcon, {borderColor: theme.text}]}>
          <Text style={[styles.tabsCount, {color: theme.text}]}>
            {tabCount > 99 ? '99' : tabCount || 0}
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 2,
  },
  navButton: {
    padding: 6,
    borderRadius: 8,
  },
  urlBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 6,
    borderWidth: 1,
  },
  urlText: {
    flex: 1,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  tabsButton: {
    padding: 6,
    borderRadius: 8,
  },
  tabsIcon: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsCount: {
    fontFamily: 'Inter-Bold',
    fontSize: 10,
  },
});

export default Header;
