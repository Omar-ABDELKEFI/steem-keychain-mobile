/**
 * Navigation Utilities
 *
 * Provides imperative navigation methods for use outside React components.
 */

import {CommonActions, NavigationContainerRef} from '@react-navigation/native';

export let navigator: NavigationContainerRef<ReactNavigation.RootParamList> | null = null;

export const setNavigator = (nav: NavigationContainerRef<ReactNavigation.RootParamList>) => {
  navigator = nav;
};

const ROOT_ROUTES = new Set(['Auth', 'Main', 'ModalScreen']);

export const navigate = (name: string, params?: object) => {
  if (navigator && 'isReady' in navigator && navigator.isReady()) {
    const rootState = navigator.getRootState?.();
    const activeRootRoute =
      rootState && typeof rootState.index === 'number'
        ? rootState.routes?.[rootState.index]?.name
        : undefined;

    if (!ROOT_ROUTES.has(name) && activeRootRoute === 'ModalScreen') {
      navigator.dispatch(
        CommonActions.navigate(
          'Main',
          {
            screen: 'MainStack',
            params: {
              screen: name,
              params,
            },
          },
          {pop: true},
        ),
      );
      return;
    }

    navigator.dispatch(CommonActions.navigate(name, params));
  }
};

export const goBack = () => {
  if (navigator && 'isReady' in navigator && navigator.isReady() && navigator.canGoBack()) {
    navigator.goBack();
  }
};

export const goBackAndNavigate = (name: string, params?: object) => {
  goBack();
  navigate(name, params);
};

export const resetStackAndNavigate = (name: string) => {
  if (navigator && 'isReady' in navigator && navigator.isReady()) {
    navigator.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Main',
            params: {screen: name},
          },
        ],
      }),
    );
  }
};

// Screen options
export const headerTransparent = {
  position: 'absolute' as const,
  backgroundColor: 'transparent',
  zIndex: 100,
  top: 0,
  left: 0,
  right: 0,
};

export const noHeader = {headerShown: false};

// iOS-style horizontal back-swipe gesture options
export const iosHorizontalSwipeBack = {
  gestureEnabled: true,
  gestureDirection: 'horizontal' as const,
  gestureResponseDistance: 50,
};
