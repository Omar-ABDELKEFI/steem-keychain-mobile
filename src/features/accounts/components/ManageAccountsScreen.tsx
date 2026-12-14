import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import {Ionicons} from '@expo/vector-icons';
import {useNavigation, NavigationProp} from '@react-navigation/native';
import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import {useDialog} from '@/shared/context/dialog.context';
import Avatar from '@/shared/components/Avatar';
import Header from '@/shared/components/Header';
import Toast from '@/shared/components/Toast';
import {executeWithKey} from '@/services/crypto/mk.utils';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';
import {useManageAccounts} from '../hooks/useManageAccounts';
import {validateWIF, getMatchingKeyRoles} from '@/utils/keyValidation.utils';
import {SteemClient} from '@/services/steem/SteemClient';

type KeyType = 'posting' | 'active' | 'memo' | 'owner';

const KEY_INFO: Record<KeyType, {label: string; description: string; icon: string}> = {
  posting: {
    label: 'Posting',
    description: 'Post, comment, vote',
    icon: 'chatbubble-outline',
  },
  active: {
    label: 'Active',
    description: 'Transfers, power up/down',
    icon: 'wallet-outline',
  },
  memo: {
    label: 'Memo',
    description: 'Encrypt/decrypt memos',
    icon: 'mail-outline',
  },
  owner: {
    label: 'Owner',
    description: 'Change all keys',
    icon: 'shield-outline',
  },
};

interface KeyEditorModalProps {
  visible: boolean;
  keyType: KeyType | null;
  currentValue: string;
  accountName: string;
  isEditing: boolean;
  onClose: () => void;
  onSave: (value: string) => void;
  onDelete: () => void;
  onShowToast?: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  theme: ThemeColors;
}

const KeyEditorModal: React.FC<KeyEditorModalProps> = ({
  visible,
  keyType,
  currentValue,
  accountName,
  isEditing,
  onClose,
  onSave,
  onDelete,
  onShowToast,
  theme,
}) => {
  useScreenshotProtection();
  const {showConfirm} = useDialog();
  const [keyValue, setKeyValue] = useState(currentValue);
  const [isRevealed, setIsRevealed] = useState(!currentValue);
  const [isSaving, setIsSaving] = useState(false);
  const [modalToast, setModalToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
  }>({visible: false, message: '', type: 'error'});
  const clipboardTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const showModalToast = (
    message: string,
    type: 'success' | 'error' | 'warning' | 'info' = 'error',
  ) => {
    setModalToast({visible: true, message, type});
  };

  React.useEffect(() => {
    setKeyValue(currentValue);
    setIsRevealed(!currentValue);
    setModalToast(prev => ({...prev, visible: false}));
  }, [currentValue, visible]);

  React.useEffect(() => {
    return () => {
      if (clipboardTimerRef.current) {
        clearTimeout(clipboardTimerRef.current);
      }
    };
  }, []);

  if (!keyType) {
    return null;
  }
  const info = Reflect.get(KEY_INFO, keyType);

  const handleSave = async () => {
    const trimmed = keyValue.trim();
    if (!trimmed) {
      showModalToast('Key value cannot be empty', 'error');
      return;
    }
    if (!validateWIF(trimmed)) {
      showModalToast('Invalid private key format (must be a valid 51-char WIF)', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const chainAccount = await SteemClient.getInstance().getAccount(accountName.toLowerCase());
      if (!chainAccount) {
        showModalToast(`Could not verify @${accountName} on blockchain`, 'error');
        return;
      }
      const matchingRoles = getMatchingKeyRoles(trimmed, chainAccount);
      if (!matchingRoles.includes(keyType)) {
        showModalToast(
          matchingRoles.length > 0
            ? `This key is for ${matchingRoles.join(', ').toUpperCase()}, not the ${info.label.toUpperCase()} key`
            : `Key does not match ${info.label} authority for @${accountName}`,
          'error',
        );
        return;
      }
      onSave(trimmed);
      onClose();
    } catch {
      showModalToast('Failed to verify key against blockchain. Check connection.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async () => {
    if (keyValue) {
      await Clipboard.setStringAsync(keyValue);
      showModalToast('Key copied to clipboard (auto-clears in 30s)', 'success');
      onShowToast?.('Key copied to clipboard (auto-clears in 30s)', 'success');
      if (clipboardTimerRef.current) {
        clearTimeout(clipboardTimerRef.current);
      }
      clipboardTimerRef.current = setTimeout(() => {
        void Clipboard.setStringAsync('');
      }, 30000);
    }
  };

  const handleDelete = async () => {
    const confirmed = await showConfirm({
      title: 'Remove Key',
      message: `Are you sure you want to remove the ${info.label.toLowerCase()} key for @${accountName}?`,
      variant: 'danger',
      confirmLabel: 'Remove',
    });
    if (confirmed) {
      onDelete();
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={[styles.modalContainer, {backgroundColor: theme.background}]}>
        <View
          style={[styles.modalHeader, {paddingTop: insets.top, borderBottomColor: theme.border}]}>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={styles.headerButton}>
            <Text style={[styles.modalCancel, {color: theme.textSecondary}]}>Cancel</Text>
          </TouchableOpacity>
          <Text style={[styles.modalTitle, {color: theme.text}]}>
            {isEditing ? 'Edit Key' : 'Add Key'}
          </Text>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            disabled={isSaving}
            onPress={() => {
              void handleSave();
            }}
            style={styles.headerButton}>
            <Text style={[styles.modalSave, {color: theme.primary}]}>
              {isSaving ? 'Verifying...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{flex: 1}}>
          <View style={styles.modalContent}>
            <View style={styles.accountHeader}>
              <Avatar username={accountName} size="xl" />
              <View style={[styles.activePill, {backgroundColor: theme.primary}]}>
                <Text style={styles.activePillText}>@{accountName}</Text>
              </View>
            </View>

            <View style={styles.keyDetails}>
              <View style={styles.keyDetailsHeader}>
                <View style={[styles.keyIconBox, {backgroundColor: theme.primary + '20'}]}>
                  <Ionicons
                    name={info.icon as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={theme.primary}
                  />
                </View>
                <View style={styles.keyDetailsText}>
                  <Text style={[styles.keyDetailsTitle, {color: theme.text}]}>
                    {info.label} Key
                  </Text>
                  <Text style={[styles.keyDetailsSubtitle, {color: theme.textSecondary}]}>
                    {info.description}
                  </Text>
                </View>
              </View>

              <View style={styles.inputSection}>
                <Text style={[styles.inputLabel, {color: theme.textSecondary}]}>Private Key</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {backgroundColor: theme.card, borderColor: theme.border},
                  ]}>
                  <TextInput
                    style={[styles.input, {color: theme.text}]}
                    value={keyValue}
                    onChangeText={setKeyValue}
                    placeholder={`Enter private ${info.label.toLowerCase()} key`}
                    placeholderTextColor={theme.textTertiary}
                    secureTextEntry={!isRevealed}
                    autoCapitalize="none"
                    autoCorrect={false}
                    multiline={isRevealed}
                  />
                  <View style={styles.inputActions}>
                    <TouchableOpacity
                      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                      accessibilityRole="button"
                      onPress={() => {
                        setIsRevealed(!isRevealed);
                      }}
                      style={styles.actionIcon}>
                      <Ionicons
                        name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={theme.textSecondary}
                      />
                    </TouchableOpacity>
                    {isEditing && (
                      <TouchableOpacity
                        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                        accessibilityRole="button"
                        onPress={() => {
                          void handleCopy();
                        }}
                        style={styles.actionIcon}>
                        <Ionicons name="copy-outline" size={20} color={theme.textSecondary} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>

              {isEditing && (
                <TouchableOpacity
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  accessibilityRole="button"
                  style={[styles.deleteButton, {backgroundColor: theme.error + '10'}]}
                  onPress={() => {
                    void handleDelete();
                  }}>
                  <Ionicons name="trash-outline" size={20} color={theme.error} />
                  <Text style={[styles.deleteButtonText, {color: theme.error}]}>
                    Remove this Key
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
        <Toast
          visible={modalToast.visible}
          message={modalToast.message}
          type={modalToast.type}
          onHide={() => {
            setModalToast(prev => ({...prev, visible: false}));
          }}
        />
      </View>
    </Modal>
  );
};

const ManageAccountsScreen: React.FC = () => {
  const {theme} = useTheme();
  const navigation = useNavigation<NavigationProp<Record<string, unknown>>>();
  const {showConfirm} = useDialog();

  const {
    accountList,
    activeAccount,
    selectedAccount,
    setSelectedAccount,
    getStoredKeyTypes,
    handleDeleteAccount,
    handleKeyUpdate,
    handleKeyDelete,
    handleSetActive,
  } = useManageAccounts();

  const [editorState, setEditorState] = useState<{
    visible: boolean;
    keyType: KeyType | null;
    value: string;
    isEditing: boolean;
  }>({
    visible: false,
    keyType: null,
    value: '',
    isEditing: false,
  });

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
  }>({visible: false, message: '', type: 'success'});

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'success') => {
      setToast({visible: true, message, type});
    },
    [],
  );

  const confirmDeleteAccount = useCallback(
    async (accountName: string) => {
      const confirmed = await showConfirm({
        title: 'Delete Account',
        message: `Are you sure you want to completely remove @${accountName} from Keychain?`,
        variant: 'danger',
        confirmLabel: 'Delete',
      });
      if (confirmed) {
        handleDeleteAccount(accountName);
        showToast(`Account @${accountName} removed`, 'success');
      }
    },
    [handleDeleteAccount, showConfirm, showToast],
  );

  const openEditor = (keyType: KeyType, existingValue?: string) => {
    setEditorState({
      visible: true,
      keyType,
      value: existingValue || '',
      isEditing: !!existingValue,
    });
  };

  const closeEditor = () => {
    setEditorState(prev => ({...prev, visible: false}));
  };

  const handleSaveKey = (value: string) => {
    if (selectedAccount && editorState.keyType) {
      handleKeyUpdate(selectedAccount.name, editorState.keyType, value);
      showToast('Key updated successfully', 'success');
    }
  };

  const handleDeleteKey = () => {
    if (selectedAccount && editorState.keyType) {
      handleKeyDelete(selectedAccount.name, editorState.keyType);
      showToast('Key removed', 'success');
    }
  };

  const renderKeyRow = (keyType: KeyType, hasKey: boolean) => {
    const info = Reflect.get(KEY_INFO, keyType);

    const handlePress = async () => {
      let existingValue: string | undefined;
      if (hasKey && selectedAccount) {
        try {
          existingValue = await executeWithKey(selectedAccount.name, keyType, k =>
            Promise.resolve(k),
          );
        } catch {
          existingValue = undefined;
        }
      }
      openEditor(keyType, existingValue);
    };

    return (
      <TouchableOpacity
        key={keyType}
        style={[styles.keyRow, {backgroundColor: theme.card}]}
        onPress={() => {
          void handlePress();
        }}
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityRole="button">
        <View
          style={[
            styles.keyIcon,
            {backgroundColor: hasKey ? theme.primary + '20' : theme.background},
          ]}>
          <Ionicons
            name={info.icon as keyof typeof Ionicons.glyphMap}
            size={20}
            color={hasKey ? theme.primary : theme.textTertiary}
          />
        </View>
        <View style={styles.keyInfo}>
          <Text style={[styles.keyName, {color: hasKey ? theme.text : theme.textSecondary}]}>
            {info.label}
          </Text>
          <Text style={[styles.keyDesc, {color: theme.textTertiary}]}>
            {hasKey ? 'Configured' : 'Not configured'}
          </Text>
        </View>
        <View style={styles.keyAction}>
          {hasKey ? (
            <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
          ) : (
            <Text style={[styles.addKeyText, {color: theme.primary}]}>Add</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (selectedAccount) {
    const storedTypes = getStoredKeyTypes(selectedAccount);

    return (
      <SafeAreaView
        style={[styles.container, {backgroundColor: theme.background}]}
        edges={['bottom']}>
        <Header
          title={`@${selectedAccount.name}`}
          onBack={() => {
            setSelectedAccount(null);
          }}
        />

        <View style={styles.accountHeader}>
          <Avatar username={selectedAccount.name} size="xxl" />
          {activeAccount?.name === selectedAccount.name && (
            <View style={[styles.activePill, {backgroundColor: theme.primary}]}>
              <Text style={styles.activePillText}>Active Account</Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          <Text style={[styles.sectionTitle, {color: theme.text}]}>Manage Keys</Text>
          <View style={styles.keysList}>
            {(['posting', 'active', 'memo', 'owner'] as KeyType[]).map(type =>
              renderKeyRow(type, storedTypes.includes(type)),
            )}
          </View>

          <View style={styles.dangerZone}>
            <Text style={[styles.sectionTitle, {color: theme.error}]}>Danger Zone</Text>
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[
                styles.dangerButton,
                {backgroundColor: theme.error + '10', borderColor: theme.error + '30'},
              ]}
              onPress={() => {
                void confirmDeleteAccount(selectedAccount.name);
              }}>
              <Ionicons name="trash-outline" size={20} color={theme.error} />
              <Text style={[styles.dangerButtonText, {color: theme.error}]}>Remove Account</Text>
            </TouchableOpacity>
          </View>
        </View>

        <KeyEditorModal
          visible={editorState.visible}
          keyType={editorState.keyType}
          currentValue={editorState.value}
          accountName={selectedAccount.name}
          isEditing={editorState.isEditing}
          onClose={closeEditor}
          onSave={handleSaveKey}
          onDelete={handleDeleteKey}
          onShowToast={showToast}
          theme={theme}
        />

        <Toast
          visible={toast.visible}
          message={toast.message}
          type={toast.type}
          onHide={() => {
            setToast(prev => ({...prev, visible: false}));
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['bottom']}>
      <Header
        title="Manage Accounts"
        onBack={() => {
          if (navigation.canGoBack()) {
            navigation.goBack();
          } else {
            navigation.navigate('Wallet');
          }
        }}
      />

      <FlatList
        data={accountList}
        keyExtractor={item => item.name}
        contentContainerStyle={styles.listContent}
        renderItem={({item}) => {
          const isActive = activeAccount?.name === item.name;
          const keyCount = getStoredKeyTypes(item).length;

          return (
            <View
              style={[
                styles.accountCard,
                {backgroundColor: theme.card, borderColor: isActive ? theme.primary : theme.border},
              ]}>
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={styles.accountCardInner}
                onPress={() => {
                  setSelectedAccount(item);
                }}>
                <Avatar username={item.name} size="lg" />
                <View style={styles.accountInfo}>
                  <Text style={[styles.accountName, {color: theme.text}]}>@{item.name}</Text>
                  <Text style={[styles.keyCount, {color: theme.textSecondary}]}>
                    {keyCount} key{keyCount !== 1 ? 's' : ''} configured
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
              </TouchableOpacity>

              {!isActive && (
                <TouchableOpacity
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  accessibilityRole="button"
                  style={[styles.setActiveBtn, {borderTopColor: theme.border}]}
                  onPress={() => {
                    handleSetActive(item.name);
                  }}>
                  <Text style={[styles.setActiveText, {color: theme.primary}]}>Set as Active</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={48} color={theme.textTertiary} />
            <Text style={[styles.emptyText, {color: theme.textSecondary}]}>No accounts found</Text>
          </View>
        }
      />

      <View style={[styles.footer, {backgroundColor: theme.card, borderTopColor: theme.border}]}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.addButton, {backgroundColor: theme.primary}]}
          onPress={() => {
            navigation.navigate('AddAccount');
          }}>
          <Ionicons name="add" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>Add New Account</Text>
        </TouchableOpacity>
      </View>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => {
          setToast(prev => ({...prev, visible: false}));
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  accountCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  accountCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  accountInfo: {
    flex: 1,
    marginLeft: 12,
  },
  accountName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 4,
  },
  keyCount: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
  },
  setActiveBtn: {
    borderTopWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  setActiveText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 15,
    fontFamily: 'Inter-Medium',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  addButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: 'Inter-SemiBold',
  },
  modalCancel: {
    fontSize: 15,
  },
  modalSave: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
  },
  headerButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    minWidth: 60,
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  accountHeader: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  activePill: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activePillText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 10,
    marginTop: 10,
  },
  keysList: {
    gap: 8,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  keyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyInfo: {
    flex: 1,
    marginLeft: 12,
  },
  keyName: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 2,
  },
  keyDesc: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
  },
  keyAction: {
    justifyContent: 'center',
  },
  addKeyText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  dangerZone: {
    marginTop: 32,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  dangerButtonText: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
  },
  keyDetails: {
    marginTop: 20,
  },
  keyDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  keyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyDetailsText: {
    marginLeft: 16,
  },
  keyDetailsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    marginBottom: 4,
  },
  keyDetailsSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  inputSection: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingLeft: 16,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    minHeight: 52,
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    paddingVertical: 14,
  },
  inputActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionIcon: {
    padding: 8,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginTop: 20,
  },
  deleteButtonText: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
  },
});

export default ManageAccountsScreen;
