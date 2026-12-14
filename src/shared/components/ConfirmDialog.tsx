/**
 * ConfirmDialog Component
 *
 * A mobile-native confirmation dialog following iOS/Android design patterns.
 * Features: Bottom-sheet inspired layout, equal-sized buttons, iOS-style aesthetics.
 */

import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';

import {useTheme} from '@/shared/context/theme.context';
import Text from './Text';
import type {IoniconsName} from '@/shared/styles/theme/icons';

// Dialog variants
export type DialogVariant = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  variant?: DialogVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmIcon?: IoniconsName;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  showCancel?: boolean;
}

const {width: SCREEN_WIDTH} = Dimensions.get('window');
const DIALOG_WIDTH = SCREEN_WIDTH - 48;

// Variant colors - more subtle for mobile
const VARIANT_CONFIG: Record<DialogVariant, {color: string; bgColor: string; iconBg: string}> = {
  danger: {
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.12)',
    iconBg: 'rgba(239, 68, 68, 0.15)',
  },
  warning: {
    color: '#F59E0B',
    bgColor: 'rgba(245, 158, 11, 0.12)',
    iconBg: 'rgba(245, 158, 11, 0.15)',
  },
  info: {
    color: '#00D4AA',
    bgColor: 'rgba(0, 212, 170, 0.12)',
    iconBg: 'rgba(0, 212, 170, 0.15)',
  },
  success: {
    color: '#10B981',
    bgColor: 'rgba(16, 185, 129, 0.12)',
    iconBg: 'rgba(16, 185, 129, 0.15)',
  },
};

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  variant = 'info',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmIcon,
  onConfirm,
  onCancel,
  loading = false,
  showCancel = true,
}) => {
  const {theme} = useTheme();
  const config = (variant && Reflect.get(VARIANT_CONFIG, variant)) || VARIANT_CONFIG.info;

  // Internal guard to prevent double-tap before parent sets loading=true
  const [submitted, setSubmitted] = React.useState(false);
  const submittedRef = React.useRef(false);
  const handleConfirm = React.useCallback(() => {
    if (!submittedRef.current && !submitted && !loading) {
      submittedRef.current = true;
      setSubmitted(true);
      try {
        onConfirm();
      } catch (err) {
        submittedRef.current = false;
        setSubmitted(false);
        throw err;
      }
    }
  }, [submitted, loading, onConfirm]);

  // Reset submitted state when dialog opens/closes
  React.useEffect(() => {
    if (!visible) {
      submittedRef.current = false;
      setSubmitted(false);
    }
  }, [visible]);

  // Animation for slide-up effect (more mobile-native than scale)
  const slideAnim = React.useRef(new Animated.Value(50)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 65,
          friction: 9,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      slideAnim.setValue(50);
      opacityAnim.setValue(0);
    }
  }, [visible, slideAnim, opacityAnim]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={
        showCancel
          ? onCancel
          : () => {
              /* Non-cancellable dialog blocks Android back button */
            }
      }>
      <View style={styles.overlay}>
        {/* Backdrop - tap to dismiss */}
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.backdrop}
          activeOpacity={1}
          onPress={showCancel ? onCancel : undefined}
        />

        {/* Dialog - positioned lower for thumb reach */}
        <Animated.View
          style={[
            styles.dialogContainer,
            {
              opacity: opacityAnim,
              transform: [{translateY: slideAnim}],
            },
          ]}>
          <View
            style={[
              styles.dialog,
              {
                backgroundColor: theme.card,
                borderColor: theme.borderSubtle,
              },
            ]}>
            {/* Content */}
            <View style={styles.content}>
              {/* Title with subtle icon inline */}
              <View style={styles.titleRow}>
                <Ionicons
                  name={variant === 'danger' ? 'alert-circle' : 'information-circle'}
                  size={22}
                  color={config.color}
                  style={styles.titleIcon}
                />
                <Text variant="h3" style={styles.title}>
                  {title}
                </Text>
              </View>

              {/* Message */}
              <Text variant="body" color="secondary" style={styles.message}>
                {message}
              </Text>
            </View>

            {/* Divider */}
            <View style={[styles.divider, {backgroundColor: theme.borderSubtle}]} />

            {/* Action Buttons - iOS style horizontal layout */}
            <View style={styles.actions}>
              {showCancel && (
                <>
                  <TouchableOpacity
                    hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                    accessibilityRole="button"
                    style={styles.actionButton}
                    onPress={onCancel}
                    activeOpacity={0.7}
                    disabled={loading}>
                    <Text variant="button" style={[styles.cancelText, {color: theme.primary}]}>
                      {cancelLabel}
                    </Text>
                  </TouchableOpacity>
                  <View style={[styles.buttonDivider, {backgroundColor: theme.borderSubtle}]} />
                </>
              )}
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[styles.actionButton, variant === 'danger' && styles.dangerButton]}
                onPress={handleConfirm}
                activeOpacity={0.7}
                disabled={loading || submitted}>
                {loading ? (
                  <ActivityIndicator
                    size="small"
                    color={variant === 'danger' ? config.color : theme.primary}
                  />
                ) : (
                  <>
                    {confirmIcon && (
                      <Ionicons
                        name={confirmIcon}
                        size={18}
                        color={variant === 'danger' ? config.color : theme.primary}
                        style={styles.buttonIcon}
                      />
                    )}
                    <Text
                      variant="button"
                      style={[
                        styles.confirmText,
                        {color: variant === 'danger' ? config.color : theme.primary},
                      ]}>
                      {confirmLabel}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  dialogContainer: {
    width: DIALOG_WIDTH,
    maxWidth: 320,
  },
  dialog: {
    borderRadius: 14, // iOS-style rounded corners
    borderWidth: Platform.OS === 'ios' ? 0 : 1,
    overflow: 'hidden',
    // Subtle shadow for depth
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 4},
        shadowOpacity: 0.25,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleIcon: {
    marginRight: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: 'row',
    minHeight: 44, // iOS minimum touch target
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
  },
  dangerButton: {
    // Subtle background on dangerous actions
  },
  buttonDivider: {
    width: StyleSheet.hairlineWidth,
  },
  buttonIcon: {
    marginRight: 6,
  },
  cancelText: {
    fontSize: 17,
    fontWeight: '400',
  },
  confirmText: {
    fontSize: 17,
    fontWeight: '600',
  },
});

export default React.memo(ConfirmDialog);
