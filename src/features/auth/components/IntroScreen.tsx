/**
 * Intro Screen
 *
 * Welcome screen for first-time users.
 */

import React, {useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  useWindowDimensions,
  Alert,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {Ionicons} from '@expo/vector-icons';
import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import {AuthStackParamList} from '@/navigators/types';
import {LogoStacked} from '@/assets/brand';

type IntroNavigationProp = StackNavigationProp<AuthStackParamList, 'Intro'>;

const IntroScreen: React.FC = () => {
  const {theme} = useTheme();
  const navigation = useNavigation<IntroNavigationProp>();
  const {width: screenWidth} = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Responsive logo size - logo is 3520x1216 (aspect ratio ~2.89)
  const logoSize = useMemo(() => {
    // Use 80% of screen width for the logo
    const width = Math.min(screenWidth * 0.8, 320);
    const aspectRatio = 3520 / 1216; // ~2.89
    return {
      width,
      height: width / aspectRatio,
    };
  }, [screenWidth]);

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: theme.background}]}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Image
            source={LogoStacked}
            style={[styles.logo, {width: logoSize.width, height: logoSize.height}]}
            resizeMode="contain"
          />
        </View>

        <Text style={[styles.subtitle, {color: theme.textSecondary}]}>
          Your secure gateway to the Steem blockchain
        </Text>

        <View style={styles.features}>
          <FeatureItem
            icon="shield-checkmark-outline"
            title="Secure Storage"
            description="Your keys are encrypted and never leave your device"
            theme={theme}
          />
          <FeatureItem
            icon="flash-outline"
            title="Fast Transactions"
            description="Send STEEM, SBD, and power up instantly"
            theme={theme}
          />
          <FeatureItem
            icon="checkbox-outline"
            title="Governance"
            description="Vote for witnesses and proposals"
            theme={theme}
          />
        </View>
      </View>

      <View style={[styles.footer, {paddingBottom: Math.max(insets.bottom, 24) + 12}]}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, {backgroundColor: theme.primary}]}
          onPress={() => {
            navigation.navigate('Signup');
          }}>
          <Text style={styles.buttonText}>Get Started</Text>
        </TouchableOpacity>

        <Text style={[styles.footerText, {color: theme.textSecondary}]}>
          By continuing, you agree to our{' '}
          <Text
            style={{color: theme.primary, fontWeight: '600'}}
            onPress={() => {
              Alert.alert(
                'Terms of Service',
                'Steem Keychain Mobile is a non-custodial wallet provided "as is". You are solely responsible for securing your master password and private keys. All blockchain transactions are irreversible.',
              );
            }}>
            Terms of Service
          </Text>{' '}
          and{' '}
          <Text
            style={{color: theme.primary, fontWeight: '600'}}
            onPress={() => {
              Alert.alert(
                'Privacy Policy',
                'Your private keys are encrypted locally on your device using PBKDF2-SHA256 + AES-256-CBC + HMAC-SHA256 and never leave your device. Zero personal analytics or tracking data is collected.',
              );
            }}>
            Privacy Policy
          </Text>
        </Text>
      </View>
    </SafeAreaView>
  );
};

interface FeatureItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  theme: ThemeColors;
}

const FeatureItem: React.FC<FeatureItemProps> = ({icon, title, description, theme}) => (
  <View style={styles.featureItem}>
    <View style={[styles.featureIconContainer, {backgroundColor: theme.accentMuted}]}>
      <Ionicons name={icon} size={24} color={theme.primary} />
    </View>
    <View style={styles.featureContent}>
      <Text style={[styles.featureTitle, {color: theme.text}]}>{title}</Text>
      <Text style={[styles.featureDescription, {color: theme.textSecondary}]}>{description}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    // Base size - will be overridden by dynamic style
    width: 180,
    height: 216,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 17,
    textAlign: 'center',
    marginBottom: 48,
    lineHeight: 24,
  },
  features: {
    gap: 22,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  featureIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  featureContent: {
    flex: 1,
    paddingTop: 2,
  },
  featureTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 5,
    letterSpacing: -0.25,
  },
  featureDescription: {
    fontSize: 15,
    lineHeight: 22,
  },
  footer: {
    padding: 24,
    paddingBottom: 24, // Base padding, will be overridden by dynamic style
  },
  button: {
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.25,
  },
  footerText: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 18,
  },
});

export default IntroScreen;
