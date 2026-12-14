/**
 * Steem Keychain Mobile - Add Account Request Component
 *
 * Imports an account with provided keys into the local encrypted store.
 * This is a Keychain-only operation — no blockchain broadcast.
 */

import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestAddAccount} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {addAccount} from '@/features/accounts/store/accounts.actions';
import {getMk} from '@/services/crypto/mk.utils';
import {MasterKeyService} from '@/services/crypto/MasterKeyService';
import {getAccount} from '@/utils/steemLibs.utils';
import {getMatchingKeyRoles, getPublicKeyFromPrivateKeyString} from '@/utils/keyValidation.utils';
import {useAppDispatch} from '@/shared/hooks/redux';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';
import {zeroizeDecryptedKeys} from '@/utils/security.utils';

interface Props extends RequestComponentCommonProps<RequestAddAccount> {
  request: RequestAddAccount & RequestId;
}

const AddAccount: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {username, keys} = data;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const dispatch = useAppDispatch();

  // Count which keys are being imported
  const keyTypes: string[] = [];
  if (keys?.posting) {
    keyTypes.push('Posting');
  }
  if (keys?.active) {
    keyTypes.push('Active');
  }
  if (keys?.memo) {
    keyTypes.push('Memo');
  }

  // Check if account already exists locally
  const existsLocally = accounts.some(a => a.name === username?.toLowerCase());

  const handleConfirm = async () => {
    if (!username) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'no_username',
        message: 'No username provided',
      });
      return;
    }
    if (!keys || keyTypes.length === 0) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'no_keys',
        message: 'No keys provided for import',
      });
      return;
    }

    const mk = getMk();
    if (!mk) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'locked',
        message: 'Wallet is locked. Please unlock first.',
      });
      return;
    }

    setLoading(true);
    const keysToImport: Record<string, string> = {};
    try {
      const normalizedUser = username.trim().replace(/^@/, '').toLowerCase();
      // Verify account exists on blockchain
      const chainAccount = await getAccount(normalizedUser);
      if (!chainAccount) {
        throw new Error(`Account @${normalizedUser} not found on the Steem blockchain`);
      }

      const verifyAndAddKey = (role: 'posting' | 'active' | 'memo', wif?: string) => {
        if (!wif) {
          return;
        }
        const trimmedWif = wif.trim();
        const matchingRoles = getMatchingKeyRoles(trimmedWif, chainAccount);
        if (!matchingRoles.includes(role)) {
          throw new Error(
            `Provided ${role} key does not match @${normalizedUser}'s on-chain ${role} authority`,
          );
        }
        const pubKey = getPublicKeyFromPrivateKeyString(trimmedWif);
        Reflect.set(keysToImport, role, trimmedWif);
        if (pubKey) {
          Reflect.set(keysToImport, `${role}Pubkey`, pubKey);
        }
      };

      verifyAndAddKey('posting', keys.posting);
      verifyAndAddKey('active', keys.active);
      verifyAndAddKey('memo', keys.memo);

      // Dispatch addAccount action (encrypts keys with master password)
      dispatch(addAccount({name: normalizedUser, keys: keysToImport}, mk));

      // Keep in-memory session cache synchronized
      if (MasterKeyService.has()) {
        if (keysToImport.posting) {
          MasterKeyService.updateKeyInCache(normalizedUser, 'posting', keysToImport.posting);
        }
        if (keysToImport.active) {
          MasterKeyService.updateKeyInCache(normalizedUser, 'active', keysToImport.active);
        }
        if (keysToImport.memo) {
          MasterKeyService.updateKeyInCache(normalizedUser, 'memo', keysToImport.memo);
        }
      }

      sendResponse({
        data: {...data, username: normalizedUser},
        request_id: request_id || 0,
        result: {success: true},
        message: `Successfully imported @${normalizedUser} with ${keyTypes.join(', ')} key${keyTypes.length > 1 ? 's' : ''}`,
      });
      closeGracefully();
    } catch (error: unknown) {
      Logger.error('[AddAccount] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Account import failed',
        message: (error as Error).message || 'Failed to import account',
      });
    } finally {
      setLoading(false);
      zeroizeDecryptedKeys(keysToImport);
    }
  };

  useEffect(() => {
    return () => {
      if (data.keys) {
        zeroizeDecryptedKeys(data.keys);
      }
    };
  }, [data.keys]);

  const handleCancel = () => {
    if (data.keys) {
      zeroizeDecryptedKeys(data.keys);
    }
    sendError({
      data: data,
      request_id: request_id || 0,
      error: 'user_cancel',
      message: 'Request was canceled by the user.',
    });
    closeGracefully();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="download-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Import Account</Text>
      </View>

      <View style={[styles.infoBanner, {backgroundColor: 'rgba(245, 158, 11, 0.15)'}]}>
        <Ionicons name="shield-checkmark-outline" size={20} color="#F59E0B" />
        <Text style={[styles.infoText, {color: '#F59E0B'}]}>
          A dApp is requesting to add @{username} to your wallet. Keys will be encrypted with your
          master password. No data is sent to the blockchain.
        </Text>
      </View>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          <Text style={[styles.value, {color: theme.primary}]}>@{username}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Keys to Import</Text>
          <Text style={[styles.value, {color: theme.text}]}>
            {keyTypes.length > 0 ? keyTypes.join(', ') : 'None'}
          </Text>
        </View>
        <View style={[styles.row, {borderBottomWidth: 0}]}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Status</Text>
          <Text style={[styles.value, {color: existsLocally ? '#F59E0B' : theme.text}]}>
            {existsLocally ? 'Account exists (keys will be merged)' : 'New account'}
          </Text>
        </View>
      </View>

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
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Import</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {padding: 16},
  header: {alignItems: 'center', marginBottom: 24},
  title: {fontFamily: 'Inter-SemiBold', fontSize: 20, marginTop: 12},
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  infoText: {fontFamily: 'Inter-Medium', fontSize: 13, marginLeft: 8, flex: 1, lineHeight: 20},
  detailsCard: {borderRadius: 12, padding: 16, marginBottom: 16},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  label: {fontFamily: 'Inter-Regular', fontSize: 14, minWidth: 60},
  value: {fontFamily: 'Inter-Medium', fontSize: 14, textAlign: 'right', flex: 1, marginLeft: 16},
  buttons: {flexDirection: 'row', gap: 12, marginTop: 8},
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {borderWidth: 1},
  confirmButton: {},
  buttonText: {fontFamily: 'Inter-SemiBold', fontSize: 16},
});

export default AddAccount;
