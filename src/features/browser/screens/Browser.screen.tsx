/**
 * Browser Screen
 *
 * Main screen component for the in-app browser.
 * Wraps the Browser component and handles navigation.
 */

import React, {useCallback} from 'react';
import {StyleSheet, View} from 'react-native';
import {NavigationProp, useNavigation} from '@react-navigation/native';
import SafeScreen from '@/shared/components/SafeScreen';
import Browser from '@/features/browser/components/Browser';
import TabManagement from '@/features/browser/components/TabManagement';

interface Props {
  route?: {
    params?: {
      url?: string;
    };
  };
}

const BrowserScreen: React.FC<Props> = ({route}) => {
  const navigation = useNavigation<NavigationProp<{Browser: {url?: string}}>>();
  const initialUrl = route?.params?.url;

  const handleInitialUrlConsumed = useCallback(() => {
    navigation.setParams({url: undefined});
  }, [navigation]);

  return (
    <SafeScreen edges={['top', 'bottom']}>
      <View style={styles.container}>
        <Browser initialUrl={initialUrl} onInitialUrlConsumed={handleInitialUrlConsumed} />
        <TabManagement />
      </View>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default BrowserScreen;
