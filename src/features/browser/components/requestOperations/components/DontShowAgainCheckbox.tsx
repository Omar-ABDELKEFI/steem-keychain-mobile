/**
 * Steem Keychain Mobile - Don't Show Again Checkbox
 *
 * Reusable checkbox component for operation modals to allow
 * users to skip confirmation for trusted operations.
 */

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  operationName: string;
  visible?: boolean;
}

const NON_TRUSTABLE_OPERATION_LABELS: ReadonlySet<string> = new Set<string>([
  'transfers',
  'delegations',
  'witness votes',
  'proxy settings',
  'power ups',
  'power downs',
  'conversions',
  'account creation',
  'authority changes',
]);

const DontShowAgainCheckbox: React.FC<Props> = ({checked, onChange, operationName, visible}) => {
  useScreenshotProtection();
  const {theme} = useTheme();

  const shouldRender =
    visible !== undefined ? visible : !NON_TRUSTABLE_OPERATION_LABELS.has(operationName);

  if (!shouldRender) {
    return null;
  }

  return (
    <TouchableOpacity
      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
      accessibilityRole="button"
      style={styles.container}
      onPress={() => {
        onChange(!checked);
      }}
      activeOpacity={0.7}>
      <View
        style={[
          styles.checkbox,
          {
            borderColor: checked ? theme.primary : theme.border,
            backgroundColor: checked ? theme.primary : 'transparent',
          },
        ]}>
        {checked && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
      </View>
      <Text style={[styles.label, {color: theme.textSecondary}]}>
        Don't ask again for {operationName} on this site
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    flex: 1,
  },
});

export default DontShowAgainCheckbox;
