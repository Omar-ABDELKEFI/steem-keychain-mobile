/**
 * ReceiveScreen
 *
 * Phase 2 (R8) - Generate QR code for receiving STEEM/SBD.
 *
 * Features:
 * - Optional amount and memo fields embedded in QR URI
 * - QR URI: steem://@username?currency=STEEM&amount=1.000&memo=hello
 * - Currency toggle (STEEM/SBD)
 * - Copy username or full URI to clipboard
 * - Share message includes the deep-link URI
 * - Toast feedback instead of Alert.alert
 * - Input sanitization via transfer.utils
 */

import React, {useState, useCallback, useMemo, useRef} from 'react';
import {View, StyleSheet, TextInput, TouchableOpacity, Share, Keyboard} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-qr-code';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector} from '@/shared/hooks/redux';
import {sanitizeAmount} from '@/utils/transfer.utils';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';

type Currency = 'STEEM' | 'SBD';

const ReceiveScreen: React.FC = () => {
  const navigation = useNavigation();
  const {theme} = useTheme();

  const activeAccount = useAppSelector(state => state.activeAccount);
  const username = activeAccount?.name || '';

  const [currency, setCurrency] = useState<Currency>('STEEM');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const amountRef = useRef<TextInput>(null);
  const memoRef = useRef<TextInput>(null);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error';
  }>({visible: false, message: '', type: 'success'});

  // Build QR URI with optional amount & memo query params
  const qrValue = useMemo(() => {
    let uri = `steem://@${username}?currency=${currency}`;
    const parsedAmount = parseFloat(amount);
    if (!isNaN(parsedAmount) && parsedAmount > 0) {
      uri += `&amount=${parsedAmount.toFixed(3)}`;
    }
    if (memo.trim()) {
      uri += `&memo=${encodeURIComponent(memo.trim())}`;
    }
    return uri;
  }, [username, currency, amount, memo]);

  // Human-readable description for share message
  const shareDescription = useMemo(() => {
    const parsedAmount = parseFloat(amount);
    const hasAmount = !isNaN(parsedAmount) && parsedAmount > 0;
    let msg = `Send ${hasAmount ? `${parsedAmount.toFixed(3)} ` : ''}${currency} to my Steem account: @${username}`;
    if (memo.trim()) {
      msg += `\nMemo: ${memo.trim()}`;
    }
    msg += `\n\n${qrValue}`;
    return msg;
  }, [username, currency, amount, memo, qrValue]);

  const handleAmountChange = useCallback((text: string) => {
    setAmount(sanitizeAmount(text));
  }, []);

  const copyUsername = useCallback(async () => {
    await Clipboard.setStringAsync(username);
    setToast({visible: true, message: 'Username copied!', type: 'success'});
  }, [username]);

  const copyUri = useCallback(async () => {
    await Clipboard.setStringAsync(qrValue);
    setToast({visible: true, message: 'Payment link copied!', type: 'success'});
  }, [qrValue]);

  const shareAccount = useCallback(async () => {
    try {
      await Share.share({
        message: shareDescription,
        title: 'Steem Payment Request',
      });
    } catch {
      setToast({visible: true, message: 'Failed to share.', type: 'error'});
    }
  }, [shareDescription]);

  return (
    <>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={
          <Header
            title="Receive"
            showBack
            onBack={() => {
              navigation.goBack();
            }}
            includeSafeArea={false}
          />
        }
        contentContainerStyle={styles.content}>
        {/* QR Code Card */}
        <View style={[styles.qrCard, {backgroundColor: theme.card}]}>
          <View style={styles.qrContainer}>
            <QRCode value={qrValue} size={200} bgColor="#ffffff" fgColor="#000000" />
          </View>
          <Text variant="caption" color="textSecondary" style={{marginTop: 14}}>
            Scan to send {currency}
          </Text>
        </View>

        {/* Currency Toggle */}
        <View style={styles.currencyToggle}>
          {(['STEEM', 'SBD'] as Currency[]).map(c => (
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              key={c}
              style={[
                styles.currencyButton,
                {
                  backgroundColor: currency === c ? theme.primary : theme.card,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => {
                setCurrency(c);
              }}>
              <Text
                style={{
                  color: currency === c ? '#fff' : theme.text,
                  fontWeight: '600',
                }}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Username Display */}
        <View style={[styles.usernameCard, {backgroundColor: theme.card}]}>
          <Text variant="caption" color="textSecondary">
            Account Name
          </Text>
          <Text variant="h3" style={{letterSpacing: 0.5}}>
            @{username}
          </Text>
        </View>

        {/* Optional Request Fields */}
        <View style={styles.optionalSection}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            Request Details (optional)
          </Text>

          {/* Amount */}
          <View
            style={[
              styles.inputContainer,
              {backgroundColor: theme.card, borderColor: theme.border},
            ]}>
            <TextInput
              ref={amountRef}
              style={[styles.input, {color: theme.text}]}
              value={amount}
              onChangeText={handleAmountChange}
              placeholder={`Amount (${currency})`}
              placeholderTextColor={theme.textSecondary}
              keyboardType="decimal-pad"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => {
                memoRef.current?.focus();
              }}
            />
            <Text style={{color: theme.textSecondary, fontWeight: '600'}}>{currency}</Text>
          </View>

          {/* Memo */}
          <View
            style={[
              styles.inputContainer,
              {backgroundColor: theme.card, borderColor: theme.border},
            ]}>
            <TextInput
              ref={memoRef}
              style={[styles.input, {color: theme.text}]}
              value={memo}
              onChangeText={setMemo}
              placeholder="Memo (optional)"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={Keyboard.dismiss}
            />
          </View>

          {amount || memo ? (
            <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
              Amount and memo will be encoded in the QR code.
            </Text>
          ) : null}
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[styles.actionButton, {backgroundColor: theme.primary}]}
            onPress={() => {
              void copyUsername();
            }}
            activeOpacity={0.8}>
            <Ionicons name="person-outline" size={20} color="#FFFFFF" />
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: '600',
                fontFamily: 'Inter-SemiBold',
              }}>
              Copy Username
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[
              styles.actionButton,
              {backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border},
            ]}
            onPress={() => {
              void copyUri();
            }}
            activeOpacity={0.8}>
            <Ionicons name="link-outline" size={20} color={theme.text} />
            <Text
              style={{
                color: theme.text,
                fontSize: 15,
                fontWeight: '600',
                fontFamily: 'Inter-SemiBold',
              }}>
              Copy Link
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[
            styles.shareButton,
            {backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border},
          ]}
          onPress={() => {
            void shareAccount();
          }}
          activeOpacity={0.8}>
          <Ionicons name="share-outline" size={22} color={theme.text} />
          <Text
            style={{
              color: theme.text,
              fontSize: 15,
              fontWeight: '600',
              fontFamily: 'Inter-SemiBold',
            }}>
            Share Payment Request
          </Text>
        </TouchableOpacity>
      </KeyboardAwareScreen>
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => {
          setToast(prev => ({...prev, visible: false}));
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  qrCard: {
    width: '100%',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  qrContainer: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  currencyToggle: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  currencyButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  usernameCard: {
    width: '100%',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 4,
  },
  optionalSection: {
    width: '100%',
    gap: 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 56,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    paddingVertical: 0,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  shareButton: {
    width: '100%',
    flexDirection: 'row',
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
});

export default ReceiveScreen;
