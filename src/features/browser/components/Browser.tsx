/**
 * Steem Keychain Mobile - Browser Component
 *
 * Main browser component that manages tabs and renders the active WebView.
 * Provides in-app browsing with Steem Keychain integration.
 *
 * Features:
 * - Tab management (create, close, switch)
 * - URL modal with autocomplete
 * - Favorites management
 * - Back/Forward navigation with state persistence
 * - Home page with Explore/Recent/Favorites
 */

import React, {useRef, useCallback, useState, useMemo, useEffect} from 'react';
import {View, StyleSheet} from 'react-native';
import {useSelector, useDispatch} from 'react-redux';
import {RootState} from '@/store/types';
import {
  addBrowserTab,
  updateBrowserTab,
  addToHistory,
  setShowManagement,
  addFavorite,
  removeFavorite,
} from '@/features/browser/store/browser.actions';
import {Page, Tab as BrowserTab} from '@/shared/types/actions.interfaces';
import {useTheme} from '@/shared/context/theme.context';
import Header from './Header';
import Tab, {TabRef} from './Tab';
import HomeTab from './HomeTab';
import UrlModal from './UrlModal';

// Home page identifier
const HOME_URL = 'steem-keychain://home';

interface Props {
  initialUrl?: string;
  onInitialUrlConsumed?: () => void;
}

const Browser: React.FC<Props> = ({initialUrl, onInitialUrlConsumed}) => {
  const dispatch = useDispatch();
  const {theme} = useTheme();

  // Redux state
  const {tabs, activeTab, favorites} = useSelector((state: RootState) => state.browser);
  const accounts = useSelector((state: RootState) => state.accounts || []);

  // Local state
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showUrlModal, setShowUrlModal] = useState(false);

  // Navigation state per tab (persists when switching tabs)
  const [tabNavStates, setTabNavStates] = useState<
    Record<number, {canGoBack: boolean; canGoForward: boolean}>
  >({});

  // Refs for each tab's WebView
  const tabRefs = useRef<Record<number, TabRef | null>>({});

  // Get active tab data
  const activeTabData = tabs.find((t: BrowserTab) => t.id === activeTab);

  // Check if current page is home
  const isHomePage = !activeTabData || activeTabData.url === HOME_URL;

  // Check if current page is a favorite
  const isFavorite = useMemo(() => {
    if (!activeTabData || isHomePage) {
      return false;
    }
    return favorites.some((f: Page) => f.url === activeTabData.url);
  }, [activeTabData, favorites, isHomePage]);

  // Navigate to URL (creates tab if needed)
  const handleNavigate = useCallback(
    (url: string) => {
      if (activeTabData) {
        dispatch(updateBrowserTab(activeTabData.id, {url}));
      } else {
        dispatch(addBrowserTab(url));
      }
      setShowUrlModal(false);
    },
    [dispatch, activeTabData],
  );

  // Go back in WebView
  const handleGoBack = useCallback(() => {
    if (activeTab && Reflect.get(tabRefs.current, activeTab)) {
      Reflect.get(tabRefs.current, activeTab)?.goBack();
    }
  }, [activeTab]);

  // Go forward in WebView
  const handleGoForward = useCallback(() => {
    if (activeTab && Reflect.get(tabRefs.current, activeTab)) {
      Reflect.get(tabRefs.current, activeTab)?.goForward();
    }
  }, [activeTab]);

  // Reload WebView
  const handleReload = useCallback(() => {
    if (activeTab && Reflect.get(tabRefs.current, activeTab)) {
      Reflect.get(tabRefs.current, activeTab)?.reload();
    }
  }, [activeTab]);

  // Show tab management modal
  const handleShowTabs = useCallback(() => {
    dispatch(setShowManagement(true));
  }, [dispatch]);

  // Show URL modal
  const handleShowUrlModal = useCallback(() => {
    setShowUrlModal(true);
  }, []);

  // Go to home page
  const handleGoHome = useCallback(() => {
    if (activeTabData) {
      dispatch(updateBrowserTab(activeTabData.id, {url: HOME_URL, name: 'Home'}));
    }
  }, [dispatch, activeTabData]);

  // Toggle favorite
  const handleToggleFavorite = useCallback(() => {
    if (!activeTabData || isHomePage) {
      return;
    }

    const page: Page = {
      url: activeTabData.url,
      name: activeTabData.name || activeTabData.url,
      icon: activeTabData.icon,
    };

    if (isFavorite) {
      dispatch(removeFavorite(activeTabData.url));
    } else {
      dispatch(addFavorite(page));
    }
  }, [dispatch, activeTabData, isFavorite, isHomePage]);

  // Close URL modal
  const handleCloseUrlModal = useCallback(() => {
    setShowUrlModal(false);
  }, []);

  // Update tab data
  const handleUpdateTab = useCallback(
    (id: number, data: Partial<BrowserTab>) => {
      return dispatch(updateBrowserTab(id, data));
    },
    [dispatch],
  );

  // Add to history
  const handleAddToHistory = useCallback(
    (history: Page) => {
      return dispatch(addToHistory(history));
    },
    [dispatch],
  );

  // Handle navigation state change from WebView
  const handleNavigationStateChange = useCallback(
    (tabId: number, navCanGoBack: boolean, navCanGoForward: boolean) => {
      // Store navigation state for this tab
      setTabNavStates(prev => ({
        ...prev,
        [tabId]: {canGoBack: navCanGoBack, canGoForward: navCanGoForward},
      }));

      // Update current state if this is the active tab
      if (tabId === activeTab) {
        setCanGoBack(navCanGoBack);
        setCanGoForward(navCanGoForward);
      }
    },
    [activeTab],
  );

  // Handle loading state change from WebView
  const handleLoadingChange = useCallback(
    (tabId: number, loading: boolean) => {
      if (tabId === activeTab) {
        setIsLoading(loading);
      }
    },
    [activeTab],
  );

  // Restore navigation state when switching tabs
  React.useEffect(() => {
    if (activeTab && Reflect.get(tabNavStates, activeTab)) {
      setCanGoBack(Reflect.get(tabNavStates, activeTab).canGoBack);
      setCanGoForward(Reflect.get(tabNavStates, activeTab).canGoForward);
    } else {
      setCanGoBack(false);
      setCanGoForward(false);
    }
  }, [activeTab, tabNavStates]);

  // Show home if no tabs or active tab is home
  const showHome = tabs.length === 0 || !activeTabData || activeTabData.url === HOME_URL;

  const handleNavigateRef = useRef(handleNavigate);
  handleNavigateRef.current = handleNavigate;

  // Auto-navigate whenever initialUrl is provided (on mount or new deep-link params)
  useEffect(() => {
    if (initialUrl) {
      handleNavigateRef.current(initialUrl);
      onInitialUrlConsumed?.();
    }
  }, [initialUrl, onInitialUrlConsumed]);

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      {/* Browser Header */}
      <Header
        url={activeTabData?.url || ''}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onReload={handleReload}
        onShowTabs={handleShowTabs}
        onShowUrlModal={handleShowUrlModal}
        onGoHome={handleGoHome}
        tabCount={tabs.length}
        isLoading={isLoading}
        isFavorite={isFavorite}
        onToggleFavorite={handleToggleFavorite}
        isHomePage={showHome}
      />

      {/* Content Area */}
      {showHome ? (
        <HomeTab onNavigate={handleNavigate} />
      ) : (
        <View style={styles.tabsContainer}>
          {tabs.map((tab: BrowserTab) => {
            // Don't render home tabs as WebViews
            if (tab.url === HOME_URL) {
              return null;
            }

            return (
              <Tab
                key={tab.id}
                ref={ref => {
                  tabRefs.current[tab.id] = ref;
                }}
                data={tab}
                active={tab.id === activeTab}
                accounts={accounts}
                updateTab={handleUpdateTab}
                addToHistory={handleAddToHistory}
                onNavigationStateChange={(navCanBack, navCanForward) => {
                  handleNavigationStateChange(tab.id, navCanBack, navCanForward);
                }}
                onLoadingChange={loading => {
                  handleLoadingChange(tab.id, loading);
                }}
              />
            );
          })}
        </View>
      )}

      {/* URL Modal */}
      <UrlModal
        visible={showUrlModal}
        initialUrl={isHomePage ? '' : activeTabData?.url || ''}
        onClose={handleCloseUrlModal}
        onNavigate={handleNavigate}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabsContainer: {
    flex: 1,
  },
});

export default Browser;
