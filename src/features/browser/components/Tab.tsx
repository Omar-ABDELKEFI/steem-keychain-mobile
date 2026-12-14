/**
 * Steem Keychain Mobile - Browser Tab Component
 *
 * Individual browser tab with WebView that handles:
 * - Page loading and navigation
 * - JavaScript bridge injection
 * - Request handling from dApps
 * - Pull-to-refresh
 * - Edge swipe gestures for back/forward navigation
 */

import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
  memo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import {
  StyleSheet,
  BackHandler,
  RefreshControl,
  ScrollView,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';
import {WebView} from 'react-native-webview';
import {
  WebViewMessageEvent,
  WebViewNativeEvent,
  WebViewProgressEvent,
  WebViewNavigation,
} from 'react-native-webview/lib/WebViewTypes';
import {useFocusEffect} from '@react-navigation/native';
import {Gesture, GestureDetector, GestureHandlerRootView} from 'react-native-gesture-handler';
import * as Worklets from 'react-native-worklets';
const runOnJS = (Worklets as {runOnJS: <T>(fn: T) => T}).runOnJS;
import Animated, {useSharedValue, useAnimatedStyle, withSpring} from 'react-native-reanimated';
import {
  Account,
  Tab as TabType,
  Page,
  ActionPayload,
  BrowserPayload,
} from '@/shared/types/actions.interfaces';
import {useTheme} from '@/shared/context/theme.context';
import {ProviderEvent} from '@/shared/constants/providerEvent.enum';
import {
  KeychainRequest,
  KeychainRequestTypes,
  RequestError,
  RequestSuccess,
} from '@/shared/types/keychain.interface';
import {
  getRequestTitle,
  getRequiredWifType,
  sendError,
  sendResponse,
  validateAuthority,
  validateRequest,
} from '@/utils/keychain.utils';
import {navigate, goBack as navigationGoBack} from '@/utils/navigation.utils';
import {
  generateBridgeScriptWithNonce,
  refreshNonce,
  revokeNonce,
  verifyNonce,
} from './bridges/SteemKeychainBridge';
import {BRIDGE_WV_INFO} from './bridges/WebviewInfo';
import {registerModalCallbacks, unregisterModalCallbacks} from '../utils/modalCallbacks';
import ProgressBar from './ProgressBar';
import {isOperationTrusted, loadTrustedOperations} from '@/utils/trustedOperations.utils';
import {Logger} from '@/services/logging';
import {getMk} from '@/services/crypto/mk.utils';
import {AccountKeyRole, executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import {buildAutoExecuteSuccessResponse, executeOperation} from '@/utils/operationExecutor.utils';
import {useAppSelector} from '@/shared/hooks/redux';

// Edge swipe threshold for triggering navigation
const EDGE_SWIPE_THRESHOLD = 30;
const SWIPE_VELOCITY_THRESHOLD = 400;

// Expose navigation methods to parent component
export interface TabRef {
  goBack: () => void;
  goForward: () => void;
  reload: () => void;
}

interface Props {
  data: TabType;
  active: boolean;
  accounts: Account[];
  updateTab: (id: number, data: Partial<TabType>) => ActionPayload<BrowserPayload>;
  addToHistory: (history: Page) => ActionPayload<BrowserPayload>;
  onNavigationStateChange?: (canGoBack: boolean, canGoForward: boolean) => void;
  onLoadingChange?: (isLoading: boolean) => void;
}

const Tab = memo(
  forwardRef<TabRef, Props>(
    (
      {data, active, accounts, updateTab, addToHistory, onNavigationStateChange, onLoadingChange},
      ref,
    ) => {
      const {url, id, icon, name} = data;
      const {theme} = useTheme();
      const {width: screenWidth} = useWindowDimensions();
      const activeAccountName = useAppSelector(state => state.activeAccount?.name);
      const tabRef = useRef<WebView>(null);
      const scrollViewRef = useRef<ScrollView>(null);

      // Track the URL the WebView is actually showing (for display/metadata only).
      // We must NOT feed this back into source.uri or it causes an infinite reload loop.
      const currentWebViewUrl = useRef<string>(url);
      // Track the URL prop we last gave to <WebView source={{uri}} />
      // This prevents re-renders from reloading the page when the URL hasn't truly changed.
      const lastSourceUrl = useRef<string>(url);

      const [progress, setProgress] = useState(0);
      const [canRefresh, setCanRefresh] = useState(true);
      const [refreshing, setRefreshing] = useState(false);
      const [isLoading, setIsLoading] = useState(false);
      // State to force WebView re-render when user explicitly navigates
      const [sourceUrl, setSourceUrl] = useState(url);

      // Detect when url prop changes from user-initiated navigation (URL bar, home page link).
      // If the new URL is different from what the WebView is currently showing,
      // update the source to trigger a real page load.
      useEffect(() => {
        if (url && url !== currentWebViewUrl.current && url !== lastSourceUrl.current) {
          lastSourceUrl.current = url;
          currentWebViewUrl.current = url;
          setSourceUrl(url);
        }
      }, [url]);

      // Load trusted operations on mount
      useEffect(() => {
        void loadTrustedOperations();
      }, []);

      // Get the active account (matches Redux activeAccount or falls back to first account)
      const getActiveAccount = useCallback((): Account | null => {
        if (!accounts || accounts.length === 0) {
          return null;
        }
        if (activeAccountName) {
          const matched = accounts.find(a => a.name === activeAccountName);
          if (matched) {
            return matched;
          }
        }
        return accounts[0];
      }, [accounts, activeAccountName]);

      // Inject active account info into WebView
      const injectActiveAccount = useCallback(() => {
        const activeAccount = getActiveAccount();
        if (activeAccount && tabRef.current) {
          const accountInfo = {
            name: activeAccount.name,
            // Don't expose keys, just the name
          };
          tabRef.current.injectJavaScript(`
        window.steem_keychain.setActiveAccount(${JSON.stringify(accountInfo)});
        true;
      `);
        }
      }, [getActiveAccount]);

      useEffect(() => {
        if (!isLoading) {
          injectActiveAccount();
        }
      }, [activeAccountName, injectActiveAccount, isLoading]);

      // Add page to history when metadata stabilizes after load
      // We use currentWebViewUrl ref to avoid re-triggering on every Redux update
      const historyAdded = useRef<string>('');
      const addCurrentToHistory = useCallback(() => {
        const currentUrl = currentWebViewUrl.current;
        if (currentUrl && data.name && historyAdded.current !== currentUrl) {
          historyAdded.current = currentUrl;
          addToHistory({url: currentUrl, name: data.name, icon: data.icon});
        }
      }, [data.name, data.icon, addToHistory]);

      // Handle Android back button
      useFocusEffect(
        useCallback(() => {
          if (!active) {
            return;
          }

          const backAction = () => {
            tabRef.current?.goBack();
            return true;
          };

          const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
          return () => {
            backHandler.remove();
          };
        }, [active]),
      );

      const goBack = useCallback(() => {
        tabRef.current?.goBack();
      }, []);

      const goForward = useCallback(() => {
        tabRef.current?.goForward();
      }, []);

      const reload = useCallback(() => {
        tabRef.current?.reload();
      }, []);

      // Expose navigation methods to parent component
      useImperativeHandle(
        ref,
        () => ({
          goBack,
          goForward,
          reload,
        }),
        [goBack, goForward, reload],
      );

      const onRefresh = () => {
        setRefreshing(true);
        reload();
      };

      const onLoadStart = ({nativeEvent}: {nativeEvent: WebViewNativeEvent}) => {
        setIsLoading(true);
        onLoadingChange?.(true);
        // Track the URL the WebView is loading, but do NOT update Redux/source.uri
        // to avoid the infinite reload loop.
        const {url: newUrl} = nativeEvent;
        currentWebViewUrl.current = newUrl;
      };

      const onLoadProgress = ({nativeEvent}: WebViewProgressEvent) => {
        const loadProgress = nativeEvent.progress;
        setProgress(loadProgress === 1 ? 0 : loadProgress);
      };

      const onLoadEnd = ({nativeEvent}: {nativeEvent: WebViewNativeEvent}) => {
        setProgress(0);
        setIsLoading(false);
        setRefreshing(false);
        onLoadingChange?.(false);

        const {loading, url: finalUrl} = nativeEvent;
        if (loading) {
          return;
        }

        // Track the final URL after redirects
        if (finalUrl) {
          currentWebViewUrl.current = finalUrl;
        }

        // Update tab metadata (name, icon, display URL) without causing a WebView reload.
        // We update the url in Redux only for display in the address bar, but we mark
        // lastSourceUrl so the useEffect guard doesn't mistake this echo for a new user navigation.
        if (finalUrl && finalUrl !== url) {
          lastSourceUrl.current = finalUrl;
          updateTab(id, {url: finalUrl});
        }

        // Keep session nonce fresh across page loads and OS sleep for this mounted tab
        refreshNonce(bridgePayload.nonce);

        // Inject WebView info script to get page metadata
        tabRef.current?.injectJavaScript(BRIDGE_WV_INFO);

        // Inject active account info so pages can access it immediately
        injectActiveAccount();

        // Add to history after metadata is ready
        addCurrentToHistory();
      };

      const onMessage = ({nativeEvent}: WebViewMessageEvent) => {
        try {
          const {url: origin, data} = nativeEvent;

          let parsedUrl: URL;
          try {
            parsedUrl = new URL(origin);
          } catch {
            Logger.warn(`Invalid origin URL: ${origin}`);
            return;
          }

          // Security: Only allow http and https protocols (block file:, javascript:, data:, blob:, etc.)
          if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
            Logger.warn(`Rejected message from non-web protocol: ${parsedUrl.protocol}`);
            return;
          }

          if (!parsedUrl.hostname) {
            Logger.warn(`Rejected message with empty hostname: ${origin}`);
            return;
          }

          const messageData = JSON.parse(data) as {
            name?: string;
            request_id?: number;
            data?: Record<string, unknown>;
            isAtTop?: boolean;
            nonce?: string;
          };
          const {name: messageName, request_id, data: requestData, isAtTop, nonce} = messageData;

          if (
            messageName === (ProviderEvent.REQUEST as string) ||
            messageName === (ProviderEvent.REQUEST_EXTENSION as string)
          ) {
            if (!nonce || !verifyNonce(nonce)) {
              Logger.warn('Rejected request with invalid or missing nonce');
              return;
            }
          }

          const parsedEvent = Object.values(ProviderEvent).find(event => event === messageName);
          switch (parsedEvent) {
            case ProviderEvent.SCROLL:
              if (typeof isAtTop === 'boolean' && canRefresh !== isAtTop) {
                setCanRefresh(isAtTop);
              }
              break;

            case ProviderEvent.HANDSHAKE:
            case ProviderEvent.HANDSHAKE_EXTENSION:
              // Respond to handshake to confirm keychain is available
              // Also inject active account info
              injectActiveAccount();
              tabRef.current?.injectJavaScript(
                'window.steem_keychain.onAnswerReceived("steem_keychain_handshake"); true;',
              );
              break;

            case ProviderEvent.REQUEST:
            case ProviderEvent.REQUEST_EXTENSION:
              if (requestData) {
                handleRequest(
                  request_id ?? 0,
                  requestData as unknown as import('@/shared/types/keychain.interface').KeychainRequest,
                  origin,
                );
              }
              break;

            case ProviderEvent.INFO:
              // Update tab with page info (favicon, title)
              if (
                requestData &&
                requestData.url !== 'about:blank' &&
                (icon !== requestData.icon || name !== requestData.name) &&
                !isLoading
              ) {
                updateTab(id, {
                  name: typeof requestData.name === 'string' ? requestData.name : undefined,
                  icon: typeof requestData.icon === 'string' ? requestData.icon : undefined,
                });
              }
              break;

            default:
              break;
          }
        } catch {
          // Silently ignore unparseable messages
        }
      };

      const handleRequest = (
        request_id: number,
        requestData: KeychainRequest,
        originUrl?: string,
      ) => {
        if (originUrl) {
          requestData.domain = originUrl;
        }
        // ─── Global sanitization: strip @, lowercase, trim all username fields ───
        const usernameFields = [
          'username',
          'to',
          'author',
          'delegatee',
          'witness',
          'proxy',
          'receiver',
          'authorizedUsername',
          'new_account',
          'parent_username',
        ] as const;
        for (const field of usernameFields) {
          if (
            field in requestData &&
            typeof Reflect.get(requestData as unknown as Record<string, unknown>, field) ===
              'string'
          ) {
            const rawVal = (
              Reflect.get(requestData as unknown as Record<string, unknown>, field) as string
            ).trim();
            // Preserve case for STM... Base58 public keys passed in `receiver`
            const normalizedVal =
              field === 'receiver' && rawVal.startsWith('STM')
                ? rawVal
                : rawVal.replace(/^@/, '').toLowerCase();
            Reflect.set(requestData as unknown as Record<string, unknown>, field, normalizedVal);
          }
        }

        // Validate the request has all required fields
        if (!validateRequest(requestData)) {
          sendError(tabRef, {
            error: 'incomplete',
            message: 'Incomplete data or wrong format',
            data: requestData,
            request_id,
          });
          return;
        }

        // Set the request title
        requestData.title = getRequestTitle(requestData);

        // Validate the user has required authority
        const validateAuth = validateAuthority(accounts, requestData);
        if (!validateAuth.valid) {
          sendError(tabRef, {
            error: 'user_cancel',
            message: validateAuth.error || 'Request was canceled by the user.',
            data: requestData,
            request_id,
          });

          return;
        }
        // Check if this operation is trusted for this domain (auto-approve)
        const domain = requestData.domain || url;
        const reqMethod = (requestData as {method?: string}).method;
        const isTrusted = isOperationTrusted(
          domain,
          requestData.type,
          requestData.username,
          reqMethod,
        );

        if (isTrusted) {
          void autoExecuteRequest(request_id, requestData);
        } else {
          showOperationRequestModal(request_id, requestData);
        }
      };

      /**
       * Auto-execute a trusted operation without showing confirmation modal
       */
      const autoExecuteRequest = async (request_id: number, requestData: KeychainRequest) => {
        const activeAccount = getActiveAccount();

        if (!activeAccount) {
          sendError(tabRef, {
            error: 'no_account',
            message: 'No account available',
            data: requestData,
            request_id,
          });
          return;
        }

        // Get master key for decryption
        const mk = getMk();
        if (!mk) {
          // Wallet is locked, show modal for user to unlock
          showOperationRequestModal(request_id, requestData);
          return;
        }

        // Determine target account:
        // If request specifies a username AND we have it in our wallet, use it.
        // Otherwise, fallback to the currently active account (matches Custom.tsx behavior).
        const requestedUsername = requestData.username?.trim().toLowerCase();
        const hasRequestedAccount = requestedUsername
          ? accounts.some(a => a.name === requestedUsername)
          : false;
        const targetAccountName = hasRequestedAccount ? requestedUsername : activeAccount.name;
        if (!targetAccountName) {
          sendError(tabRef, {
            error: 'no_account',
            message: 'No account available',
            data: requestData,
            request_id,
          });
          return;
        }

        const requiredKeyRole = getRequiredWifType(requestData);
        const isEncryptedTransfer =
          requestData.type === KeychainRequestTypes.transfer &&
          typeof requestData.memo === 'string' &&
          requestData.memo.trim().startsWith('#');
        const requiredRoles: AccountKeyRole[] = isEncryptedTransfer
          ? [requiredKeyRole, 'memo']
          : [requiredKeyRole];

        await executeWithAccountKeys(
          targetAccountName,
          accounts,
          requiredRoles,
          async decryptedKeys => {
            if (!Reflect.get(decryptedKeys, requiredKeyRole)) {
              sendError(tabRef, {
                error: 'decrypt_failed',
                message: 'Failed to decrypt keys',
                data: requestData,
                request_id,
              });
              return;
            }

            // Use the matched target account name for the execution
            const username = targetAccountName;

            // Update data with selected username
            const responseData = {...requestData, username};

            try {
              // Execute the operation
              const result = await executeOperation(
                requestData.type,
                requestData,
                decryptedKeys,
                username,
              );

              sendResponse(
                tabRef,
                buildAutoExecuteSuccessResponse(responseData, request_id, result),
              );
            } catch (error: unknown) {
              sendError(tabRef, {
                error: (error as Error).message || 'Operation failed',
                message: (error as Error).message || 'Failed to execute operation',
                data: requestData,
                request_id,
              });
            }
          },
          mk,
        );
      };

      const showOperationRequestModal = (request_id: number, requestData: KeychainRequest) => {
        const onForceCloseModal = () => {
          navigationGoBack();
          sendError(tabRef, {
            error: 'user_cancel',
            message: 'Request was canceled by the user.',
            data: requestData,
            request_id,
          });
        };

        const modalId = `tab_${String(id)}_req_${String(request_id)}_${String(Date.now())}`;
        registerModalCallbacks(modalId, {
          onForceCloseModal,
          sendError: (obj: RequestError) => {
            sendError(tabRef, obj);
          },
          sendResponse: (obj: RequestSuccess) => {
            sendResponse(tabRef, obj);
          },
        });

        try {
          navigate('ModalScreen', {
            name: 'RequestOperation',
            modalId,
            data: {
              request: {...requestData, request_id},
              origin: requestData.domain || url,
              isFromDeepLink: false,
            },
          });
        } catch {
          unregisterModalCallbacks(modalId);
        }
      };

      // Memoize JavaScript bridge script per tab instance and revoke its nonce on unmount
      const bridgePayload = useMemo(() => generateBridgeScriptWithNonce(), []);
      useEffect(() => {
        return () => {
          revokeNonce(bridgePayload.nonce);
        };
      }, [bridgePayload.nonce]);

      const injectedJavaScript = `
    ${bridgePayload.script}
    true;
  `;

      const handleShouldStartLoadWithRequest = useCallback((req: {url: string}): boolean => {
        const targetUrl = req.url || '';
        if (!targetUrl || targetUrl === 'about:blank') {
          return true;
        }
        const lower = targetUrl.toLowerCase();
        if (
          lower.startsWith('javascript:') ||
          lower.startsWith('file:') ||
          lower.startsWith('data:')
        ) {
          Logger.warn(`[Tab] Blocked unsafe navigation protocol: ${targetUrl}`);
          return false;
        }
        if (
          lower.startsWith('steem://') ||
          lower.startsWith('steem-keychain://') ||
          lower.startsWith('steemkeychain://')
        ) {
          void Linking.openURL(targetUrl);
          return false;
        }
        return true;
      }, []);

      // Edge swipe gesture state
      const swipeTranslateX = useSharedValue(0);
      const [navState, setNavState] = useState({canGoBack: false, canGoForward: false});

      // Update local nav state when WebView navigation state changes
      const handleNavStateUpdate = useCallback(
        (navStateEvent: WebViewNavigation) => {
          setNavState({
            canGoBack: navStateEvent.canGoBack,
            canGoForward: navStateEvent.canGoForward,
          });
          if (onNavigationStateChange) {
            onNavigationStateChange(navStateEvent.canGoBack, navStateEvent.canGoForward);
          }
        },
        [onNavigationStateChange],
      );

      // Right edge swipe gesture (swipe left from right edge to go forward)
      const rightEdgeSwipe = Gesture.Pan()
        .activeOffsetX([-15, 15])
        .onStart(event => {
          // Only trigger if starting from right edge
          if (event.x > screenWidth - EDGE_SWIPE_THRESHOLD) {
            swipeTranslateX.value = 0;
          }
        })
        .onUpdate(event => {
          if (event.x > screenWidth - EDGE_SWIPE_THRESHOLD * 2 || swipeTranslateX.value !== 0) {
            swipeTranslateX.value = Math.max(-50, Math.min(0, event.translationX));
          }
        })
        .onEnd(event => {
          if (event.velocityX < -SWIPE_VELOCITY_THRESHOLD && navState.canGoForward) {
            runOnJS(goForward)();
          }
          swipeTranslateX.value = withSpring(0);
        });

      // Left edge swipe gesture (swipe right from left edge to go back)
      const leftEdgeSwipe = Gesture.Pan()
        .activeOffsetX([-15, 15])
        .onStart(event => {
          // Only trigger if starting from left edge
          if (event.x < EDGE_SWIPE_THRESHOLD) {
            swipeTranslateX.value = 0;
          }
        })
        .onUpdate(event => {
          if (event.x < EDGE_SWIPE_THRESHOLD * 2 || swipeTranslateX.value !== 0) {
            swipeTranslateX.value = Math.min(50, Math.max(0, event.translationX));
          }
        })
        .onEnd(event => {
          if (event.velocityX > SWIPE_VELOCITY_THRESHOLD && navState.canGoBack) {
            runOnJS(goBack)();
          }
          swipeTranslateX.value = withSpring(0);
        });

      // Combine gestures - allow simultaneous with the WebView
      const composedGesture = Gesture.Simultaneous(leftEdgeSwipe, rightEdgeSwipe);

      // Animated style for the content
      const animatedStyle = useAnimatedStyle(() => ({
        transform: [{translateX: swipeTranslateX.value}],
      }));

      return (
        <GestureHandlerRootView style={[styles.container, {display: active ? 'flex' : 'none'}]}>
          {/* Progress bar */}
          {progress > 0 && <ProgressBar progress={progress} color={theme.primary} />}

          {/* WebView with edge swipe gestures */}
          <GestureDetector gesture={composedGesture}>
            <Animated.View style={[styles.webviewContainer, animatedStyle]}>
              <ScrollView
                ref={scrollViewRef}
                style={styles.scrollView}
                contentContainerStyle={styles.scrollViewContent}
                horizontal={false}
                nestedScrollEnabled
                bounces={false}
                overScrollMode="never"
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    enabled={canRefresh}
                    tintColor={theme.primary}
                    colors={[theme.primary]}
                  />
                }>
                <WebView
                  ref={tabRef}
                  source={{uri: sourceUrl}}
                  style={styles.webview}
                  injectedJavaScriptBeforeContentLoaded={injectedJavaScript}
                  onMessage={onMessage}
                  onLoadStart={onLoadStart}
                  onLoadProgress={onLoadProgress}
                  onLoadEnd={onLoadEnd}
                  onNavigationStateChange={handleNavStateUpdate}
                  onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
                  allowsBackForwardNavigationGestures={Platform.OS === 'ios'}
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction={false}
                  javaScriptEnabled
                  domStorageEnabled
                  startInLoadingState
                  scalesPageToFit={Platform.OS === 'android'}
                  mixedContentMode="compatibility"
                  sharedCookiesEnabled
                  thirdPartyCookiesEnabled
                  cacheEnabled
                  nestedScrollEnabled
                  overScrollMode="never"
                  originWhitelist={['http://*', 'https://*', 'steem-keychain://*']}
                />
              </ScrollView>
            </Animated.View>
          </GestureDetector>
        </GestureHandlerRootView>
      );
    },
  ),
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webviewContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
});

export default Tab;
