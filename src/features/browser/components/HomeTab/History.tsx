/**
 * History Component
 *
 * Displays browser history with swipe-to-delete and clear all functionality.
 */

import * as Worklets from 'react-native-worklets';
const runOnJS = (Worklets as {runOnJS: <T>(fn: T) => T}).runOnJS;
import React, {useCallback} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, FlatList, Alert} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import Animated, {useSharedValue, useAnimatedStyle, withSpring} from 'react-native-reanimated';
import {Gesture, GestureDetector, GestureHandlerRootView} from 'react-native-gesture-handler';
import {useTheme} from '@/shared/context/theme.context';
import {Page} from '@/shared/types/actions.interfaces';

interface Props {
  history: Page[];
  onNavigate: (url: string) => void;
  onRemoveFromHistory: (url: string) => void;
  onClearHistory: () => void;
}

interface HistoryItemProps {
  item: Page;
  onPress: () => void;
  onDelete: () => void;
}

const SWIPE_THRESHOLD = -80;

const HistoryItem: React.FC<HistoryItemProps> = ({item, onPress, onDelete}) => {
  const {theme} = useTheme();
  const translateX = useSharedValue(0);

  const handleDelete = () => {
    onDelete();
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate(event => {
      // Only allow swiping left
      translateX.value = Math.min(0, Math.max(-100, event.translationX));
    })
    .onEnd(_event => {
      if (translateX.value < SWIPE_THRESHOLD) {
        // Swipe past threshold - delete
        translateX.value = withSpring(-100, {}, () => {
          runOnJS(handleDelete)();
        });
      } else {
        // Snap back
        translateX.value = withSpring(0);
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{translateX: translateX.value}],
  }));

  const deleteButtonStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(translateX.value) / 50),
  }));

  const getDisplayUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return url;
    }
  };

  return (
    <View style={styles.itemWrapper}>
      {/* Delete Button Background */}
      <Animated.View
        style={[styles.deleteBackground, {backgroundColor: theme.error}, deleteButtonStyle]}>
        <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
      </Animated.View>

      {/* Swipeable Item */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[styles.itemContainer, {backgroundColor: theme.surface}, animatedStyle]}>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={styles.itemContent}
            onPress={onPress}
            activeOpacity={0.7}>
            {/* Icon */}
            <View style={[styles.iconContainer, {backgroundColor: theme.background}]}>
              {item.icon ? (
                <Animated.Image
                  source={{uri: item.icon}}
                  style={styles.favicon}
                  resizeMode="contain"
                />
              ) : (
                <Ionicons name="globe-outline" size={20} color={theme.textSecondary} />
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

            {/* Arrow */}
            <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
          </TouchableOpacity>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const History: React.FC<Props> = ({history, onNavigate, onRemoveFromHistory, onClearHistory}) => {
  const {theme} = useTheme();

  const handleClearHistory = () => {
    Alert.alert('Clear History', 'Are you sure you want to clear all browsing history?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Clear',
        style: 'destructive',
        onPress: onClearHistory,
      },
    ]);
  };

  const renderItem = useCallback(
    ({item, index: _index}: {item: Page; index: number}) => (
      <HistoryItem
        item={item}
        onPress={() => {
          onNavigate(item.url);
        }}
        onDelete={() => {
          onRemoveFromHistory(item.url);
        }}
      />
    ),
    [onNavigate, onRemoveFromHistory],
  );

  const keyExtractor = useCallback(
    (item: Page, index: number) => `${item.url}-${String(index)}`,
    [],
  );

  if (history.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="time-outline" size={48} color={theme.textTertiary} />
        <Text style={[styles.emptyText, {color: theme.textSecondary}]}>No browsing history</Text>
        <Text style={[styles.emptySubtext, {color: theme.textTertiary}]}>
          Sites you visit will appear here
        </Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      {/* Clear History Button */}
      <TouchableOpacity
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityRole="button"
        style={styles.clearButton}
        onPress={handleClearHistory}
        activeOpacity={0.7}>
        <Ionicons name="trash-outline" size={16} color={theme.error} />
        <Text style={[styles.clearButtonText, {color: theme.error}]}>Clear History</Text>
      </TouchableOpacity>

      {/* History List */}
      <FlatList
        data={history}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={15}
        maxToRenderPerBatch={10}
        windowSize={10}
      />
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  clearButtonText: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  itemWrapper: {
    marginBottom: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  deleteBackground: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 80,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContainer: {
    borderRadius: 12,
  },
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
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

export default History;
