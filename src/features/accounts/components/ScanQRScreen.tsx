import {useNetwork} from '@/shared/context/NetworkContext';
/**
 * Scan QR Screen
 *
 * Import account via QR code scanning.
 */

import React, {useState, useEffect, useCallback, useRef} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Dimensions, Linking} from 'react-native';
import {
  useNavigation,
  useRoute,
  useFocusEffect,
  NavigationProp,
  RouteProp,
} from '@react-navigation/native';
import {CameraView, useCameraPermissions} from 'expo-camera';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {useDialog} from '@/shared/context/dialog.context';
import {useAppDispatch} from '@/shared/hooks/redux';
import {importAccountFromPayload} from '@/features/accounts/utils/accountImport.utils';
import {MainStackParamList} from '@/navigators/types';

const {width} = Dimensions.get('window');
const SCAN_SIZE = width * 0.7;

const ScanQRScreen: React.FC = () => {
  const {theme} = useTheme();
  const {isConnected} = useNetwork();
  const {showConfirm} = useDialog();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NavigationProp<Record<string, unknown>>>();
  const route = useRoute<RouteProp<MainStackParamList, 'ScanQR'>>();
  const onScan = route.params?.onScan;

  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  // Ask for camera access once. Depending on `permission` here re-fired the request after
  // every denial, burning Android's "ask again" quota in an infinite loop.
  const hasRequestedPermission = useRef(false);
  useEffect(() => {
    if (
      permission &&
      !permission.granted &&
      permission.canAskAgain &&
      !hasRequestedPermission.current
    ) {
      hasRequestedPermission.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission]);

  useFocusEffect(
    useCallback(() => {
      setScanned(false);
    }, []),
  );

  const handleBarCodeScanned = async ({type: _type, data}: {type: string; data: string}) => {
    if (scanned || !data || typeof data !== 'string') {
      return;
    }
    setScanned(true);

    const trimmed = data.trim();
    if (onScan) {
      onScan(trimmed);
      navigation.goBack();
      return;
    }

    const imported = await importAccountFromPayload({
      rawPayload: trimmed,
      isConnected,
      showConfirm,
      dispatch,
      navigation,
      sourceLabel: 'QR code',
      invalidFormatTitle: 'Invalid QR Code',
      invalidFormatMessage: 'This QR code is not a valid Steem Keychain export.',
    });

    if (!imported) {
      setScanned(false);
    }
  };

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
            We need camera access to scan QR codes from Steem Keychain browser extension.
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
    <View style={[styles.container, {backgroundColor: theme.background}]}>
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
          onBarcodeScanned={
            scanned
              ? undefined
              : result => {
                  void handleBarCodeScanned(result);
                }
          }
        />
        {/* Overlay */}
        <View style={[StyleSheet.absoluteFillObject, styles.overlay]} pointerEvents="box-none">
          <View style={[styles.overlayTop, styles.overlayDark]} />
          <View style={styles.overlayMiddle}>
            <View style={[styles.overlaySide, styles.overlayDark]} />
            <View style={styles.scanArea}>
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
            </View>
            <View style={[styles.overlaySide, styles.overlayDark]} />
          </View>
          <View style={[styles.overlayBottom, styles.overlayDark]} />
        </View>
      </View>

      <View style={[styles.instructions, {backgroundColor: theme.background}]}>
        <Text style={[styles.instructionsText, {color: theme.text}]}>
          Scan the QR code from Steem Keychain browser extension
        </Text>
        <Text style={[styles.instructionsSubtext, {color: theme.textSecondary}]}>
          In the extension, go to Settings → Export Account → Show QR
        </Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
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
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#FFFFFF',
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  instructions: {
    padding: 24,
    alignItems: 'center',
  },
  instructionsText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  instructionsSubtext: {
    fontSize: 14,
    textAlign: 'center',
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

export default ScanQRScreen;
