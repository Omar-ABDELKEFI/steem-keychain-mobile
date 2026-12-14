import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTheme} from '@/shared/context/theme.context';
import {SafeAreaView} from 'react-native-safe-area-context';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';

const TermsOfServiceScreen: React.FC = () => {
  const navigation = useNavigation();
  const {theme} = useTheme();

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['bottom']}>
      <Header
        title="Terms of Service"
        showBack
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        <Text variant="h3" style={[styles.title, {color: theme.text}]}>
          Terms of Service
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          Last updated: November 2026
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          1. Acceptance of Terms
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          By downloading, installing, or using Steem Keychain Mobile, you agree to be bound by these
          Terms of Service. If you do not agree to these terms, do not use the application.
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          2. No Liability
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          Steem Keychain Mobile is provided "as is" and "as available" without any warranties. The
          developers of this application are not responsible for any lost funds, forgotten
          passwords, or unauthorized access to your device. You are solely responsible for securing
          your master password and your private keys.
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          3. Blockchain Interaction
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          All transactions broadcast through this application are permanent and irreversible on the
          Steem blockchain. We cannot undo, refund, or alter any transactions once they have been
          submitted. Always double-check usernames, amounts, and operations before confirming them.
        </Text>

        <Text variant="h4" style={[styles.heading, {color: theme.text}]}>
          4. Updates and Contact
        </Text>
        <Text variant="body" color="textSecondary" style={styles.paragraph}>
          We reserve the right to modify these Terms of Service at any time. Continued use of the
          application after changes implies acceptance of the new terms. Questions may be directed
          to omarleoni20004@gmail.com or https://keychain.steemhub.tech/terms.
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

export default TermsOfServiceScreen;
