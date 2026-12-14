/**
 * Steem Keychain Mobile - Request Modal Content
 *
 * Modal container for displaying request confirmation UI.
 * Routes requests to the appropriate operation component.
 */

import React, {useRef, useCallback} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Account} from '@/shared/types/actions.interfaces';
import {KeychainRequest, RequestError, RequestSuccess} from '@/shared/types/keychain.interface';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector} from '@/shared/hooks/redux';
import {goBack} from '@/utils/navigation.utils';
import requestOperationsMap from './requestOperations';
import {getRequestTitle, prioritizeActiveAccount} from '@/utils/keychain.utils';

interface Props {
  accounts: Account[];
  onForceCloseModal?: () => void;
  sendError: (obj: RequestError) => void;
  sendResponse: (obj: RequestSuccess, keep?: boolean) => void;
  request: KeychainRequest;
  displayOrigin?: string;
}

const RequestModalContent: React.FC<Props> = ({
  accounts,
  request,
  onForceCloseModal,
  sendResponse,
  sendError,
  displayOrigin,
}) => {
  const {theme} = useTheme();
  const activeAccountName = useAppSelector(state => state.activeAccount?.name);
  const prioritizedAccounts = React.useMemo(
    () => prioritizeActiveAccount(accounts, activeAccountName),
    [accounts, activeAccountName],
  );
  const hasClosedRef = useRef(false);

  const closeGracefully = useCallback(() => {
    if (hasClosedRef.current) {
      return;
    }
    hasClosedRef.current = true;
    goBack();
  }, []);

  const wrappedSendResponse = useCallback(
    (obj: RequestSuccess, keep?: boolean) => {
      sendResponse(obj, keep);
      if (!keep) {
        closeGracefully();
      }
    },
    [sendResponse, closeGracefully],
  );

  const wrappedSendError = useCallback(
    (obj: RequestError) => {
      sendError(obj);
      closeGracefully();
    },
    [sendError, closeGracefully],
  );

  const handleClose = () => {
    if (hasClosedRef.current) {
      return;
    }
    if (onForceCloseModal) {
      hasClosedRef.current = true;
      onForceCloseModal();
    } else {
      closeGracefully();
    }
  };

  const renderOperationDetails = () => {
    const type = request.type;
    const RequestComponent = Reflect.get(requestOperationsMap, type) as unknown as React.FC<{
      request: unknown;
      accounts: unknown;
      sendResponse: unknown;
      sendError: unknown;
      closeGracefully: unknown;
    }>;

    if (!RequestComponent) {
      return (
        <View style={styles.unsupportedContainer}>
          <Ionicons name="warning-outline" size={48} color="#F59E0B" />
          <Text style={[styles.unsupportedText, {color: theme.text}]}>
            Unsupported request type: {type}
          </Text>
        </View>
      );
    }

    return (
      <RequestComponent
        request={request}
        accounts={prioritizedAccounts}
        sendResponse={wrappedSendResponse}
        sendError={wrappedSendError}
        closeGracefully={closeGracefully}
      />
    );
  };

  const getOperationTitle = (req: KeychainRequest): string => {
    if ('title' in req && req.title) {
      return req.title;
    }
    return getRequestTitle(req);
  };

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      {/* Header */}
      <View style={[styles.header, {borderBottomColor: theme.border}]}>
        <Text style={[styles.headerTitle, {color: theme.text}]}>{getOperationTitle(request)}</Text>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          onPress={handleClose}
          style={styles.closeButton}>
          <Ionicons name="close" size={24} color={theme.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Domain indicator */}
      {(displayOrigin || request.domain) && (
        <View style={[styles.domainBar, {backgroundColor: theme.surface}]}>
          <Ionicons name="globe-outline" size={14} color={theme.textSecondary} />
          <Text style={[styles.domainText, {color: theme.textSecondary}]} numberOfLines={1}>
            {(() => {
              const d = displayOrigin || request.domain || '';
              if (d.startsWith('http://') || d.startsWith('https://')) {
                try {
                  return new URL(d).hostname;
                } catch {
                  return d;
                }
              }
              return d;
            })()}
          </Text>
        </View>
      )}

      {/* Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}>
        {renderOperationDetails()}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
    maxHeight: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    flex: 1,
    textAlign: 'center',
  },
  closeButton: {
    position: 'absolute',
    right: 16,
    padding: 10,
  },
  domainBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 6,
  },
  domainText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },
  content: {
    flexShrink: 1,
  },
  contentContainer: {
    paddingBottom: 12,
  },
  unsupportedContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  unsupportedText: {
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
});

export default RequestModalContent;
