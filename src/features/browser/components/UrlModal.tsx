/**
 * URL Modal Component
 *
 * Full-screen modal for URL input with:
 * - Autocomplete from history and dApps
 * - Fuzzy search using Fuse.js
 * - Quick actions
 */

import React, {useState, useEffect, useRef, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Modal,
  Keyboard,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Fuse from 'fuse.js';
import {useTheme} from '@/shared/context/theme.context';
import {useSelector} from 'react-redux';
import {RootState} from '@/store/types';
import {Page} from '@/shared/types/actions.interfaces';
import {BROWSER_DAPPS, EXTERNAL_ENDPOINTS} from '@/config/endpoints';

interface Props {
  visible: boolean;
  initialUrl?: string;
  onClose: () => void;
  onNavigate: (url: string) => void;
}

interface SearchResult {
  type: 'history' | 'favorite' | 'dapp' | 'search';
  name: string;
  url: string;
  icon?: string;
}

/**
 * Popular Steem dApps for suggestions
 */
const STEEM_DAPPS: SearchResult[] = BROWSER_DAPPS.map(dapp => ({
  type: 'dapp',
  name: dapp.name,
  url: dapp.url,
}));

const UrlModal: React.FC<Props> = ({visible, initialUrl, onClose, onNavigate}) => {
  const {theme} = useTheme();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);
  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);

  const {history, favorites} = useSelector((state: RootState) => state.browser);

  // Convert history and favorites to search results
  const allItems = useMemo(() => {
    const items: SearchResult[] = [];

    // Add favorites
    favorites.forEach((fav: Page) => {
      items.push({
        type: 'favorite',
        name: fav.name || fav.url,
        url: fav.url,
        icon: fav.icon,
      });
    });

    // Add history (dedup with favorites)
    history.forEach((page: Page) => {
      if (!favorites.find((f: Page) => f.url === page.url)) {
        items.push({
          type: 'history',
          name: page.name || page.url,
          url: page.url,
          icon: page.icon,
        });
      }
    });

    // Add dApps
    STEEM_DAPPS.forEach(dapp => {
      if (!items.find(i => i.url === dapp.url)) {
        items.push(dapp);
      }
    });

    return items;
  }, [history, favorites]);

  // Fuse.js instance for fuzzy search
  const fuse = useMemo(() => {
    return new Fuse(allItems, {
      keys: ['name', 'url'],
      threshold: 0.4,
      includeScore: true,
      minMatchCharLength: 1,
    });
  }, [allItems]);

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setSearchText(initialUrl ?? '');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    } else {
      setSearchText('');
      setResults([]);
    }
  }, [visible, initialUrl]);

  // Search when text changes
  useEffect(() => {
    if (!searchText.trim()) {
      // Show recent when empty
      setResults(allItems.slice(0, 10));
      return;
    }

    const searchResults = fuse.search(searchText);
    const mappedResults = searchResults.slice(0, 10).map(r => r.item);

    // Add search suggestion if no exact match
    const hasExactMatch = mappedResults.some(r =>
      r.url.toLowerCase().includes(searchText.toLowerCase()),
    );
    if (!hasExactMatch && searchText.length > 2) {
      const searchPrefix = EXTERNAL_ENDPOINTS.googleSearch.endsWith('?q=')
        ? EXTERNAL_ENDPOINTS.googleSearch
        : `${EXTERNAL_ENDPOINTS.googleSearch}?q=`;
      mappedResults.push({
        type: 'search',
        name: `Search for "${searchText}"`,
        url: `${searchPrefix}${encodeURIComponent(searchText)}`,
      });
    }

    setResults(mappedResults);
  }, [searchText, fuse, allItems]);

  const handleSubmit = () => {
    let finalUrl = searchText.trim();

    if (!finalUrl) {
      return;
    }

    // Add protocol if missing
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      const authority = finalUrl.split('/')[0].toLowerCase();
      const authorityParts = authority.split(':');
      const host = authorityParts[0];
      const port = authorityParts[1];
      const hasValidPort =
        authorityParts.length <= 2 &&
        (port === undefined || (port.length > 0 && /^\d+$/.test(port)));
      const octets = host.split('.');
      const isIpv4 =
        octets.length === 4 && octets.every(o => /^\d{1,3}$/.test(o) && Number(o) <= 255);
      const isLocalOrIp =
        !finalUrl.includes(' ') && hasValidPort && (host === 'localhost' || isIpv4);
      if (isLocalOrIp) {
        finalUrl = `http://${finalUrl}`;
      } else if (finalUrl.includes('.') && !finalUrl.includes(' ')) {
        finalUrl = `https://${finalUrl}`;
      } else {
        const searchPrefix = EXTERNAL_ENDPOINTS.googleSearch.endsWith('?q=')
          ? EXTERNAL_ENDPOINTS.googleSearch
          : `${EXTERNAL_ENDPOINTS.googleSearch}?q=`;
        finalUrl = `${searchPrefix}${encodeURIComponent(finalUrl)}`;
      }
    }

    Keyboard.dismiss();
    onNavigate(finalUrl);
    onClose();
  };

  const handleSelect = (item: SearchResult) => {
    Keyboard.dismiss();
    onNavigate(item.url);
    onClose();
  };

  const getDisplayUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return url;
    }
  };

  const getIcon = (item: SearchResult): keyof typeof Ionicons.glyphMap => {
    switch (item.type) {
      case 'favorite':
        return 'star';
      case 'history':
        return 'time-outline';
      case 'dapp':
        return 'apps-outline';
      case 'search':
        return 'search-outline';
      default:
        return 'globe-outline';
    }
  };

  const getIconColor = (item: SearchResult): string => {
    switch (item.type) {
      case 'favorite':
        return theme.primary;
      case 'history':
        return theme.textSecondary;
      case 'dapp':
        return theme.primary;
      case 'search':
        return theme.textSecondary;
      default:
        return theme.textSecondary;
    }
  };

  const renderItem = ({item}: {item: SearchResult}) => (
    <TouchableOpacity
      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
      accessibilityRole="button"
      style={[styles.resultItem, {backgroundColor: theme.surface}]}
      onPress={() => {
        handleSelect(item);
      }}
      activeOpacity={0.7}>
      <View style={[styles.resultIcon, {backgroundColor: theme.background}]}>
        <Ionicons name={getIcon(item)} size={18} color={getIconColor(item)} />
      </View>
      <View style={styles.resultInfo}>
        <Text style={[styles.resultName, {color: theme.text}]} numberOfLines={1}>
          {item.name}
        </Text>
        {item.type !== 'search' && (
          <Text style={[styles.resultUrl, {color: theme.textSecondary}]} numberOfLines={1}>
            {getDisplayUrl(item.url)}
          </Text>
        )}
      </View>
      <Ionicons name="arrow-forward" size={18} color={theme.textTertiary} />
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.background,
            paddingTop: insets.top,
          },
        ]}>
        {/* Header */}
        <View style={[styles.header, {borderBottomColor: theme.border}]}>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            onPress={onClose}
            style={styles.closeButton}>
            <Ionicons name="close" size={24} color={theme.text} />
          </TouchableOpacity>

          <View style={[styles.searchBar, {backgroundColor: theme.surface}]}>
            <Ionicons name="search" size={18} color={theme.textSecondary} />
            <TextInput
              ref={inputRef}
              style={[styles.searchInput, {color: theme.text}]}
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={handleSubmit}
              placeholder="Search or enter URL"
              placeholderTextColor={theme.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              selectTextOnFocus
            />
            {searchText.length > 0 && (
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                onPress={() => {
                  setSearchText('');
                }}>
                <Ionicons name="close-circle" size={18} color={theme.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            onPress={handleSubmit}
            style={styles.goButton}>
            <Text style={[styles.goButtonText, {color: theme.primary}]}>Go</Text>
          </TouchableOpacity>
        </View>

        {/* Results */}
        <FlatList
          initialNumToRender={15}
          windowSize={5}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={true}

          data={results}
          renderItem={renderItem}
          keyExtractor={(item, index) => `${item.url}-${String(index)}`}
          contentContainerStyle={styles.resultsList}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            searchText.length === 0 ? (
              <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
                Recent & Suggestions
              </Text>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, {color: theme.textSecondary}]}>No results found</Text>
            </View>
          }
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    paddingVertical: 0,
  },
  goButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  goButtonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  resultsList: {
    padding: 16,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    marginBottom: 12,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  resultIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultInfo: {
    flex: 1,
  },
  resultName: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  resultUrl: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
});

export default UrlModal;
