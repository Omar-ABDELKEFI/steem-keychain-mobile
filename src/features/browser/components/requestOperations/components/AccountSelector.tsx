/**
 * Steem Keychain Mobile - Account Selector Component
 *
 * Dropdown selector for choosing an account from the user's accounts.
 * Used in request operations when username is null (anonymous request).
 */

import React, {useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Modal, FlatList, Image} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Account} from '@/shared/types/actions.interfaces';
import {useTheme} from '@/shared/context/theme.context';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';
import {EXTERNAL_ENDPOINTS, BROWSER_DAPPS} from '@/config/endpoints';

interface Props {
  accounts: Account[];
  selectedAccount: Account | null;
  onSelect: (account: Account) => void;
  keyType?: 'posting' | 'active' | 'memo' | 'owner';
}

const AccountSelector: React.FC<Props> = ({accounts, selectedAccount, onSelect, keyType}) => {
  useScreenshotProtection();
  const {theme} = useTheme();
  const [modalVisible, setModalVisible] = useState(false);

  // Filter accounts that have the required key
  const availableAccounts = accounts.filter(account => {
    if (!keyType) {
      return true;
    }
    return account.keys === null ? undefined : Reflect.get(account.keys, keyType);
  });

  const handleSelect = (account: Account) => {
    onSelect(account);
    setModalVisible(false);
  };

  const getAvatarUrl = (username: string) => {
    return `${EXTERNAL_ENDPOINTS.imageProxy}/u/${username}/avatar`;
  };

  return (
    <>
      <TouchableOpacity
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityRole="button"
        style={[styles.selector, {borderColor: theme.border}]}
        onPress={() => {
          setModalVisible(true);
        }}>
        <View style={styles.selectorContent}>
          {selectedAccount && (
            <Image
              source={{
                uri: getAvatarUrl(selectedAccount.name),
                headers: {
                  Referer:
                    BROWSER_DAPPS.find(d => d.name === 'Steemit')?.url || 'https://steemit.com',
                },
              }}
              style={styles.avatar}
            />
          )}
          <Text style={[styles.selectorText, {color: theme.text}]}>
            @{selectedAccount?.name || 'Select account'}
          </Text>
        </View>
        <Ionicons name="chevron-down" size={16} color={theme.textSecondary} />
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setModalVisible(false);
        }}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => {
            setModalVisible(false);
          }}>
          <View style={[styles.modalContent, {backgroundColor: theme.card}]}>
            <Text style={[styles.modalTitle, {color: theme.text}]}>Select Account</Text>
            <FlatList
              initialNumToRender={15}
              windowSize={5}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={50}
              removeClippedSubviews={true}

              data={availableAccounts}
              keyExtractor={item => item.name}
              renderItem={({item}) => (
                <TouchableOpacity
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  accessibilityRole="button"
                  style={[
                    styles.accountItem,
                    {borderBottomColor: theme.border},
                    selectedAccount?.name === item.name && {
                      backgroundColor: theme.surface,
                    },
                  ]}
                  onPress={() => {
                    handleSelect(item);
                  }}>
                  <Image
                    source={{
                      uri: getAvatarUrl(item.name),
                      headers: {
                        Referer:
                          BROWSER_DAPPS.find(d => d.name === 'Steemit')?.url ||
                          'https://steemit.com',
                      },
                    }}
                    style={styles.accountAvatar}
                  />
                  <Text style={[styles.accountName, {color: theme.text}]}>@{item.name}</Text>
                  {selectedAccount?.name === item.name && (
                    <Ionicons name="checkmark-circle" size={20} color={theme.primary} />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
                  No accounts with {keyType} key available
                </Text>
              }
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 8,
    minWidth: 140,
  },
  selectorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  selectorText: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxHeight: 400,
    borderRadius: 16,
    padding: 16,
  },
  modalTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    marginBottom: 16,
    textAlign: 'center',
  },
  accountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    gap: 12,
  },
  accountAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  accountName: {
    flex: 1,
    fontFamily: 'Inter-Medium',
    fontSize: 16,
  },
  emptyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    padding: 24,
  },
});

export default AccountSelector;
