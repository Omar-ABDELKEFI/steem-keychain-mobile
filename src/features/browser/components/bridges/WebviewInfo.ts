/**
 * Steem Keychain Mobile - WebView Info Bridge
 *
 * JavaScript injected into WebView to extract page metadata
 * (favicon, title) and handle scroll events for pull-to-refresh.
 */

import {ProviderEvent} from '@/shared/constants/providerEvent.enum';

const getWebviewInfo = `
  // Clear any existing intervals and event listeners
  if (window._keychainInfoInterval) {
    clearInterval(window._keychainInfoInterval);
  }
  
  // Remove existing event listeners if they exist
  if (window._keychainScrollHandler) {
    window.removeEventListener('scroll', window._keychainScrollHandler);
  }
  if (window._keychainTouchStartHandler) {
    window.removeEventListener('touchstart', window._keychainTouchStartHandler);
  }
  if (window._keychainTouchEndHandler) {
    window.removeEventListener('touchend', window._keychainTouchEndHandler);
  }
  
  const __getFavicon = function() {
    let favicon = undefined;
    const nodeList = document.getElementsByTagName("link");
    for (let i = 0; i < nodeList.length; i++) {
      const rel = nodeList[i].getAttribute("rel");
      if (rel === "icon" || rel === "shortcut icon") {
        favicon = nodeList[i];
        break;
      }
    }
    return favicon && favicon.href;
  };

  const __getName = function() {
    const siteName = document.querySelector('head > meta[property="og:site_name"]');
    const title = siteName || document.querySelector('head > meta[name="title"]');
    return title ? title.content : document.title.length > 0 ? document.title : document.domain;
  };

  // Send initial page info
  window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
    name: '${ProviderEvent.INFO}',
    data: {
      url: location.href,
      icon: __getFavicon(),
      name: __getName()
    }
  }));

  // Periodically update page info (for SPAs that change title)
  window._keychainInfoInterval = setInterval(function() {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
      name: '${ProviderEvent.INFO}',
      data: {
        url: location.href,
        icon: __getFavicon(),
        name: __getName()
      }
    }));
  }, 2000);

  // Cleanup interval on page unload to prevent memory leak
  function __cleanupInterval() {
    if (window._keychainInfoInterval) {
      clearInterval(window._keychainInfoInterval);
      window._keychainInfoInterval = null;
    }
  }
  window.addEventListener('beforeunload', __cleanupInterval);
  window.addEventListener('pagehide', __cleanupInterval);

  // Scroll handling for pull-to-refresh
  (function() {
    let lastTouchY = 0;
    let windowScrollY = 0;
    let parentScrollY = 0;
    let lastGlobalScrollY = 0;
    let scrollDirection = 'none';

    function getDeepestScrollableParentScroll(doc) {
      doc = doc || document;
      let maxScroll = 0;
      const allElements = doc.querySelectorAll('*');
      for (const el of allElements) {
        const style = doc.defaultView.getComputedStyle(el);
        if ((style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight) {
          maxScroll = Math.max(maxScroll, el.scrollTop);
        }
      }
      return maxScroll;
    }

    function getGlobalScrollY() {
      return Math.max(windowScrollY, parentScrollY);
    }

    function postScrollStatus(extra) {
      extra = extra || {};
      const globalY = getGlobalScrollY();

      if (globalY > lastGlobalScrollY) {
        scrollDirection = 'down';
      } else if (globalY < lastGlobalScrollY) {
        scrollDirection = 'up';
      }

      const isAtTop = globalY === 0;
      const showNavigationBar = scrollDirection === 'up';

      lastGlobalScrollY = globalY;

      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
        name: '${ProviderEvent.SCROLL}',
        isAtTop: isAtTop,
        showNavigationBar: showNavigationBar,
        scrollTop: globalY
      }));
    }

    window._keychainScrollHandler = function() {
      windowScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      postScrollStatus({ source: 'main' });
    };

    window._keychainTouchStartHandler = function(e) {
      lastTouchY = e.touches[0].clientY;
    };

    window._keychainTouchEndHandler = function(e) {
      const deltaY = e.changedTouches[0].clientY - lastTouchY;
      lastTouchY = e.changedTouches[0].clientY;

      windowScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      parentScrollY = getDeepestScrollableParentScroll();

      postScrollStatus({
        source: 'main',
        showNavigationBar: deltaY > 0
      });
    };

    window.addEventListener('scroll', window._keychainScrollHandler, { passive: true });
    window.addEventListener('touchstart', window._keychainTouchStartHandler);
    window.addEventListener('touchend', window._keychainTouchEndHandler);
  })();
`;

export const BRIDGE_WV_INFO = `
  (function() {
    ${getWebviewInfo}
  })();
`;
