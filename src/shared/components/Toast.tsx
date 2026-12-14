/**
 * Toast Component
 *
 * Ultra-fast, simple toast notification.
 * Shows instantly, no animations for speed.
 */

import React, {useEffect, useRef} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  visible: boolean;
  message: string;
  type?: ToastType;
  duration?: number;
  onHide?: () => void;
}

const TOAST_CONFIG: Record<ToastType, {icon: string; bgColor: string}> = {
  success: {icon: 'checkmark-circle', bgColor: '#10B981'},
  error: {icon: 'close-circle', bgColor: '#EF4444'},
  warning: {icon: 'warning', bgColor: '#F59E0B'},
  info: {icon: 'information-circle', bgColor: '#06B6D4'},
};

const Toast: React.FC<ToastProps> = ({
  visible,
  message,
  type = 'info',
  duration = 3000,
  onHide,
}) => {
  const insets = useSafeAreaInsets();
  const config = (type && Reflect.get(TOAST_CONFIG, type)) || TOAST_CONFIG.info;
  const onHideRef = useRef(onHide);

  useEffect(() => {
    onHideRef.current = onHide;
  }, [onHide]);

  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        onHideRef.current?.();
      }, duration);
      return () => {
        clearTimeout(timer);
      };
    }
  }, [visible, duration]);

  if (!visible) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.container, {bottom: insets.bottom + 20, backgroundColor: config.bgColor}]}>
      <Ionicons name={config.icon as never} size={18} color="#FFF" />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 9999,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  message: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    flex: 1,
  },
});

export default Toast;
