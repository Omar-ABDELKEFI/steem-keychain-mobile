/**
 * Tab Management Component
 *
 * UI for managing browser tabs - view, switch, close tabs.
 */

import React, {useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  Image,
  StatusBar,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '@/shared/context/theme.context';
import {useSelector, useDispatch} from 'react-redux';
import {RootState} from '@/store/types';
import {
  closeBrowserTab,
  setActiveBrowserTab,
  setShowManagement,
  addBrowserTab,
} from '@/features/browser/store/browser.actions';
import {Tab as TabType} from '@/shared/types/actions.interfaces';
import {MonogramIcon} from 'src/assets/brand';
import {scale} from '@/utils/responsive.utils';

const TabManagement: React.FC = () => {
  const {theme, isDark} = useTheme();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const {tabs, activeTab, showManagement} = useSelector((state: RootState) => state.browser);

  // Responsive icon size
  const iconSize = useMemo(() => {
    return Math.max(scale(40), 32); // Minimum 32px
  }, []);

  const handleSelectTab = (id: number) => {
    dispatch(setActiveBrowserTab(id));
    dispatch(setShowManagement(false));
  };

  const handleCloseTab = (id: number) => {
    dispatch(closeBrowserTab(id));
    // Auto-close management modal if this was the last tab
    if (tabs.length <= 1) {
      dispatch(setShowManagement(false));
    }
  };

  const handleAddTab = () => {
    dispatch(addBrowserTab());
    dispatch(setShowManagement(false));
  };

  const handleClose = () => {
    dispatch(setShowManagement(false));
  };

  const renderTab = ({item}: {item: TabType}) => {
    const isActive = item.id === activeTab;
    return (
      <TouchableOpacity
        accessibilityRole="button"
        style={[
          styles.tabCard,
          {
            backgroundColor: theme.surface,
            borderColor: isActive ? theme.primary : theme.border,
            borderWidth: isActive ? 2 : 1,
          },
        ]}
        onPress={() => {
          handleSelectTab(item.id);
        }}>
        {/* Tab Preview */}
        <View style={[styles.tabPreview, {backgroundColor: theme.background}]}>
          {item.icon ? (
            <Image
              source={{uri: item.icon}}
              style={[styles.tabIcon, {width: iconSize, height: iconSize}]}
              resizeMode="contain"
            />
          ) : (
            <Image
              source={MonogramIcon}
              style={[styles.tabIcon, {width: iconSize, height: iconSize}]}
              resizeMode="contain"
            />
          )}
        </View>

        {/* Tab Info */}
        <View style={styles.tabInfo}>
          <Text style={[styles.tabTitle, {color: theme.text}]} numberOfLines={1}>
            {item.name || 'New Tab'}
          </Text>
          <Text style={[styles.tabUrl, {color: theme.textSecondary}]} numberOfLines={1}>
            {item.url}
          </Text>
        </View>

        {/* Close Button */}
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.closeButton, {backgroundColor: theme.background}]}
          onPress={() => {
            handleCloseTab(item.id);
          }}>
          <Ionicons name="close" size={16} color={theme.textSecondary} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={showManagement}
      animationType="slide"
      transparent={false}
      onRequestClose={handleClose}>
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        {/* Status Bar spacer for iOS */}
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        {/* Safe Area Top Spacer */}
        <View style={{height: insets.top, backgroundColor: theme.background}} />

        {/* Header */}
        <View style={[styles.header, {borderBottomColor: theme.border}]}>
          <Text style={[styles.title, {color: theme.text}]}>Tabs ({tabs.length})</Text>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            onPress={handleClose}>
            <Ionicons name="close" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* Tab Grid */}
        {tabs.length > 0 ? (
          <FlatList
            initialNumToRender={15}
            windowSize={5}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={true}

            data={tabs}
            renderItem={renderTab}
            keyExtractor={item => item.id.toString()}
            numColumns={2}
            contentContainerStyle={styles.tabList}
            columnWrapperStyle={styles.tabRow}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="browsers-outline" size={64} color={theme.textTertiary} />
            <Text style={[styles.emptyText, {color: theme.textSecondary}]}>No tabs open</Text>
          </View>
        )}

        {/* Add Tab Button */}
        <View
          style={[
            styles.footer,
            {borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 16)},
          ]}>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[styles.addButton, {backgroundColor: theme.primary}]}
            onPress={handleAddTab}>
            <Ionicons name="add" size={24} color="#FFFFFF" />
            <Text style={styles.addButtonText}>New Tab</Text>
          </TouchableOpacity>
        </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
  },
  tabList: {
    padding: 12,
  },
  tabRow: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tabCard: {
    width: '48%',
    borderRadius: 12,
    overflow: 'hidden',
  },
  tabPreview: {
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  tabInfo: {
    padding: 12,
  },
  tabTitle: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    marginBottom: 4,
  },
  tabUrl: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
  },
  closeButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    marginTop: 16,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  addButtonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
  },
});

export default TabManagement;
