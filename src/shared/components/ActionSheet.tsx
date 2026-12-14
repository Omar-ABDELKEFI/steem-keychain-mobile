/**
 * ActionSheet Component
 *
 * A mobile-native action sheet for multiple options.
 * Following iOS/Android design patterns for bottom sheets with options.
 */

import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
  ScrollView,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {useTheme} from '@/shared/context/theme.context';
import Text from './Text';
import type {IoniconsName} from '@/shared/styles/theme/icons';

export interface ActionSheetOption {
  label: string;
  value: string | number;
  icon?: IoniconsName;
  destructive?: boolean;
  selected?: boolean;
}

export interface ActionSheetProps {
  visible: boolean;
  title: string;
  message?: string;
  options: ActionSheetOption[];
  cancelLabel?: string;
  onSelect: (value: string | number) => void;
  onCancel: () => void;
}

const ActionSheet: React.FC<ActionSheetProps> = ({
  visible,
  title,
  message,
  options,
  cancelLabel = 'Cancel',
  onSelect,
  onCancel,
}) => {
  const {theme} = useTheme();
  const insets = useSafeAreaInsets();

  // Slide-up animation
  const slideAnim = React.useRef(new Animated.Value(300)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 65,
          friction: 10,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 300,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, opacityAnim]);

  const handleOptionPress = (option: ActionSheetOption) => {
    onSelect(option.value);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}>
      <View style={styles.overlay}>
        {/* Backdrop */}
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onCancel}
        />

        {/* Sheet */}
        <Animated.View
          style={[
            styles.sheetContainer,
            {
              opacity: opacityAnim,
              transform: [{translateY: slideAnim}],
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            },
          ]}>
          {/* Main options card */}
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.card,
                borderColor: theme.borderSubtle,
              },
            ]}>
            {/* Header */}
            <View style={styles.header}>
              <Text variant="h3" style={styles.title}>
                {title}
              </Text>
              {message && (
                <Text variant="body" color="secondary" style={styles.message}>
                  {message}
                </Text>
              )}
            </View>

            {/* Divider */}
            <View style={[styles.divider, {backgroundColor: theme.borderSubtle}]} />

            {/* Options */}
            <ScrollView style={styles.optionsContainer} bounces={false}>
              {options.map((option, index) => (
                <React.Fragment key={option.value.toString()}>
                  <TouchableOpacity
                    hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                    accessibilityRole="button"
                    style={styles.option}
                    onPress={() => {
                      handleOptionPress(option);
                    }}
                    activeOpacity={0.7}>
                    {option.icon && (
                      <Ionicons
                        name={option.icon}
                        size={20}
                        color={
                          option.destructive
                            ? '#EF4444'
                            : option.selected
                              ? theme.primary
                              : theme.text
                        }
                        style={styles.optionIcon}
                      />
                    )}
                    <Text
                      variant="body"
                      style={[
                        styles.optionText,
                        option.destructive && {color: '#EF4444'},
                        option.selected && {color: theme.primary, fontWeight: '600'},
                      ]}>
                      {option.label}
                    </Text>
                    {option.selected && (
                      <Ionicons name="checkmark" size={20} color={theme.primary} />
                    )}
                  </TouchableOpacity>
                  {index < options.length - 1 && (
                    <View style={[styles.optionDivider, {backgroundColor: theme.borderSubtle}]} />
                  )}
                </React.Fragment>
              ))}
            </ScrollView>
          </View>

          {/* Cancel button (separate card for iOS feel) */}
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[
              styles.cancelButton,
              {
                backgroundColor: theme.card,
                borderColor: theme.borderSubtle,
              },
            ]}
            onPress={onCancel}
            activeOpacity={0.7}>
            <Text variant="button" style={[styles.cancelText, {color: theme.primary}]}>
              {cancelLabel}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetContainer: {
    paddingHorizontal: 8,
  },
  sheet: {
    borderRadius: 14,
    borderWidth: Platform.OS === 'ios' ? 0 : 1,
    overflow: 'hidden',
    maxHeight: 400,
  },
  header: {
    padding: 16,
    alignItems: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    opacity: 0.7,
  },
  message: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  optionsContainer: {
    maxHeight: 280,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    minHeight: 56,
  },
  optionIcon: {
    marginRight: 12,
  },
  optionText: {
    fontSize: 20,
    fontWeight: '400',
    flex: 1,
    textAlign: 'center',
  },
  optionDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
  },
  cancelButton: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: Platform.OS === 'ios' ? 0 : 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 20,
    fontWeight: '600',
  },
});

export default ActionSheet;
