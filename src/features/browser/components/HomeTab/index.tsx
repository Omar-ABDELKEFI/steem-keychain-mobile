/**
 * HomeTab Component
 *
 * Browser home screen with tabbed navigation for:
 * - Explore: Popular Steem dApps
 * - Recent: Browsing history
 * - Favorites: Saved pages
 */

import React from 'react';
import {View, Text, StyleSheet, Image} from 'react-native';
import {useSelector, useDispatch} from 'react-redux';
import {useTheme} from '@/shared/context/theme.context';
import {RootState} from '@/store/types';
import {
  clearHistory,
  removeFromHistory,
  removeFavorite,
  setFavorites,
} from '@/features/browser/store/browser.actions';
import {Page} from '@/shared/types/actions.interfaces';
import ScreenToggle from '@/shared/components/ScreenToggle';
import Explore from './Explore';
import History from './History';
import Favorites from './Favorites';
import {MonogramIcon} from 'src/assets/brand';

interface Props {
  onNavigate: (url: string) => void;
}

const HomeTab: React.FC<Props> = ({onNavigate}) => {
  const {theme} = useTheme();
  const dispatch = useDispatch();
  const {history, favorites} = useSelector((state: RootState) => state.browser);

  const handleClearHistory = () => {
    dispatch(clearHistory());
  };

  const handleRemoveFromHistory = (url: string) => {
    dispatch(removeFromHistory(url));
  };

  const handleRemoveFavorite = (url: string) => {
    dispatch(removeFavorite(url));
  };

  const handleUpdateFavorites = (newFavorites: Page[]) => {
    dispatch(setFavorites(newFavorites));
  };

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      {/* Header */}
      <View style={styles.header}>
        <Image source={MonogramIcon} style={styles.logo} resizeMode="contain" />
        <View style={styles.headerText}>
          <Text style={[styles.title, {color: theme.text}]}>Steem Browser</Text>
          <Text style={[styles.subtitle, {color: theme.textSecondary}]}>
            Explore dApps with your Keychain
          </Text>
        </View>
      </View>

      {/* Tabbed Content */}
      <ScreenToggle
        menu={['Explore', 'Recent', 'Favorites']}
        components={[
          <Explore key="explore" onNavigate={onNavigate} />,
          <History
            key="history"
            history={history}
            onNavigate={onNavigate}
            onRemoveFromHistory={handleRemoveFromHistory}
            onClearHistory={handleClearHistory}
          />,
          <Favorites
            key="favorites"
            favorites={favorites}
            onNavigate={onNavigate}
            onRemoveFavorite={handleRemoveFavorite}
            onUpdateFavorites={handleUpdateFavorites}
          />,
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 12,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
  },
  subtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 2,
  },
});

export default HomeTab;
