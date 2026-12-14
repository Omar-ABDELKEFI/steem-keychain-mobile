/**
 * Steem Keychain Mobile - Provider Event Types
 *
 * Events used for communication between WebView and app.
 */

export enum ProviderEvent {
  /**
   * Scroll position event for pull-to-refresh handling
   */
  SCROLL = 'scroll',

  /**
   * Handshake event to verify keychain availability (mobile-specific)
   */
  HANDSHAKE = 'swHandshake_steem',

  /**
   * Handshake event (extension-compatible)
   */
  HANDSHAKE_EXTENSION = 'swHandshake',

  /**
   * Request event for keychain operations (mobile-specific)
   */
  REQUEST = 'swRequest_steem',

  /**
   * Request event (extension-compatible)
   */
  REQUEST_EXTENSION = 'swRequest',

  /**
   * WebView info event for page metadata
   */
  INFO = 'WV_INFO',
}
