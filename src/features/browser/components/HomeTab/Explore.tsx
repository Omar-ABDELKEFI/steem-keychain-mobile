/**
 * Explore Component
 *
 * Displays Steem ecosystem dApps with real favicons.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ImageSourcePropType,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {BROWSER_DAPPS} from '@/config/endpoints';

import SteemitIcon from '../../../../assets/images/dapps/steemit.png';
import SteemworldIcon from '../../../../assets/images/dapps/steemworld.png';

interface DApp {
  name: string;
  url: string;
  icon?: ImageSourcePropType;
  description: string;
}

interface Props {
  onNavigate: (url: string) => void;
}

const DAPP_METADATA: Record<string, {icon?: ImageSourcePropType; description: string}> = {
  Steemit: {icon: SteemitIcon, description: 'Original Steem frontend'},
  SteemWorld: {icon: SteemworldIcon, description: 'Account explorer & analytics'},
  SteemPro: {description: 'Modern Steem web frontend'},
  Nutbox: {description: 'DeFi & staking communities on Steem'},
  'Boylikegirl.club': {description: 'Community & social dApp'},
  'Steem.chat': {description: 'Community chat platform'},
};

/**
 * Validated Steem ecosystem dApps backed by BROWSER_DAPPS
 */
const STEEM_DAPPS: DApp[] = BROWSER_DAPPS.filter(d => /^https?:\/\//i.test(d.url)).map(dapp => {
  const meta = Reflect.get(DAPP_METADATA, dapp.name);
  return {
    name: dapp.name,
    url: dapp.url,
    icon: meta?.icon,
    description: meta?.description ?? dapp.url,
  };
});

const Explore: React.FC<Props> = ({onNavigate}) => {
  const {theme} = useTheme();

  const renderDAppCard = (dapp: DApp) => (
    <TouchableOpacity
      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
      accessibilityRole="button"
      key={dapp.url}
      style={[styles.dappCard, {backgroundColor: theme.surface}]}
      onPress={() => {
        if (dapp.url) {
          onNavigate(dapp.url);
        }
      }}
      activeOpacity={0.7}>
      <View style={[styles.dappIcon, {backgroundColor: theme.background}]}>
        {dapp.icon ? (
          <Image source={dapp.icon} style={styles.dappIconImage} />
        ) : (
          <Ionicons name="globe-outline" size={24} color={theme.primary} />
        )}
      </View>
      <View style={styles.dappInfo}>
        <Text style={[styles.dappName, {color: theme.text}]} numberOfLines={1}>
          {dapp.name}
        </Text>
        <Text style={[styles.dappDescription, {color: theme.textSecondary}]} numberOfLines={1}>
          {dapp.description}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <Text style={[styles.sectionTitle, {color: theme.text}]}>Steem dApps</Text>
      <View style={styles.dappsList}>{STEEM_DAPPS.map(renderDAppCard)}</View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    marginBottom: 16,
  },
  dappsList: {
    gap: 12,
  },
  dappCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 14,
  },
  dappIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dappIconImage: {
    width: 32,
    height: 32,
    borderRadius: 6,
  },
  dappInfo: {
    flex: 1,
    gap: 2,
  },
  dappName: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
  },
  dappDescription: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
});

export default Explore;
