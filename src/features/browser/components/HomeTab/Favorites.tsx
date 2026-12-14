/**
 * Favorites Component
 *
 * Displays favorite pages with drag-to-reorder and swipe-to-delete.
 */

import React, {useCallback} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import DraggableFlatList, {
  DragEndParams,
  RenderItemParams,
  ScaleDecorator,
} from 'react-native-draggable-flatlist';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {useTheme} from '@/shared/context/theme.context';
import {Page} from '@/shared/types/actions.interfaces';
import Animated from 'react-native-reanimated';

interface Props {
  favorites: Page[];
  onNavigate: (url: string) => void;
  onRemoveFavorite: (url: string) => void;
  onUpdateFavorites: (favorites: Page[]) => void;
}

const Favorites: React.FC<Props> = ({
  favorites,
  onNavigate,
  onRemoveFavorite,
  onUpdateFavorites,
}) => {
  const {theme} = useTheme();

  const getDisplayUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return url;
    }
  };

  const handleDragEnd = ({data}: DragEndParams<Page>) => {
    onUpdateFavorites(data);
  };

  const renderItem = useCallback(
    ({item, drag, isActive}: RenderItemParams<Page>) => {
      return (
        <ScaleDecorator>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            activeOpacity={0.7}
            onLongPress={drag}
            onPress={() => {
              onNavigate(item.url);
            }}
            disabled={isActive}
            style={[
              styles.itemContainer,
              {
                backgroundColor: theme.surface,
                opacity: isActive ? 0.9 : 1,
                transform: [{scale: isActive ? 1.02 : 1}],
              },
            ]}>
            {/* Drag Handle */}
            <View style={styles.dragHandle}>
              <Ionicons name="reorder-three" size={20} color={theme.textTertiary} />
            </View>

            {/* Icon */}
            <View style={[styles.iconContainer, {backgroundColor: theme.background}]}>
              {item.icon ? (
                <Animated.Image
                  source={{uri: item.icon}}
                  style={styles.favicon}
                  resizeMode="contain"
                />
              ) : (
                <Ionicons name="star" size={20} color={theme.primary} />
              )}
            </View>

            {/* Info */}
            <View style={styles.itemInfo}>
              <Text style={[styles.itemName, {color: theme.text}]} numberOfLines={1}>
                {item.name || getDisplayUrl(item.url)}
              </Text>
              <Text style={[styles.itemUrl, {color: theme.textSecondary}]} numberOfLines={1}>
                {getDisplayUrl(item.url)}
              </Text>
            </View>

            {/* Delete Button */}
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[styles.deleteButton, {backgroundColor: theme.background}]}
              onPress={() => {
                onRemoveFavorite(item.url);
              }}>
              <Ionicons name="close" size={16} color={theme.textSecondary} />
            </TouchableOpacity>
          </TouchableOpacity>
        </ScaleDecorator>
      );
    },
    [theme, onNavigate, onRemoveFavorite],
  );

  const keyExtractor = useCallback((item: Page) => item.url, []);

  if (favorites.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="star-outline" size={48} color={theme.textTertiary} />
        <Text style={[styles.emptyText, {color: theme.textSecondary}]}>No favorites yet</Text>
        <Text style={[styles.emptySubtext, {color: theme.textTertiary}]}>
          Tap the heart icon to save pages
        </Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      {/* Tip */}
      <Text style={[styles.tipText, {color: theme.textTertiary}]}>
        Long press and drag to reorder
      </Text>

      {/* Favorites List */}
      <DraggableFlatList
        data={favorites}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        onDragEnd={handleDragEnd}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tipText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 10,
  },
  dragHandle: {
    padding: 4,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favicon: {
    width: 24,
    height: 24,
    borderRadius: 4,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    marginBottom: 2,
  },
  itemUrl: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },
  deleteButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    marginTop: 16,
  },
  emptySubtext: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 4,
  },
});

export default Favorites;
