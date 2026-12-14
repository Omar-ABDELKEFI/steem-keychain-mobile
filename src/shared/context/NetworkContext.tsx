import React, {createContext, useContext, useEffect, useState} from 'react';
import NetInfo, {NetInfoState} from '@react-native-community/netinfo';

interface NetworkContextValue {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  connectionType: string;
}

const NetworkContext = createContext<NetworkContextValue>({
  isConnected: true,
  isInternetReachable: true,
  connectionType: 'unknown',
});

export const NetworkProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [state, setState] = useState<NetworkContextValue>({
    isConnected: true,
    isInternetReachable: true,
    connectionType: 'unknown',
  });

  useEffect(() => {
    if (process.env.EXPO_PUBLIC_DETOX === '1') {
      NetInfo.configure({
        reachabilityTest: () => Promise.resolve(true),
        reachabilityLongTimeout: 60000 * 60,
        reachabilityShortTimeout: 60000 * 60,
      });
      return; // Always true in Detox
    }
    const unsubscribe = NetInfo.addEventListener((netState: NetInfoState) => {
      setState({
        isConnected: netState.isConnected ?? false,
        isInternetReachable: netState.isInternetReachable,
        connectionType: netState.type,
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return <NetworkContext.Provider value={state}>{children}</NetworkContext.Provider>;
};

export const useNetwork = () => useContext(NetworkContext);
