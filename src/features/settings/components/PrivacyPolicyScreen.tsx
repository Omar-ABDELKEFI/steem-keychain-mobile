import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTheme} from '@/shared/context/theme.context';
import {SafeAreaView} from 'react-native-safe-area-context';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';

const PrivacyPolicyScreen: React.FC = () => {
  const navigation = useNavigation();
  const {theme} = useTheme();

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['bottom']}>
      <Header
        title="Privacy Policy"
        showBack
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        <Text variant="h3" style={[styles.title, {color: theme.text}]}>
          Privacy Policy
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          Effective date: May 2026 • Last updated: November 2026
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          1. Your Keys, Your Control
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          Steem Keychain Mobile is a non-custodial wallet. Your private keys are encrypted and
          stored securely on your device using authenticated encryption (PBKDF2-SHA256 key
          derivation, AES-256-CBC encryption, and HMAC-SHA256 integrity verification) backed by
          native Keychain/Keystore hardware security. We never transmit your keys to our servers or
          any third-party services.
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          2. Network Requests & External Services
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          We collect absolutely zero personal analytics or tracking data. Your private keys never
          leave your device. To display balances, transaction history, market prices, avatars, and
          optional push notifications, the app communicates directly with public Steem RPC nodes,
          SteemWorld SDS, public cryptocurrency price feeds, image CDNs, and (when opted in) the
          configured Expo notification service.
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          3. Trusted Operations
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          When you use the "Don't ask again" feature for a dApp, your preferences are saved locally
          on your device in an encrypted format. You can review and clear these preferences at any
          time from the Settings menu.
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          4. Contact Us
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          If you have any questions about this Privacy Policy, please email omarleoni20004@gmail.com
          or visit https://keychain.steemhub.tech/privacy.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    marginBottom: 8,
  },
  heading: {
    marginTop: 24,
    marginBottom: 12,
  },
  paragraph: {
    lineHeight: 22,
  },
});

export default PrivacyPolicyScreen;
