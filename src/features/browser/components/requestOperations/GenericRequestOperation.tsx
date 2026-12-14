/**
 * Steem Keychain Mobile - Generic Request Operation Component
 *
 * A reusable component for displaying and executing request types
 * (such as SPS proposal operations). Never returns fake approvals:
 * delegates execution to `onConfirm` or `executeOperation`.
 */

import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {KeychainRequest, RequestId} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {getRequestTitle, getRequiredWifType} from '@/utils/keychain.utils';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import {executeOperation} from '@/utils/operationExecutor.utils';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps {
  request: KeychainRequest & RequestId;
  icon?: keyof typeof Ionicons.glyphMap;
  title?: string;
  confirmLabel?: string;
  children?: React.ReactNode;
  onConfirm?: () => Promise<unknown>;
}

const GenericRequestOperation: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
  icon = 'shield-checkmark-outline',
  title,
  confirmLabel = 'Confirm',
  children,
  onConfirm,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontAskAgain, setDontAskAgain] = useState(false);

  const displayTitle = title || getRequestTitle(request);

  const getDomain = (): string => {
    if (request.domain) {
      try {
        return new URL(request.domain).hostname;
      } catch {
        return request.domain;
      }
    }
    return '';
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      let result: unknown;
      let resolvedUsername = request.username?.trim().toLowerCase() || '';

      if (onConfirm) {
        result = await onConfirm();
      } else {
        const requiredKeyRole = getRequiredWifType(request);
        const targetAccount = resolvedUsername
          ? accounts?.find(a => a.name === resolvedUsername)
          : accounts?.find(a => (a.keys ? Boolean(Reflect.get(a.keys, requiredKeyRole)) : false)) ||
            accounts?.[0];

        if (!targetAccount) {
          throw new Error(`Account @${resolvedUsername || 'unknown'} not found`);
        }
        resolvedUsername = targetAccount.name;

        result = await executeWithAccountKeys(
          targetAccount.name,
          accounts,
          requiredKeyRole,
          async decryptedKeys => {
            if (!Reflect.get(decryptedKeys, requiredKeyRole)) {
              throw new Error('Failed to decrypt account keys');
            }
            return executeOperation(request.type, request, decryptedKeys, targetAccount.name);
          },
        );
      }

      if (dontAskAgain) {
        const domain = getDomain();
        const reqMethod = (request as {method?: string}).method;
        if (domain && request.type) {
          await trustOperation(domain, request.type, resolvedUsername, reqMethod);
        }
      }

      sendResponse({
        data: resolvedUsername ? {...data, username: resolvedUsername} : data,
        request_id: request_id || 0,
        result: result ?? {success: true},
        message: `${displayTitle} completed successfully`,
      });
      closeGracefully();
    } catch (error: unknown) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || `${displayTitle} failed`,
        message: (error as Error).message || `${displayTitle} failed`,
      });
      closeGracefully();
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    sendError({
      data: data,
      request_id: request_id || 0,
      error: 'user_cancel',
      message: 'Request was canceled by the user.',
    });
    closeGracefully();
  };

  // Build details from request data
  const renderDetails = () => {
    const entries = Object.entries(data).filter(
      ([key]) => !['type', 'domain', 'rpc', 'method', 'title'].includes(key),
    );

    return entries.map(([key, value]) => (
      <View key={key} style={styles.row}>
        <Text style={[styles.label, {color: theme.textSecondary}]}>
          {key
            .replace(/_/g, ' ')
            .replace(/([A-Z])/g, ' $1')
            .trim()}
        </Text>
        <Text style={[styles.value, {color: theme.text}]} numberOfLines={2}>
          {typeof value === 'object' && value !== null
            ? JSON.stringify(value)
            : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
              ? String(value)
              : ''}
        </Text>
      </View>
    ));
  };

  const domain = getDomain();
  const reqMethod = (request as {method?: string}).method;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Ionicons name={icon} size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>{displayTitle}</Text>
      </View>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        {children || renderDetails()}
      </View>

      {/* Don't ask again checkbox - only when policy permits */}
      {canTrustOperation(domain, request.type, reqMethod) && (
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.checkboxContainer}
          onPress={() => {
            setDontAskAgain(!dontAskAgain);
          }}
          activeOpacity={0.7}>
          <View
            style={[
              styles.checkbox,
              {
                borderColor: dontAskAgain ? theme.primary : theme.border,
                backgroundColor: dontAskAgain ? theme.primary : 'transparent',
              },
            ]}>
            {dontAskAgain && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
          </View>
          <Text style={[styles.checkboxLabel, {color: theme.textSecondary}]}>
            Don&apos;t ask again for {domain}
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.buttons}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.cancelButton, {borderColor: theme.border}]}
          onPress={handleCancel}
          disabled={loading}>
          <Text style={[styles.buttonText, {color: theme.textSecondary}]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.confirmButton, {backgroundColor: theme.primary}]}
          onPress={() => {
            void handleConfirm();
          }}
          disabled={loading}>
          <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>
            {loading ? 'Loading...' : confirmLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginTop: 12,
    textAlign: 'center',
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  label: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textTransform: 'capitalize',
  },
  value: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    textAlign: 'right',
    flex: 1,
    marginLeft: 16,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {},
  buttonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    flex: 1,
  },
});

export default GenericRequestOperation;
