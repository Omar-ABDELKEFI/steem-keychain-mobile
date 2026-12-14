/**
 * Icon Mapping
 *
 * Centralized icon names using Ionicons from @expo/vector-icons.
 * Provides consistency and easy swapping of icons.
 */

// Ionicons name type for TypeScript
export type IoniconsName =
  | 'home'
  | 'home-outline'
  | 'wallet'
  | 'wallet-outline'
  | 'settings'
  | 'settings-outline'
  | 'person'
  | 'person-outline'
  | 'people'
  | 'people-outline'
  | 'key'
  | 'key-outline'
  | 'lock-closed'
  | 'lock-closed-outline'
  | 'lock-open'
  | 'lock-open-outline'
  | 'finger-print'
  | 'finger-print-outline'
  | 'shield-checkmark'
  | 'shield-checkmark-outline'
  | 'eye'
  | 'eye-outline'
  | 'eye-off'
  | 'eye-off-outline'
  | 'arrow-up'
  | 'arrow-up-outline'
  | 'arrow-down'
  | 'arrow-down-outline'
  | 'arrow-up-circle'
  | 'arrow-up-circle-outline'
  | 'arrow-down-circle'
  | 'arrow-down-circle-outline'
  | 'swap-horizontal'
  | 'swap-horizontal-outline'
  | 'swap-vertical'
  | 'swap-vertical-outline'
  | 'scan'
  | 'scan-outline'
  | 'qr-code'
  | 'qr-code-outline'
  | 'add'
  | 'add-outline'
  | 'add-circle'
  | 'add-circle-outline'
  | 'remove'
  | 'remove-outline'
  | 'remove-circle'
  | 'remove-circle-outline'
  | 'close'
  | 'close-outline'
  | 'close-circle'
  | 'close-circle-outline'
  | 'checkmark'
  | 'checkmark-outline'
  | 'checkmark-circle'
  | 'checkmark-circle-outline'
  | 'chevron-back'
  | 'chevron-forward'
  | 'chevron-up'
  | 'chevron-down'
  | 'menu'
  | 'menu-outline'
  | 'ellipsis-horizontal'
  | 'ellipsis-vertical'
  | 'copy'
  | 'copy-outline'
  | 'share'
  | 'share-outline'
  | 'trash'
  | 'trash-outline'
  | 'pencil'
  | 'pencil-outline'
  | 'create'
  | 'create-outline'
  | 'search'
  | 'search-outline'
  | 'filter'
  | 'filter-outline'
  | 'refresh'
  | 'refresh-outline'
  | 'sync'
  | 'sync-outline'
  | 'time'
  | 'time-outline'
  | 'calendar'
  | 'calendar-outline'
  | 'warning'
  | 'warning-outline'
  | 'alert-circle'
  | 'alert-circle-outline'
  | 'information-circle'
  | 'information-circle-outline'
  | 'help-circle'
  | 'help-circle-outline'
  | 'notifications'
  | 'notifications-outline'
  | 'log-out'
  | 'log-out-outline'
  | 'moon'
  | 'moon-outline'
  | 'sunny'
  | 'sunny-outline'
  | 'language'
  | 'language-outline'
  | 'globe'
  | 'globe-outline'
  | 'flash'
  | 'flash-outline'
  | 'trending-up'
  | 'trending-down'
  | 'stats-chart'
  | 'stats-chart-outline'
  | 'bar-chart'
  | 'bar-chart-outline'
  | 'document-text'
  | 'document-text-outline'
  | 'receipt'
  | 'receipt-outline'
  | 'card'
  | 'card-outline'
  | 'cash'
  | 'cash-outline'
  | 'gift'
  | 'gift-outline'
  | 'star'
  | 'star-outline'
  | 'heart'
  | 'heart-outline'
  | 'thumbs-up'
  | 'thumbs-down'
  | 'chatbubble'
  | 'chatbubble-outline'
  | 'send'
  | 'send-outline'
  | 'link'
  | 'link-outline'
  | 'unlink'
  | 'server'
  | 'server-outline'
  | 'cloud'
  | 'cloud-outline'
  | 'hardware-chip'
  | 'hardware-chip-outline'
  | 'at'
  | 'at-outline'
  | 'download'
  | 'download-outline'
  | 'cloud-download'
  | 'cloud-download-outline';

export const Icons = {
  // Navigation
  home: 'home-outline' as IoniconsName,
  homeActive: 'home' as IoniconsName,
  wallet: 'wallet-outline' as IoniconsName,
  walletActive: 'wallet' as IoniconsName,
  settings: 'settings-outline' as IoniconsName,
  settingsActive: 'settings' as IoniconsName,
  profile: 'person-outline' as IoniconsName,
  profileActive: 'person' as IoniconsName,

  // Account
  account: 'person-outline' as IoniconsName,
  accounts: 'people-outline' as IoniconsName,
  addAccount: 'person-add-outline' as IoniconsName,

  // Security
  key: 'key-outline' as IoniconsName,
  lock: 'lock-closed-outline' as IoniconsName,
  unlock: 'lock-open-outline' as IoniconsName,
  fingerprint: 'finger-print-outline' as IoniconsName,
  shield: 'shield-checkmark-outline' as IoniconsName,
  eyeOn: 'eye-outline' as IoniconsName,
  eyeOff: 'eye-off-outline' as IoniconsName,

  // Transactions
  send: 'arrow-up-circle-outline' as IoniconsName,
  sendFilled: 'arrow-up-circle' as IoniconsName,
  receive: 'arrow-down-circle-outline' as IoniconsName,
  receiveFilled: 'arrow-down-circle' as IoniconsName,
  transfer: 'swap-horizontal-outline' as IoniconsName,
  powerUp: 'flash-outline' as IoniconsName,
  powerDown: 'trending-down' as IoniconsName,
  delegate: 'link-outline' as IoniconsName,
  savings: 'cash-outline' as IoniconsName,

  // Actions
  scan: 'scan-outline' as IoniconsName,
  qrCode: 'qr-code-outline' as IoniconsName,
  add: 'add-circle-outline' as IoniconsName,
  remove: 'remove-circle-outline' as IoniconsName,
  close: 'close' as IoniconsName,
  closeCircle: 'close-circle-outline' as IoniconsName,
  check: 'checkmark' as IoniconsName,
  checkCircle: 'checkmark-circle-outline' as IoniconsName,
  copy: 'copy-outline' as IoniconsName,
  share: 'share-outline' as IoniconsName,
  delete: 'trash-outline' as IoniconsName,
  edit: 'create-outline' as IoniconsName,
  search: 'search-outline' as IoniconsName,
  filter: 'filter-outline' as IoniconsName,
  refresh: 'refresh-outline' as IoniconsName,

  // UI Navigation
  back: 'chevron-back' as IoniconsName,
  forward: 'chevron-forward' as IoniconsName,
  up: 'chevron-up' as IoniconsName,
  down: 'chevron-down' as IoniconsName,
  menu: 'menu-outline' as IoniconsName,
  more: 'ellipsis-horizontal' as IoniconsName,
  moreVertical: 'ellipsis-vertical' as IoniconsName,

  // Status/Info
  warning: 'warning-outline' as IoniconsName,
  error: 'alert-circle-outline' as IoniconsName,
  info: 'information-circle-outline' as IoniconsName,
  help: 'help-circle-outline' as IoniconsName,
  success: 'checkmark-circle-outline' as IoniconsName,

  // Other
  notifications: 'notifications-outline' as IoniconsName,
  logout: 'log-out-outline' as IoniconsName,
  darkMode: 'moon-outline' as IoniconsName,
  lightMode: 'sunny-outline' as IoniconsName,
  language: 'globe-outline' as IoniconsName,
  history: 'time-outline' as IoniconsName,
  chart: 'stats-chart-outline' as IoniconsName,
  document: 'document-text-outline' as IoniconsName,
  vote: 'thumbs-up' as IoniconsName,
  comment: 'chatbubble-outline' as IoniconsName,
  server: 'server-outline' as IoniconsName,
} as const;
