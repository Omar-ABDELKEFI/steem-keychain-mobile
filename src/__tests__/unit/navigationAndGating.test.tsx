import React from 'react';
import {CommonActions, NavigationContainerRef} from '@react-navigation/native';
import {FeatureFlags} from '@/config/featureFlags.config';
import FeatureGate from '@/shared/components/FeatureGate';
import {navigate, setNavigator} from '@/utils/navigation.utils';

interface SampleScreenProps {
  route?: {params?: {url?: string; account?: string}};
  navigation?: {navigate: jest.Mock};
  title?: string;
}

const SampleScreen: React.FC<SampleScreenProps> = () => null;

const withFeatureGate = <P extends object>(
  Component: React.ComponentType<P>,
  feature: FeatureFlags,
  featureName: string,
): React.FC<P> => {
  const WrappedComponent: React.FC<P> = (props: P) => (
    <FeatureGate feature={feature} featureName={featureName}>
      <Component {...props} />
    </FeatureGate>
  );
  WrappedComponent.displayName = `WithFeatureGate(${Component.displayName || Component.name || 'Component'})`;
  return WrappedComponent;
};

describe('Navigation and Feature Gate Prop Forwarding', () => {
  it('withFeatureGate wraps with FeatureGate and forwards all props and route params to the underlying screen', () => {
    const GatedScreen = withFeatureGate(SampleScreen, FeatureFlags.BROWSER_WEBVIEW, 'Browser');

    const mockNavigate = jest.fn();
    const props: SampleScreenProps = {
      title: 'Custom Browser Title',
      route: {params: {url: 'https://steempro.com'}},
      navigation: {navigate: mockNavigate},
    };

    const element = GatedScreen(props);

    expect(React.isValidElement(element)).toBe(true);
    if (!React.isValidElement(element)) {
      throw new Error('Expected element to be a valid ReactElement');
    }

    expect(element.type).toBe(FeatureGate);
    const elementProps = element.props as {
      feature: FeatureFlags;
      featureName: string;
      children: React.ReactElement<SampleScreenProps>;
    };
    expect(elementProps.feature).toBe(FeatureFlags.BROWSER_WEBVIEW);
    expect(elementProps.featureName).toBe('Browser');

    const child = elementProps.children;
    expect(React.isValidElement(child)).toBe(true);
    expect(child.type).toBe(SampleScreen);
    expect(child.props.title).toBe('Custom Browser Title');
    expect(child.props.route).toEqual({params: {url: 'https://steempro.com'}});
    expect(child.props.navigation).toEqual({navigate: mockNavigate});
  });

  it('sets displayName accurately on the wrapped HOC', () => {
    const Gated = withFeatureGate(SampleScreen, FeatureFlags.SEND_TRANSFER, 'Send Tokens');
    expect(Gated.displayName).toBe('WithFeatureGate(SampleScreen)');
  });
});

describe('Imperative Navigation Helper (navigation.utils)', () => {
  it('routes nested MainStack screens via Main -> MainStack when ModalScreen is active at root', () => {
    const dispatch = jest.fn();
    setNavigator({
      isReady: () => true,
      dispatch,
      getRootState: () => ({
        index: 1,
        routes: [{name: 'Main'}, {name: 'ModalScreen'}],
      }),
    } as unknown as NavigationContainerRef<ReactNavigation.RootParamList>);

    navigate('Browser', {url: 'http://localhost:3001/operations?op=powerUp'});

    expect(dispatch).toHaveBeenCalledWith(
      CommonActions.navigate(
        'Main',
        {
          screen: 'MainStack',
          params: {
            screen: 'Browser',
            params: {url: 'http://localhost:3001/operations?op=powerUp'},
          },
        },
        {pop: true},
      ),
    );
  });

  it('dispatches directly when Main is already active or navigating to a root route', () => {
    const dispatch = jest.fn();
    setNavigator({
      isReady: () => true,
      dispatch,
      getRootState: () => ({
        index: 0,
        routes: [{name: 'Main'}],
      }),
    } as unknown as NavigationContainerRef<ReactNavigation.RootParamList>);

    navigate('Browser', {url: 'https://steempro.com'});
    expect(dispatch).toHaveBeenLastCalledWith(
      CommonActions.navigate('Browser', {url: 'https://steempro.com'}),
    );

    setNavigator({
      isReady: () => true,
      dispatch,
      getRootState: () => ({
        index: 1,
        routes: [{name: 'Main'}, {name: 'ModalScreen'}],
      }),
    } as unknown as NavigationContainerRef<ReactNavigation.RootParamList>);

    navigate('ModalScreen', {name: 'RequestOperation'});
    expect(dispatch).toHaveBeenLastCalledWith(
      CommonActions.navigate('ModalScreen', {name: 'RequestOperation'}),
    );
  });

  it('falls back gracefully when mock navigator omits getRootState', () => {
    const dispatch = jest.fn();
    setNavigator({
      isReady: () => true,
      dispatch,
    } as unknown as NavigationContainerRef<ReactNavigation.RootParamList>);

    navigate('Browser', {url: 'https://example.com'});
    expect(dispatch).toHaveBeenCalledWith(
      CommonActions.navigate('Browser', {url: 'https://example.com'}),
    );
  });
});
