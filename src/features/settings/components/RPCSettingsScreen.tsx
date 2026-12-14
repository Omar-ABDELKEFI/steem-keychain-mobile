/**
 * RPC Settings Screen
 *
 * Configure Steem RPC node settings.
 */

import React, {useState} from 'react';
import {StyleSheet, Alert} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {setPreferences} from '@/features/settings/store/preferences.actions';
import {SET_RPC} from '@/features/settings/store/settings.reducer';
import {SteemClient} from '@/services/steem/SteemClient';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Input from '@/shared/components/Input';
import Button from '@/shared/components/Button';
import Card from '@/shared/components/Card';
import {KeyboardAwareScreen} from '@/shared/components';

import {STEEM_RPC_NODES} from '@/config/endpoints';

const DEFAULT_NODES = [
  {name: 'Steemit', url: STEEM_RPC_NODES[0]},
  {name: 'Moecki', url: STEEM_RPC_NODES[1]},
  {name: 'Justyy', url: STEEM_RPC_NODES[2]},
];

const RPCSettingsScreen: React.FC = () => {
  const navigation = useNavigation();
  const {theme} = useTheme();
  const dispatch = useAppDispatch();
  const preferences = useAppSelector(state => state.preferences);

  const [customRpc, setCustomRpc] = useState(preferences?.rpcNode || DEFAULT_NODES[0].url);
  const [testing, setTesting] = useState(false);

  const applyRpcNode = (url: string) => {
    const trimmed = url.trim();
    dispatch(setPreferences({rpcNode: trimmed}));
    dispatch({type: SET_RPC, payload: {rpc: {uri: trimmed}}});
    SteemClient.getInstance().setRpcNode(trimmed);
  };

  const handleSelectNode = (url: string) => {
    setCustomRpc(url);
    applyRpcNode(url);
    Alert.alert('Success', 'RPC node updated');
  };

  const handleTestNode = async () => {
    const trimmed = customRpc.trim();
    if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) {
      Alert.alert('Error', 'Please enter a valid HTTP or HTTPS RPC node URL');
      return;
    }

    setTesting(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 10000);

    try {
      const response = await fetch(trimmed, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'condenser_api.get_dynamic_global_properties',
          params: [],
          id: 1,
        }),
        signal: controller.signal as unknown as RequestInit['signal'],
      });
      if (!response.ok) {
        Alert.alert('Error', `Node returned HTTP ${String(response.status)}`);
        return;
      }
      const data = (await response.json()) as {result?: unknown; error?: unknown};
      if (data.result) {
        applyRpcNode(trimmed);
        Alert.alert('Success', 'RPC node is working!');
      } else {
        Alert.alert('Error', 'Invalid response from node');
      }
    } catch {
      Alert.alert('Error', 'Failed to connect to node');
    } finally {
      clearTimeout(timeoutId);
      setTesting(false);
    }
  };

  return (
    <KeyboardAwareScreen
      header={
        <Header
          title="RPC Settings"
          showBack
          includeSafeArea={false}
          onBack={() => {
            navigation.goBack();
          }}
        />
      }
      includeBottom={true}>
      {/* Current Node */}
      <Text variant="label" color="textSecondary" style={styles.sectionTitle}>
        CURRENT NODE
      </Text>
      <Card variant="outlined" style={styles.currentNode}>
        <Text variant="body" style={{color: theme.text}}>
          {preferences?.rpcNode || DEFAULT_NODES[0].url}
        </Text>
      </Card>

      {/* Default Nodes */}
      <Text variant="label" color="textSecondary" style={styles.sectionTitle}>
        SELECT NODE
      </Text>
      {DEFAULT_NODES.map(node => {
        const isSelected = preferences?.rpcNode === node.url;
        return (
          <Card
            key={node.url}
            variant="outlined"
            style={{
              ...styles.nodeCard,
              ...(isSelected ? {borderColor: theme.primary, borderWidth: 2} : {}),
            }}
            onPress={() => {
              handleSelectNode(node.url);
            }}>
            <Text variant="body" weight="semiBold">
              {node.name}
            </Text>
            <Text variant="caption" color="textSecondary">
              {node.url}
            </Text>
          </Card>
        );
      })}

      {/* Custom Node */}
      <Text variant="label" color="textSecondary" style={styles.sectionTitle}>
        CUSTOM NODE
      </Text>
      <Input
        placeholder="https://custom.node.com"
        value={customRpc}
        onChangeText={setCustomRpc}
        autoCapitalize="none"
        autoCorrect={false}
        size="lg"
      />
      <Button
        title={testing ? 'Testing...' : 'Test & Save'}
        onPress={() => {
          void handleTestNode();
        }}
        disabled={testing || !customRpc}
        style={styles.testButton}
        size="lg"
      />
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  sectionTitle: {
    marginTop: 16,
    marginBottom: 8,
  },
  currentNode: {
    padding: 16,
    marginBottom: 8,
  },
  nodeCard: {
    padding: 16,
    marginBottom: 8,
  },
  testButton: {
    marginTop: 16,
  },
});

export default RPCSettingsScreen;
