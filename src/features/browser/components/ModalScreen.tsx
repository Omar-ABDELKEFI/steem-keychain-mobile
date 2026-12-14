/**
 * Steem Keychain Mobile - Modal Screen
 *
 * Generic modal screen that displays custom modal content.
 * Used for browser request confirmations and other modal dialogs.
 */

import React, {useCallback, useEffect, useRef} from 'react';
import {
  BackHandler,
  View,
  Text,
  StyleSheet,
  TouchableWithoutFeedback,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Platform,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RouteProp, useRoute, useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector} from '@/shared/hooks/redux';
import RequestModalContent from '@/features/browser/components/RequestModalContent';
import {KeychainRequest, RequestError, RequestSuccess} from '@/shared/types/keychain.interface';
import Toast from 'react-native-root-toast';
import {parseRPCError} from '@/utils/rpcErrorParser.utils';
import {useDialog} from '@/shared/context/dialog.context';
import {validateAuthority, validateRequest} from '@/utils/keychain.utils';
import {getModalCallbacks, unregisterModalCallbacks} from '../utils/modalCallbacks';

const {height: SCREEN_HEIGHT} = Dimensions.get('window');

let nextRequestInstanceId = 0;
const requestInstanceIds = new WeakMap<object, number>();

const getRequestInstanceId = (reqObj: object): number => {
  let existing = requestInstanceIds.get(reqObj);
  if (existing === undefined) {
    existing = ++nextRequestInstanceId;
    requestInstanceIds.set(reqObj, existing);
  }
  return existing;
};

export interface ModalScreenProps {
  modalContent?: React.ReactNode;
  onForceCloseModal?: () => void;
  modalId?: string;
  name?: string;
  data?: Record<string, unknown>;
  fixedHeight?: number;
  bottomHalf?: boolean;
}

type ModalScreenRouteProp = RouteProp<{ModalScreen: ModalScreenProps}, 'ModalScreen'>;

const ModalScreen: React.FC = () => {
  const {theme} = useTheme();
  const route = useRoute<ModalScreenRouteProp>();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const accounts = useAppSelector(state => state.accounts);
  const {showConfirm} = useDialog();
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
    };
  }, []);

  const {
    modalContent,
    onForceCloseModal,
    modalId,
    name,
    data,
    fixedHeight,
    bottomHalf = true,
  } = route.params || {};

  useEffect(() => {
    return () => {
      unregisterModalCallbacks(modalId);
    };
  }, [modalId]);

  const handleBackdropPress = useCallback(() => {
    const forceClose = getModalCallbacks(modalId)?.onForceCloseModal ?? onForceCloseModal;
    if (forceClose) {
      forceClose();
    } else {
      navigation.goBack();
    }
  }, [modalId, onForceCloseModal, navigation]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigation.isFocused()) {
        return false;
      }
      handleBackdropPress();
      return true;
    });

    return () => {
      subscription.remove();
    };
  }, [handleBackdropPress, navigation]);

  // Build a meaningful success message based on the operation type
  const getSuccessMessage = (response: RequestSuccess): string => {
    // Use the response's own message if available (set by each operation handler)
    if (response.message && response.message.length > 0) {
      return response.message;
    }

    // Fallback: build message from request type
    const requestType = (data?.request as {type?: string})?.type;
    const reqData = (response.data || data?.request) as unknown as
      Record<string, string | number | boolean | undefined> | undefined;

    const asStr = (val: unknown, fallback = ''): string => {
      if (typeof val === 'string' && val.length > 0) {
        return val;
      }
      if (typeof val === 'number') {
        return String(val);
      }
      return fallback;
    };

    switch (requestType) {
      case 'transfer':
        return `Transferred ${asStr(reqData?.amount)} ${asStr(reqData?.currency, 'STEEM')} to @${asStr(reqData?.to, 'unknown')}`;
      case 'delegation':
        return `Delegated ${asStr(reqData?.amount)} SP to @${asStr(reqData?.delegatee, 'unknown')}`;
      case 'vote':
        return `Voted on @${asStr(reqData?.author, 'unknown')}/${asStr(reqData?.permlink)}`;
      case 'witnessVote':
        return `${reqData?.vote ? 'Voted for' : 'Unvoted'} witness @${asStr(reqData?.witness, 'unknown')}`;
      case 'proxy': {
        const proxy = asStr(reqData?.proxy);
        return proxy ? `Set @${proxy} as voting proxy` : 'Removed voting proxy';
      }
      case 'custom':
        return typeof reqData?.display_msg === 'string' && reqData.display_msg
          ? reqData.display_msg
          : 'Custom operation signed successfully';
      case 'signBuffer':
        return 'Message signed successfully';
      case 'post': {
        const title = asStr(reqData?.title);
        return title ? `Published: "${title}"` : 'Post/comment published successfully';
      }
      case 'powerUp':
        return `Powered up ${asStr(reqData?.steem)} STEEM`;
      case 'powerDown':
        return `Power down initiated: ${asStr(reqData?.steem_power)} SP`;
      case 'broadcast':
        return 'Transaction broadcast successfully';
      case 'addAccountAuthority':
      case 'removeAccountAuthority':
        return 'Account authority updated';
      case 'addKeyAuthority':
      case 'removeKeyAuthority':
        return 'Key authority updated';
      case 'convert':
        return `Conversion of ${asStr(reqData?.amount)} initiated`;
      case 'recurrentTransfer':
        return `Recurrent transfer to @${asStr(reqData?.to, 'unknown')} set up`;
      default:
        return 'Operation completed successfully';
    }
  };

  // Handle response from browser or deep link operations
  // Note: RequestModalContent's wrappedSendResponse calls closeGracefully() (goBack) once
  const sendResponse = (response: RequestSuccess, keep?: boolean) => {
    const callbackSendResponse = getModalCallbacks(modalId)?.sendResponse;
    if (callbackSendResponse) {
      callbackSendResponse(response, keep);
      return;
    }
    if (!keep) {
      const message = getSuccessMessage(response);
      Toast.show(message, {
        duration: Toast.durations.LONG,
        position: Toast.positions.BOTTOM,
      });
    }
  };

  // Note: RequestModalContent's wrappedSendError calls closeGracefully() (goBack) once
  const sendError = (error: RequestError) => {
    const callbackSendError = getModalCallbacks(modalId)?.sendError;
    if (callbackSendError) {
      callbackSendError(error);
      return;
    }
    const requestType = (data?.request as {type?: string})?.type;
    const parsed = parseRPCError(
      error.message ||
        (error.error
          ? error.error instanceof Error
            ? error.error.message
            : typeof error.error === 'string'
              ? error.error
              : JSON.stringify(error.error)
          : '') ||
        'Operation failed',
      requestType,
    );

    // User cancellation — RequestModalContent closes the modal quietly, no error dialog
    if (
      (error.error instanceof Error
        ? error.error.message
        : typeof error.error === 'string'
          ? error.error
          : JSON.stringify(error.error)) === 'user_cancel'
    ) {
      return;
    }

    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
    // Small delay to let the modal close before showing dialog
    errorTimerRef.current = setTimeout(() => {
      void showConfirm({
        title: parsed.title,
        message: parsed.message,
        variant: 'danger',
        confirmLabel: 'OK',
        showCancel: false,
      });
      errorTimerRef.current = null;
    }, 350);
  };

  // Render content based on modal name
  const renderContent = () => {
    // Handle RequestOperation from deep links
    if (name === 'RequestOperation' && data?.request) {
      const rawReq: Record<string, unknown> = {
        ...(data.request as Record<string, unknown>),
        // External deep links/universal links must never become auto-trusted dApp origins
        domain: data.isFromDeepLink || !data.origin ? 'Deep Link' : data.origin,
      };

      const usernameFields = [
        'username',
        'to',
        'delegatee',
        'witness',
        'proxy',
        'author',
        'account',
        'authorizedUsername',
      ];
      for (const field of usernameFields) {
        const val = Reflect.get(rawReq, field);
        if (typeof val === 'string') {
          Reflect.set(rawReq, field, val.trim().toLowerCase().replace(/^@/, ''));
        }
      }
      if (typeof rawReq.receiver === 'string') {
        const trimmedReceiver = rawReq.receiver.trim();
        rawReq.receiver = trimmedReceiver.startsWith('STM')
          ? trimmedReceiver
          : trimmedReceiver.toLowerCase().replace(/^@/, '');
      }

      const typedRequest = rawReq as unknown as KeychainRequest;
      const isReqValid = validateRequest(typedRequest);
      const authValidation = isReqValid
        ? validateAuthority(accounts, typedRequest)
        : {valid: false, error: 'Missing or invalid parameters for this operation.'};

      if (!authValidation.valid) {
        return (
          <View style={styles.validationErrorContainer}>
            <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
            <Text style={[styles.validationErrorTitle, {color: theme.text}]}>Invalid Request</Text>
            <Text style={[styles.validationErrorMessage, {color: theme.textSecondary}]}>
              {authValidation.error || 'This request could not be validated.'}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleBackdropPress}
              style={[styles.validationCloseBtn, {backgroundColor: theme.primary}]}>
              <Text style={styles.validationCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        );
      }

      const instanceId =
        typeof data.request === 'object' && data.request !== null
          ? getRequestInstanceId(data.request)
          : 0;
      const requestKey = `${modalId || 'deeplink'}:${String(instanceId)}`;

      return (
        <RequestModalContent
          key={requestKey}
          request={typedRequest}
          accounts={accounts}
          sendResponse={sendResponse}
          sendError={sendError}
          onForceCloseModal={handleBackdropPress}
          displayOrigin={typeof data.origin === 'string' ? data.origin : undefined}
        />
      );
    }

    // Default: return provided modalContent
    return modalContent;
  };

  // Calculate modal height
  const modalHeight = fixedHeight || SCREEN_HEIGHT * 0.5;
  // Add extra padding for Android navigation bar
  const bottomPadding = Platform.OS === 'android' ? Math.max(insets.bottom, 24) : insets.bottom;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Backdrop */}
      <TouchableWithoutFeedback onPress={handleBackdropPress}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      {/* Modal Content - Positioned at bottom */}
      <View style={[styles.modalWrapper, bottomHalf && styles.bottomPosition]}>
        <View
          style={[
            styles.modalContent,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              minHeight: modalHeight,
              maxHeight: SCREEN_HEIGHT * 0.85,
              paddingBottom: bottomPadding,
            },
          ]}>
          {renderContent()}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  modalWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomPosition: {
    bottom: 0,
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  validationErrorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  validationErrorTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    textAlign: 'center',
  },
  validationErrorMessage: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  validationCloseBtn: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  validationCloseBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
  },
});

export default ModalScreen;
