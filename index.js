import 'react-native-gesture-handler';
import './global';

import {registerRootComponent} from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {RootSiblingParent} from 'react-native-root-siblings';
import {SafeAreaProvider, initialWindowMetrics} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import SteemApp from './src/SteemApp';
import {persistor, store} from './src/store';

// Prevent auto-hide at module level - SteemApp will handle hiding
SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore errors - splash may have already been hidden
});

// Safety net: force-hide splash after 10 seconds to prevent infinite splash
setTimeout(() => {
  SplashScreen.hideAsync().catch(() => {});
}, 10000);

const Root = () => {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Provider store={store}>
        <RootSiblingParent>
          <PersistGate persistor={persistor}>
            <GestureHandlerRootView style={{flex: 1}}>
              <SteemApp />
            </GestureHandlerRootView>
          </PersistGate>
        </RootSiblingParent>
      </Provider>
    </SafeAreaProvider>
  );
};

registerRootComponent(Root);
