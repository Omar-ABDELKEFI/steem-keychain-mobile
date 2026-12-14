import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNetwork} from '@/shared/context/NetworkContext';
import {useTheme} from '@/shared/context/theme.context';

export const OfflineBanner: React.FC = () => {
  const {isConnected, isInternetReachable} = useNetwork();
  const {theme} = useTheme();
  const insets = useSafeAreaInsets();

  // Treat either disconnected interface OR explicitly unreachable internet as offline
  const isOffline = !isConnected || isInternetReachable === false;
  if (!isOffline) {
    return null;
  }

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: theme.warning,
          paddingTop: Math.max(insets.top, 8),
        },
      ]}
      pointerEvents="none"
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive">
      <Text style={[styles.text, {color: '#0D1117'}]}>
        No internet connection. Some features may be unavailable.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  text: {
    fontSize: 13,
    fontWeight: '500',
  },
});
