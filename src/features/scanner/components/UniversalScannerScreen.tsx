/**
 * Universal QR Scanner Screen
 *
 * A multi-purpose QR scanner that can detect and route:
 * - steem:// deep links (transfers, votes, delegations, etc.)
 * - steem-keychain:// protocol links (browser, add_account, requests)
 * - keychain://add_account= legacy import format
 * - Raw JSON account import data
 * - Regular https:// URLs → opens in-app browser
 *
 * Accessible from the Wallet screen Quick Actions.
 */

import React, {useState, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  Vibration,
  Platform,
  Linking,
} from 'react-native';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import {CameraView, useCameraPermissions} from 'expo-camera';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {handleDeepLink} from '@/utils/linking.utils';
import * as Haptics from 'expo-haptics';

const {width} = Dimensions.get('window');
const SCAN_SIZE = width * 0.65;

/**
 * Classify what type of QR code was scanned
 */
type QRType = 'deep_link' | 'keychain_protocol' | 'account_import' | 'web_url' | 'unknown';

const classifyQR = (data: string): QRType => {
  if (!data || typeof data !== 'string') {
    return 'unknown';
  }
  const trimmed = data.trim();
  if (trimmed.startsWith('steem://')) {
    return 'deep_link';
  }
  if (trimmed.startsWith('steem-keychain://')) {
    return 'keychain_protocol';
  }
  if (trimmed.startsWith('steemkeychain://')) {
    return 'keychain_protocol';
  }
  if (trimmed.startsWith('keychain://add_account=')) {
    return 'account_import';
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return 'web_url';
  }

  // Try JSON parse for raw account import
  try {
    const parsed = JSON.parse(trimmed) as {name?: string; keys?: unknown} | null;
    if (parsed && typeof parsed === 'object' && parsed.name && parsed.keys) {
      return 'account_import';
    }
  } catch {
    /* ignore */
  }

  return 'unknown';
};

const UniversalScannerScreen: React.FC = () => {
  const {theme} = useTheme();
  const navigation =
    useNavigation<import('@react-navigation/native').NavigationProp<Record<string, unknown>>>();

  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [, setLastScannedData] = useState<string | null>(null);
  const [lastScannedType, setLastScannedType] = useState<QRType>('unknown');

  // Scan line animation
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const _pulseAnim = useRef(new Animated.Value(1)).current;

  // Animate scan line
  useFocusEffect(
    useCallback(() => {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(scanLineAnim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ]),
      );
      animation.start();
      return () => {
        animation.stop();
      };
    }, [scanLineAnim]),
  );

  // Reset scanned state when screen regains focus
  useFocusEffect(
    useCallback(() => {
      setScanned(false);
      setLastScannedData(null);
    }, []),
  );

  const handleBarCodeScanned = useCallback(
    ({data}: {type: string; data: string}) => {
      if (scanned || !data || typeof data !== 'string') {
        return;
      }
      setScanned(true);

      const trimmedData = data.trim();
      const type = classifyQR(trimmedData);

      // Haptic feedback: success only for recognised payloads, error for unknown ones
      if (Platform.OS === 'ios') {
        void Haptics.notificationAsync(
          type === 'unknown'
            ? Haptics.NotificationFeedbackType.Error
            : Haptics.NotificationFeedbackType.Success,
        );
      } else {
        Vibration.vibrate(type === 'unknown' ? [0, 60, 60, 60] : 100);
      }

      setLastScannedData(trimmedData);
      setLastScannedType(type);

      switch (type) {
        case 'deep_link':
        case 'keychain_protocol':
        case 'web_url':
          // The deep link handler pops the scanner itself (fromQR = true) right before
          // navigating, so we must not also goBack()/defer here (that either cancelled the
          // action on unmount or popped a second screen).
          void handleDeepLink(trimmedData, true);
          break;

        case 'account_import':
          // Route to the dedicated account import QR scanner
          (navigation as unknown as {replace: (name: string) => void}).replace('ScanQR');
          break;

        default:
          // Unknown format — stay paused so the "Unrecognized QR — Tap to Retry" UI renders
          // (resuming immediately re-fired the scan on every camera frame).
          break;
      }
    },
    [scanned, navigation],
  );

  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, SCAN_SIZE - 4],
  });

  // Permission loading
  if (!permission) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Scan QR Code" />
        <View style={styles.centered}>
          <Text style={[styles.message, {color: theme.textSecondary}]}>Loading camera...</Text>
        </View>
      </View>
    );
  }

  // Permission denied
  if (!permission.granted) {
    const canAskAgain = permission.canAskAgain;
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Scan QR Code" />
        <View style={styles.centered}>
          <View style={[styles.permissionIconContainer, {backgroundColor: theme.primary + '15'}]}>
            <Ionicons name="camera-outline" size={48} color={theme.primary} />
          </View>
          <Text style={[styles.permissionTitle, {color: theme.text}]}>Camera Access Required</Text>
          <Text style={[styles.permissionMessage, {color: theme.textSecondary}]}>
            We need camera access to scan QR codes for deep links and account imports.
          </Text>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[styles.permissionButton, {backgroundColor: theme.primary}]}
            onPress={() => {
              if (canAskAgain) {
                void requestPermission();
              } else {
                void Linking.openSettings();
              }
            }}>
            <Text style={styles.permissionButtonText}>
              {canAskAgain ? 'Grant Access' : 'Open Settings'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, {backgroundColor: theme.text || '#000'}]}>
      <Header
        title="Scan QR Code"
        transparent
        tintColor="#fff"
        noBorder
        style={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}}
      />

      <View style={styles.cameraWrapper}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ['qr'],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        />
        {/* Dark overlay with transparent scan area rendered as sibling overlay */}
        <View style={[StyleSheet.absoluteFillObject, styles.overlay]} pointerEvents="box-none">
          <View style={[styles.overlayTop, styles.overlayDark]} />
          <View style={styles.overlayMiddle}>
            <View style={[styles.overlaySide, styles.overlayDark]} />
            <View style={styles.scanArea}>
              {/* Corner markers */}
              <View style={[styles.corner, styles.cornerTopLeft, {borderColor: theme.primary}]} />
              <View style={[styles.corner, styles.cornerTopRight, {borderColor: theme.primary}]} />
              <View
                style={[styles.corner, styles.cornerBottomLeft, {borderColor: theme.primary}]}
              />
              <View
                style={[styles.corner, styles.cornerBottomRight, {borderColor: theme.primary}]}
              />

              {/* Animated scan line */}
              {!scanned && (
                <Animated.View
                  style={[
                    styles.scanLine,
                    {
                      backgroundColor: theme.primary,
                      transform: [{translateY: scanLineTranslateY}],
                    },
                  ]}
                />
              )}
            </View>
            <View style={[styles.overlaySide, styles.overlayDark]} />
          </View>
          <View style={[styles.overlayBottom, styles.overlayDark]} />
        </View>
      </View>

      {/* Bottom instructions */}
      <View style={[styles.bottomPanel, {backgroundColor: theme.background}]}>
        <Text style={[styles.instructionsTitle, {color: theme.text}]}>Scan any Steem QR code</Text>
        <View style={styles.supportedTypes}>
          <View style={styles.typeRow}>
            <Ionicons name="flash-outline" size={16} color={theme.primary} />
            <Text style={[styles.typeText, {color: theme.textSecondary}]}>
              Deep links (transfer, vote, delegate...)
            </Text>
          </View>
          <View style={styles.typeRow}>
            <Ionicons name="person-add-outline" size={16} color={theme.primary} />
            <Text style={[styles.typeText, {color: theme.textSecondary}]}>
              Account import from extension
            </Text>
          </View>
          <View style={styles.typeRow}>
            <Ionicons name="globe-outline" size={16} color={theme.primary} />
            <Text style={[styles.typeText, {color: theme.textSecondary}]}>
              Web links → in-app browser
            </Text>
          </View>
        </View>

        {scanned && lastScannedType === 'unknown' && (
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[styles.retryButton, {backgroundColor: theme.primary}]}
            onPress={() => {
              setScanned(false);
              setLastScannedData(null);
            }}>
            <Ionicons name="refresh-outline" size={20} color="#fff" />
            <Text style={styles.retryText}>Unrecognized QR — Tap to Retry</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  message: {
    fontSize: 16,
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
  },
  overlayDark: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  overlayTop: {
    flex: 1,
  },
  overlayMiddle: {
    flexDirection: 'row',
  },
  overlaySide: {
    flex: 1,
  },
  overlayBottom: {
    flex: 1,
  },
  scanArea: {
    width: SCAN_SIZE,
    height: SCAN_SIZE,
    position: 'relative',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 12,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 12,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 12,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 12,
  },
  scanLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 1,
    opacity: 0.8,
  },
  bottomPanel: {
    padding: 20,
    paddingBottom: 32,
  },
  instructionsTitle: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  supportedTypes: {
    gap: 8,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  typeText: {
    fontSize: 13,
    fontWeight: '400',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  permissionIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  permissionMessage: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  permissionButton: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default UniversalScannerScreen;
