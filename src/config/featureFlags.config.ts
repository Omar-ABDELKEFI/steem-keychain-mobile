/**
 * Steem Keychain Mobile - Granular Feature Flags Configuration
 *
 * Smart Segmentation system for phased releases.
 * Based on comprehensive codebase audit with 48 releases over ~192 days.
 *
 * Each release is a 4-day cycle enabling atomic feature groups.
 *
 * FEATURE OVERRIDES:
 * - Use FORCE_ENABLE to enable features before their release
 * - Use FORCE_DISABLE to exclude features even after their release
 * - Dependencies are automatically validated
 *
 * @see docs/COMPLETE_FEATURE_AUDIT.md for full feature breakdown
 */

// ============================================================================
// RELEASE CONFIGURATION
// ============================================================================

/**
 * Current release number (1-43)
 * Increment this every 4 days to enable the next feature set
 *
 * Phase 1 (R1-R6): Core Foundation - UI, Auth, Account Import
 * Phase 2 (R7-R9): Basic Transactions - Transfer, Receive, PowerUp
 * Phase 3 (R10-R13): History & Advanced Power
 * Phase 4 (R14-R19): Savings & Governance
 * Phase 5 (R20-R23): Browser & Keychain Bridge
 * ...and so on
 */
export const CURRENT_RELEASE = 46; // Phase 11: Advanced Settings & Polish (R43-R46)

/**
 * Total planned releases
 * Expanded to 46 releases (Deep Linking phase added)
 */
export const TOTAL_RELEASES = 46;

/**
 * Days between releases
 */
export const RELEASE_CYCLE_DAYS = 4;

// ============================================================================
// FEATURE FLAG DEFINITIONS
// ============================================================================

/**
 * All feature flags organized by release number
 *
 * REORGANIZED for logical grouping:
 * - All account import methods in Phase 1 (Core Foundation)
 * - Wallet features consolidated in Phase 2
 * - No empty releases
 */
export enum FeatureFlags {
  // Phase 1: Core Foundation (R1-R6)
  UI_COMPONENTS = 'ui_components', // R1
  MASTER_PASSWORD_SETUP = 'master_password_setup', // R2
  PASSWORD_UNLOCK = 'password_unlock', // R3
  BIOMETRIC_UNLOCK = 'biometric_unlock', // R4
  LOCK_NOW = 'lock_now', // R4 (manual lock button)
  BIOMETRIC_SETTINGS = 'biometric_settings', // R4 (enable/disable biometric)
  AUTO_LOCK = 'auto_lock', // R4 (auto-lock timeout settings)
  ACCOUNT_IMPORT_KEY = 'account_import_key', // R5
  MASTER_PASSWORD_IMPORT = 'master_password_import', // R5 (grouped with key import)
  QR_CODE_IMPORT = 'qr_code_import', // R6
  WALLET_BALANCE = 'wallet_balance', // R6 (essential for Phase 1)
  DRAWER_ACCOUNT_SWITCH = 'drawer_account_switch', // R6 (essential for Phase 1)
  PRICE_DISPLAY = 'price_display', // R6 (essential for Phase 1)
  MANAGE_ACCOUNTS = 'manage_accounts', // R6 (view/delete/manage accounts)
  SETTINGS_BASIC = 'settings_basic', // R6 (theme, security settings)

  // Phase 2: Basic Transactions (R7-R9)
  SEND_TRANSFER = 'send_transfer', // R7
  RECEIVE_QR = 'receive_qr', // R8
  POWER_UP = 'power_up', // R9

  // Phase 3: History & Advanced Power (R10-R13)
  ACCOUNT_HISTORY_VIEW = 'account_history_view', // R10
  ACCOUNT_HISTORY_FILTERS = 'account_history_filters', // R11
  DELEGATION = 'delegation', // R12
  DELEGATION_VIEW = 'delegation_view', // R12 (view incoming/outgoing delegations)
  POWER_DOWN = 'power_down', // R13

  // Phase 4: Savings & Witnesses (R14-R19)
  SAVINGS_DEPOSIT = 'savings_deposit', // R14
  SAVINGS_WITHDRAWAL = 'savings_withdrawal', // R15
  WITNESS_VOTING = 'witness_voting', // R16
  PROXY_SETTING = 'proxy_setting', // R17
  PROPOSALS_VIEW = 'proposals_view', // R18
  PROPOSALS_VOTING = 'proposals_voting', // R19

  // Phase 5: Browser & Keychain Bridge (R20-R23)
  BROWSER_WEBVIEW = 'browser_webview', // R20
  BROWSER_TABS = 'browser_tabs', // R21
  BROWSER_HOME = 'browser_home', // R22
  KEYCHAIN_BRIDGE = 'keychain_bridge', // R23

  // Phase 6: Keychain Requests (R24-R26)
  REQUEST_MODAL = 'request_modal', // R24
  REQUEST_TRANSFER = 'request_transfer', // R25
  REQUEST_VOTE_POST = 'request_vote_post', // R26

  // Phase 7: Request Operations (R27-R31)
  REQUEST_CUSTOM_JSON = 'request_custom_json', // R27
  REQUEST_DELEGATION_POWER = 'request_delegation_power', // R28
  REQUEST_WITNESS_PROXY = 'request_witness_proxy', // R29
  REQUEST_SIGN_BROADCAST = 'request_sign_broadcast', // R30
  REQUEST_ENCODE_DECODE = 'request_encode_decode', // R31

  // Phase 8: Deep Linking (R32-R34)
  DEEP_LINK_STEEM_PROTOCOL = 'deep_link_steem_protocol', // R32
  DEEP_LINK_KEYCHAIN_PROTOCOL = 'deep_link_keychain_protocol', // R33
  DEEP_LINK_QR_SHARING = 'deep_link_qr_sharing', // R34

  // Phase 9: Advanced Requests (R35-R38)
  REQUEST_AUTHORITY = 'request_authority', // R36
  REQUEST_ACCOUNT_OPS = 'request_account_ops', // R37
  REQUEST_RECURRENT_CONVERT = 'request_recurrent_convert', // R38

  // Phase 10: Trust & Notifications (R39-R42)
  TRUSTED_OPERATIONS = 'trusted_operations', // R39
  ACTIVITY_NOTIFICATIONS = 'activity_notifications', // R40
  TRANSACTION_HISTORY = 'transaction_history', // R41
  PUSH_NOTIFICATIONS = 'push_notifications', // R42

  // Phase 11: Advanced Settings & Polish (R43-R46)
  RPC_SETTINGS = 'rpc_settings', // R43
  NOTIFICATION_SETTINGS = 'notification_settings', // R44
  APP_INFO_LEGAL = 'app_info_legal', // R45
  CLEAR_DATA_ABOUT = 'clear_data_about', // R46
}

// ============================================================================
// FEATURE OVERRIDES (Include/Exclude specific features)
// ============================================================================

/**
 * Force ENABLE features before their release
 * Use this to test upcoming features or enable specific features early
 *
 * WARNING: Dependencies will be automatically included!
 *
 * Example: To enable Send Transfer early (needs WALLET_BALANCE):
 *   FORCE_ENABLE: [FeatureFlags.SEND_TRANSFER]
 *   -> This will auto-enable WALLET_BALANCE too
 */
export const FORCE_ENABLE: FeatureFlags[] = [
  // Add features to force enable here
  // Example: FeatureFlags.SEND_TRANSFER,
];

/**
 * Force DISABLE features even after their release
 * Use this to exclude buggy features or features not ready for production
 *
 * WARNING: Features that depend on disabled features will also be disabled!
 *
 * Example: To disable QR Code Import:
 *   FORCE_DISABLE: [FeatureFlags.QR_CODE_IMPORT]
 */
export const FORCE_DISABLE: FeatureFlags[] = [
  // Hide notifications for Phase 10
  FeatureFlags.ACTIVITY_NOTIFICATIONS,
  FeatureFlags.PUSH_NOTIFICATIONS,
  FeatureFlags.NOTIFICATION_SETTINGS,
];

// ============================================================================
// RELEASE TO FLAGS MAPPING
// ============================================================================

/**
 * Maps each release number to the features it enables
 *
 * SCHEDULE (46 releases total, 11 phases):
 * - Phase 1 (R1-R6): Core Foundation - Auth, Account Import, Wallet, Prices
 * - Phase 2 (R7-R9): Basic Transactions - Transfer, Receive, PowerUp
 * - Phase 3 (R10-R13): History & Advanced Power
 * - Phase 4 (R14-R19): Savings & Governance
 * - Phase 5 (R20-R23): Browser & Keychain Bridge
 * - Phase 6 (R24-R26): Keychain Requests
 * - Phase 7 (R27-R31): Request Operations
 * - Phase 8 (R32-R34): Deep Linking
 * - Phase 9 (R35-R38): Advanced Requests
 * - Phase 10 (R39-R42): Trust & Notifications
 * - Phase 11 (R43-R46): Advanced Settings & Polish
 */
export const releaseFeatureMap: Record<number, FeatureFlags[]> = {
  // Phase 1: Core Foundation (R1-R6) - Complete wallet experience
  1: [FeatureFlags.UI_COMPONENTS],
  2: [FeatureFlags.MASTER_PASSWORD_SETUP],
  3: [FeatureFlags.PASSWORD_UNLOCK],
  4: [
    FeatureFlags.BIOMETRIC_UNLOCK,
    FeatureFlags.LOCK_NOW,
    FeatureFlags.BIOMETRIC_SETTINGS,
    FeatureFlags.AUTO_LOCK,
  ],
  5: [FeatureFlags.ACCOUNT_IMPORT_KEY, FeatureFlags.MASTER_PASSWORD_IMPORT],
  6: [
    FeatureFlags.QR_CODE_IMPORT,
    FeatureFlags.WALLET_BALANCE,
    FeatureFlags.DRAWER_ACCOUNT_SWITCH,
    FeatureFlags.PRICE_DISPLAY,
    FeatureFlags.MANAGE_ACCOUNTS,
    FeatureFlags.SETTINGS_BASIC,
  ],

  // Phase 2: Basic Transactions (R7-R9)
  7: [FeatureFlags.SEND_TRANSFER],
  8: [FeatureFlags.RECEIVE_QR],
  9: [FeatureFlags.POWER_UP],

  // Phase 3: History & Advanced Power (R10-R13)
  10: [FeatureFlags.ACCOUNT_HISTORY_VIEW],
  11: [FeatureFlags.ACCOUNT_HISTORY_FILTERS],
  12: [FeatureFlags.DELEGATION, FeatureFlags.DELEGATION_VIEW],
  13: [FeatureFlags.POWER_DOWN],

  // Phase 4: Savings & Governance (R14-R19)
  14: [FeatureFlags.SAVINGS_DEPOSIT],
  15: [FeatureFlags.SAVINGS_WITHDRAWAL],
  16: [FeatureFlags.WITNESS_VOTING],
  17: [FeatureFlags.PROXY_SETTING],
  18: [FeatureFlags.PROPOSALS_VIEW],
  19: [FeatureFlags.PROPOSALS_VOTING],

  // Phase 5: Browser & Keychain Bridge (R20-R23)
  20: [FeatureFlags.BROWSER_WEBVIEW],
  21: [FeatureFlags.BROWSER_TABS],
  22: [FeatureFlags.BROWSER_HOME],
  23: [FeatureFlags.KEYCHAIN_BRIDGE],

  // Phase 6: Keychain Requests (R24-R26)
  24: [FeatureFlags.REQUEST_MODAL],
  25: [FeatureFlags.REQUEST_TRANSFER],
  26: [FeatureFlags.REQUEST_VOTE_POST],

  // Phase 7: Request Operations (R27-R31)
  27: [FeatureFlags.REQUEST_CUSTOM_JSON],
  28: [FeatureFlags.REQUEST_DELEGATION_POWER],
  29: [FeatureFlags.REQUEST_WITNESS_PROXY],
  30: [FeatureFlags.REQUEST_SIGN_BROADCAST],
  31: [FeatureFlags.REQUEST_ENCODE_DECODE],

  // Phase 8: Deep Linking (R32-R34)
  32: [FeatureFlags.DEEP_LINK_STEEM_PROTOCOL],
  33: [FeatureFlags.DEEP_LINK_KEYCHAIN_PROTOCOL],
  34: [FeatureFlags.DEEP_LINK_QR_SHARING],

  // Phase 9: Advanced Requests (R35-R38)
  36: [FeatureFlags.REQUEST_AUTHORITY],
  37: [FeatureFlags.REQUEST_ACCOUNT_OPS],
  38: [FeatureFlags.REQUEST_RECURRENT_CONVERT],

  // Phase 10: Trust & Notifications (R39-R42)
  39: [FeatureFlags.TRUSTED_OPERATIONS],
  40: [FeatureFlags.ACTIVITY_NOTIFICATIONS],
  41: [FeatureFlags.TRANSACTION_HISTORY],
  42: [FeatureFlags.PUSH_NOTIFICATIONS],

  // Phase 11: Advanced Settings & Polish (R43-R46)
  43: [FeatureFlags.RPC_SETTINGS],
  44: [FeatureFlags.NOTIFICATION_SETTINGS],
  45: [FeatureFlags.APP_INFO_LEGAL],
  46: [FeatureFlags.CLEAR_DATA_ABOUT],
};

// ============================================================================
// FEATURE METADATA
// ============================================================================

interface FeatureMetadata {
  name: string;
  description: string;
  release: number;
  phase: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  dependencies: FeatureFlags[];
  screenRoutes?: string[];
  components?: string[];
}

/**
 * Detailed metadata for each feature flag
 */
export const featureMetadata: Record<FeatureFlags, FeatureMetadata> = {
  // Phase 1: Core Foundation (R1-R6)
  [FeatureFlags.UI_COMPONENTS]: {
    name: 'UI Components',
    description: 'Core UI component library (Button, Card, Input, Text, etc.)',
    release: 1,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [],
    components: ['Avatar', 'Badge', 'Button', 'Card', 'Input', 'Text', 'Header', 'Icon'],
  },
  [FeatureFlags.MASTER_PASSWORD_SETUP]: {
    name: 'Master Password Setup',
    description: 'Create master password on first launch (SEC-001 to SEC-003)',
    release: 2,
    phase: '1 - Core Foundation',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.UI_COMPONENTS],
    screenRoutes: ['Signup'],
  },
  [FeatureFlags.PASSWORD_UNLOCK]: {
    name: 'Password Unlock',
    description:
      'Unlock with master password, failed attempts, lockout (SEC-004, SEC-009, SEC-010)',
    release: 3,
    phase: '1 - Core Foundation',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.MASTER_PASSWORD_SETUP],
    screenRoutes: ['Unlock'],
  },
  [FeatureFlags.BIOMETRIC_UNLOCK]: {
    name: 'Biometric Unlock',
    description: 'Face ID / Fingerprint authentication (SEC-005 to SEC-008)',
    release: 4,
    phase: '1 - Core Foundation',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.PASSWORD_UNLOCK],
    screenRoutes: ['Unlock'],
  },
  [FeatureFlags.LOCK_NOW]: {
    name: 'Lock Now',
    description: 'Manual lock button to immediately lock the app',
    release: 4,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.PASSWORD_UNLOCK],
    components: ['LockButton', 'Header'],
  },
  [FeatureFlags.BIOMETRIC_SETTINGS]: {
    name: 'Biometric Settings',
    description: 'Enable/disable biometric authentication in settings',
    release: 4,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.BIOMETRIC_UNLOCK],
    screenRoutes: ['Settings'],
    components: ['BiometricToggle'],
  },
  [FeatureFlags.AUTO_LOCK]: {
    name: 'Auto Lock',
    description: 'Automatic lock after inactivity timeout (configurable)',
    release: 4,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.PASSWORD_UNLOCK],
    screenRoutes: ['Settings'],
    components: ['AutoLockTimer', 'InactivityDetector'],
  },
  [FeatureFlags.ACCOUNT_IMPORT_KEY]: {
    name: 'Account Import by Private Key',
    description: 'Import Steem account using private key (ACC-001 to ACC-010)',
    release: 5,
    phase: '1 - Core Foundation',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.MASTER_PASSWORD_SETUP],
    screenRoutes: ['AddAccount', 'AddAccountByKey'],
  },
  [FeatureFlags.MASTER_PASSWORD_IMPORT]: {
    name: 'Master Password Import',
    description: 'Import all keys using Steem master password (ACC-014, ACC-015)',
    release: 5,
    phase: '1 - Core Foundation',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.ACCOUNT_IMPORT_KEY],
    screenRoutes: ['AddAccountByMaster'],
  },
  [FeatureFlags.QR_CODE_IMPORT]: {
    name: 'QR Code Import',
    description: 'Scan QR code to import keys (ACC-011 to ACC-013)',
    release: 6,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.ACCOUNT_IMPORT_KEY],
    screenRoutes: ['ScanQR'],
  },
  [FeatureFlags.WALLET_BALANCE]: {
    name: 'Wallet Balance Display',
    description: 'Display STEEM, SBD, SP balances (WAL-001 to WAL-004)',
    release: 6,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.ACCOUNT_IMPORT_KEY],
    screenRoutes: ['Wallet'],
  },
  [FeatureFlags.DRAWER_ACCOUNT_SWITCH]: {
    name: 'Drawer & Account Switching',
    description: 'Navigation drawer with account list and switching (DRW-001 to DRW-007)',
    release: 6,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    components: ['DrawerContent'],
  },
  [FeatureFlags.PRICE_DISPLAY]: {
    name: 'Price Display',
    description: 'Fetch and display STEEM/SBD prices from CoinGecko (WAL-005, WAL-006, API-013)',
    release: 6,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
  },
  [FeatureFlags.MANAGE_ACCOUNTS]: {
    name: 'Manage Accounts',
    description: 'View, edit, and delete stored accounts (ACC-016 to ACC-020)',
    release: 6,
    phase: '1 - Core Foundation',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.ACCOUNT_IMPORT_KEY],
    screenRoutes: ['ManageAccounts'],
  },
  [FeatureFlags.SETTINGS_BASIC]: {
    name: 'Basic Settings',
    description: 'Theme toggle, biometric toggle, auto-lock settings (SET-001 to SET-008)',
    release: 6,
    phase: '1 - Core Foundation',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Settings'],
  },

  // Phase 2: Basic Transactions (R7-R9)
  [FeatureFlags.SEND_TRANSFER]: {
    name: 'Send STEEM/SBD',
    description: 'Transfer STEEM or SBD to another account (TRF-001 to TRF-012)',
    release: 7,
    phase: '2 - Basic Transactions',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Transfer'],
  },
  [FeatureFlags.RECEIVE_QR]: {
    name: 'Receive (QR Code)',
    description: 'Generate QR code and copy username for receiving funds (RCV-001 to RCV-004)',
    release: 8,
    phase: '2 - Basic Transactions',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Receive'],
  },
  [FeatureFlags.POWER_UP]: {
    name: 'Power Up',
    description: 'Convert STEEM to Steem Power (PWU-001 to PWU-009)',
    release: 9,
    phase: '2 - Basic Transactions',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['PowerUp'],
  },

  // Phase 3: History & Advanced Power (R10-R13)
  [FeatureFlags.ACCOUNT_HISTORY_VIEW]: {
    name: 'Account History (View)',
    description: 'View account transaction history (HIS-001 to HIS-005)',
    release: 10,
    phase: '3 - History & Advanced Power',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['AccountHistory'],
  },
  [FeatureFlags.ACCOUNT_HISTORY_FILTERS]: {
    name: 'Account History Filters',
    description: 'Filter history by operation type (HIS-006 to HIS-013)',
    release: 11,
    phase: '3 - History & Advanced Power',
    riskLevel: 'low',
    dependencies: [FeatureFlags.ACCOUNT_HISTORY_VIEW],
    screenRoutes: ['AccountHistory'],
  },
  [FeatureFlags.DELEGATION]: {
    name: 'Delegation',
    description: 'Delegate Steem Power to other accounts (DEL-001 to DEL-013)',
    release: 12,
    phase: '3 - History & Advanced Power',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Delegate'],
  },
  [FeatureFlags.DELEGATION_VIEW]: {
    name: 'Delegation Details View',
    description: 'View incoming/outgoing delegations with SDS API integration',
    release: 12,
    phase: '3 - History & Advanced Power',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Delegations'],
  },
  [FeatureFlags.POWER_DOWN]: {
    name: 'Power Down',
    description: 'Start/stop/modify power down (PWD-001 to PWD-014)',
    release: 13,
    phase: '3 - History & Advanced Power',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['PowerDown'],
  },

  // Phase 4: Savings & Governance (R14-R19)
  [FeatureFlags.SAVINGS_DEPOSIT]: {
    name: 'Savings Deposit',
    description: 'Deposit STEEM/SBD to savings (SAV-001 to SAV-008, SAV-013, SAV-016)',
    release: 14,
    phase: '4 - Savings & Governance',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Savings'],
  },
  [FeatureFlags.SAVINGS_WITHDRAWAL]: {
    name: 'Savings Withdrawal',
    description:
      'Withdraw from savings, cancel pending (SAV-009 to SAV-012, SAV-014, SAV-017, SAV-018)',
    release: 15,
    phase: '4 - Savings & Governance',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.SAVINGS_DEPOSIT],
    screenRoutes: ['Savings'],
  },
  [FeatureFlags.WITNESS_VOTING]: {
    name: 'Witness Voting',
    description: 'Vote/unvote for witnesses (WIT-001 to WIT-011)',
    release: 16,
    phase: '4 - Savings & Governance',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['WitnessVoting'],
  },
  [FeatureFlags.PROXY_SETTING]: {
    name: 'Proxy Setting',
    description: 'Set/clear witness voting proxy (PRX-001 to PRX-009)',
    release: 17,
    phase: '4 - Savings & Governance',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.WITNESS_VOTING],
    screenRoutes: ['Proxy'],
  },
  [FeatureFlags.PROPOSALS_VIEW]: {
    name: 'Proposals Viewing',
    description: 'View SDF proposals list (PRP-001 to PRP-006, PRP-009, PRP-010, PRP-013)',
    release: 18,
    phase: '4 - Savings & Governance',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Proposals'],
  },
  [FeatureFlags.PROPOSALS_VOTING]: {
    name: 'Proposals Voting',
    description: 'Vote/unvote on proposals (PRP-007, PRP-008, PRP-011, PRP-012)',
    release: 19,
    phase: '4 - Savings & Governance',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.PROPOSALS_VIEW],
    screenRoutes: ['Proposals'],
  },

  // Phase 5: Browser & Keychain Bridge (R20-R23)
  // SETTINGS_BASIC moved to R6 (Phase 1: Core Foundation)
  [FeatureFlags.BROWSER_WEBVIEW]: {
    name: 'Browser WebView',
    description: 'Basic browser with WebView and navigation (BRW-001 to BRW-007)',
    release: 20,
    phase: '5 - Browser',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Browser'],
  },
  [FeatureFlags.BROWSER_TABS]: {
    name: 'Browser Tabs',
    description: 'Tab creation, switching, closing (BRW-008 to BRW-011, BRW-020)',
    release: 21,
    phase: '5 - Browser',
    riskLevel: 'low',
    dependencies: [FeatureFlags.BROWSER_WEBVIEW],
    screenRoutes: ['Browser'],
  },
  [FeatureFlags.BROWSER_HOME]: {
    name: 'Browser Home Page',
    description: 'Home page with Explore, Favorites, History (BRW-012 to BRW-016)',
    release: 22,
    phase: '5 - Browser',
    riskLevel: 'low',
    dependencies: [FeatureFlags.BROWSER_TABS],
    screenRoutes: ['Browser'],
  },

  // Phase 5: Keychain Bridge (R23)
  [FeatureFlags.KEYCHAIN_BRIDGE]: {
    name: 'Keychain JS Bridge',
    description: 'Inject keychain.js and handle messages (BRW-017 to BRW-019)',
    release: 23,
    phase: '5 - Browser & Keychain Bridge',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.BROWSER_WEBVIEW],
    components: ['SteemKeychainBridge'],
  },
  // Phase 6: Keychain Requests (R24-R26)
  [FeatureFlags.REQUEST_MODAL]: {
    name: 'Request Modal Core',
    description: 'Modal for displaying keychain requests (RQM-001 to RQM-007)',
    release: 24,
    phase: '6 - Keychain Requests',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.KEYCHAIN_BRIDGE],
    components: ['RequestModalContent'],
  },
  [FeatureFlags.REQUEST_TRANSFER]: {
    name: 'Transfer Requests',
    description: 'Handle transfer requests from dApps (REQ-001)',
    release: 25,
    phase: '6 - Keychain Requests',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['Transfer'],
  },
  [FeatureFlags.REQUEST_VOTE_POST]: {
    name: 'Vote & Post Requests',
    description: 'Handle vote and post requests from dApps (REQ-002, REQ-012)',
    release: 26,
    phase: '6 - Keychain Requests',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['Vote', 'Post'],
  },

  // Phase 7: Request Operations (R28-R32)
  [FeatureFlags.REQUEST_CUSTOM_JSON]: {
    name: 'Custom JSON Requests',
    description: 'Handle custom_json requests from dApps (REQ-003)',
    release: 27,
    phase: '7 - Request Operations',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['Custom'],
  },
  [FeatureFlags.REQUEST_DELEGATION_POWER]: {
    name: 'Delegation & Power Requests',
    description: 'Handle delegation and power requests from dApps (REQ-004, REQ-007, REQ-008)',
    release: 28,
    phase: '7 - Request Operations',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['Delegation', 'PowerUp', 'PowerDown'],
  },
  [FeatureFlags.REQUEST_WITNESS_PROXY]: {
    name: 'Witness & Proxy Requests',
    description: 'Handle witness vote and proxy requests from dApps (REQ-005, REQ-006)',
    release: 29,
    phase: '7 - Request Operations',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['WitnessVote', 'Proxy'],
  },
  [FeatureFlags.REQUEST_SIGN_BROADCAST]: {
    name: 'Sign & Broadcast Requests',
    description: 'Handle signBuffer, signTx, and broadcast requests (REQ-009, REQ-010, REQ-011)',
    release: 30,
    phase: '7 - Request Operations',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['SignBuffer', 'SignTx', 'Broadcast'],
  },
  [FeatureFlags.REQUEST_ENCODE_DECODE]: {
    name: 'Encode/Decode Memo Requests',
    description: 'Handle memo encoding and decoding requests (REQ-014, REQ-015, REQ-024)',
    release: 31,
    phase: '7 - Request Operations',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['Encode', 'Decode'],
  },

  // Phase 8: Deep Linking (R32-R34)
  [FeatureFlags.DEEP_LINK_STEEM_PROTOCOL]: {
    name: 'Steem Protocol Deep Links',
    description: 'Handle steem:// URIs for transfers, votes, delegations from external apps',
    release: 32,
    phase: '8 - Deep Linking',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['SteemUriHandler'],
  },
  [FeatureFlags.DEEP_LINK_KEYCHAIN_PROTOCOL]: {
    name: 'Keychain Protocol Deep Links',
    description: 'Handle steem-keychain:// URIs for browser open, add account, request signing',
    release: 33,
    phase: '8 - Deep Linking',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.BROWSER_WEBVIEW],
    components: ['KeychainUriHandler'],
  },
  [FeatureFlags.DEEP_LINK_QR_SHARING]: {
    name: 'QR Code Deep Links & Sharing',
    description: 'QR code scanning for deep links and shareable operation links',
    release: 34,
    phase: '8 - Deep Linking',
    riskLevel: 'low',
    dependencies: [FeatureFlags.DEEP_LINK_STEEM_PROTOCOL],
    components: ['QRDeepLinkScanner', 'ShareableLink'],
  },

  // Phase 9: Advanced Requests (R35-R38)
  [FeatureFlags.REQUEST_AUTHORITY]: {
    name: 'Authority Requests',
    description: 'Handle authority management requests (REQ-016 to REQ-019)',
    release: 36,
    phase: '9 - Advanced Requests',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: [
      'AddAccountAuthority',
      'RemoveAccountAuthority',
      'AddKeyAuthority',
      'RemoveKeyAuthority',
    ],
  },
  [FeatureFlags.REQUEST_ACCOUNT_OPS]: {
    name: 'Account Operation Requests',
    description: 'Handle createClaimedAccount and addAccount requests (REQ-020, REQ-021)',
    release: 37,
    phase: '9 - Advanced Requests',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['CreateClaimedAccount', 'AddAccount'],
  },
  [FeatureFlags.REQUEST_RECURRENT_CONVERT]: {
    name: 'Convert Requests',
    description:
      'Handle convert requests (REQ-023). recurrentTransfer removed — Hive-only operation.',
    release: 38,
    phase: '9 - Advanced Requests',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.REQUEST_MODAL],
    components: ['Convert'],
  },

  // Phase 10: Trust & Notifications (R39-R42)
  [FeatureFlags.TRUSTED_OPERATIONS]: {
    name: 'Trusted Operations',
    description: '"Don\'t ask again" feature for trusted dApps (TRU-001 to TRU-006)',
    release: 39,
    phase: '10 - Trust & Notifications',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.REQUEST_MODAL],
  },
  [FeatureFlags.ACTIVITY_NOTIFICATIONS]: {
    name: 'Activity Notifications',
    description: 'Social notifications (votes, replies, mentions) (ACT-001 to ACT-010)',
    release: 40,
    phase: '10 - Trust & Notifications',
    riskLevel: 'low',
    dependencies: [FeatureFlags.WALLET_BALANCE],
    screenRoutes: ['Notifications'],
    components: ['ActivityList'],
  },
  [FeatureFlags.TRANSACTION_HISTORY]: {
    name: 'Transaction History Notifications',
    description: 'Financial transaction history in notifications (TXH-001 to TXH-008)',
    release: 41,
    phase: '10 - Trust & Notifications',
    riskLevel: 'low',
    dependencies: [FeatureFlags.ACTIVITY_NOTIFICATIONS],
    screenRoutes: ['Notifications'],
    components: ['TransactionHistory'],
  },
  [FeatureFlags.PUSH_NOTIFICATIONS]: {
    name: 'Push Notifications',
    description: 'Expo push notifications setup and handling (PSH-001 to PSH-009)',
    release: 42,
    phase: '10 - Trust & Notifications',
    riskLevel: 'low',
    dependencies: [FeatureFlags.ACTIVITY_NOTIFICATIONS],
  },

  // Phase 11: Advanced Settings & Polish (R43-R46)
  [FeatureFlags.RPC_SETTINGS]: {
    name: 'RPC Settings',
    description: 'Configure custom RPC nodes (SET-009, SET-010, SET-011, API-002)',
    release: 43,
    phase: '11 - Advanced Settings & Polish',
    riskLevel: 'medium',
    dependencies: [FeatureFlags.SETTINGS_BASIC],
    screenRoutes: ['RPCSettings'],
  },
  [FeatureFlags.NOTIFICATION_SETTINGS]: {
    name: 'Notification Settings',
    description: 'Configure push notification preferences (SET-007)',
    release: 44,
    phase: '11 - Advanced Settings & Polish',
    riskLevel: 'low',
    dependencies: [FeatureFlags.PUSH_NOTIFICATIONS, FeatureFlags.SETTINGS_BASIC],
    screenRoutes: ['NotificationSettings'],
  },
  [FeatureFlags.APP_INFO_LEGAL]: {
    name: 'App Info & Legal',
    description: 'About screen, privacy policy, terms of service',
    release: 45,
    phase: '11 - Advanced Settings & Polish',
    riskLevel: 'low',
    dependencies: [FeatureFlags.SETTINGS_BASIC],
    screenRoutes: ['About'],
  },
  [FeatureFlags.CLEAR_DATA_ABOUT]: {
    name: 'Clear Data & About',
    description: 'Clear all data, version info (SET-012 to SET-015)',
    release: 46,
    phase: '11 - Advanced Settings & Polish',
    riskLevel: 'critical',
    dependencies: [FeatureFlags.SETTINGS_BASIC],
    screenRoutes: ['Settings'],
  },
};

// ============================================================================
// FEATURE FLAG CHECKING (with Override Support)
// ============================================================================

/**
 * Get all dependencies for a feature (recursive)
 */
const getAllDependencies = (
  flag: FeatureFlags,
  visited = new Set<FeatureFlags>(),
): Set<FeatureFlags> => {
  if (visited.has(flag)) {
    return visited;
  }
  visited.add(flag);

  const meta = Reflect.get(featureMetadata, flag);
  if (meta?.dependencies) {
    for (const dep of meta.dependencies) {
      getAllDependencies(dep, visited);
    }
  }

  return visited;
};

/**
 * Get all features that depend on a given feature (reverse dependencies)
 */
const getDependents = (flag: FeatureFlags): FeatureFlags[] => {
  const dependents: FeatureFlags[] = [];
  const metaMap = new Map<string, (typeof featureMetadata)[FeatureFlags]>(
    Object.entries(featureMetadata),
  );

  for (const feature of Object.values(FeatureFlags)) {
    const meta = metaMap.get(feature);
    if (meta?.dependencies.includes(flag)) {
      dependents.push(feature);
    }
  }

  return dependents;
};

// Cache for enabled features to avoid recalculating on every render
let _enabledFeaturesCache: Set<FeatureFlags> | null = null;
let _cacheRelease = -1;

/**
 * Get all enabled feature flags based on current release + overrides
 *
 * Logic:
 * 1. Start with release-based features
 * 2. Add FORCE_ENABLE features + their dependencies
 * 3. Remove FORCE_DISABLE features + their dependents
 *
 * MEMOIZED: Results are cached until CURRENT_RELEASE changes
 */
export const getEnabledFeatures = (): Set<FeatureFlags> => {
  // Return cached result if release hasn't changed
  if (_enabledFeaturesCache !== null && _cacheRelease === CURRENT_RELEASE) {
    return _enabledFeaturesCache;
  }

  const enabled = new Set<FeatureFlags>();

  // Step 1: Add all features up to current release
  for (let release = 1; release <= CURRENT_RELEASE; release++) {
    const features = Reflect.get(releaseFeatureMap, release) || [];
    features.forEach(feature => enabled.add(feature));
  }

  // Step 2: Add FORCE_ENABLE features and their dependencies
  for (const feature of FORCE_ENABLE) {
    const deps = getAllDependencies(feature);
    deps.forEach(dep => enabled.add(dep));
  }

  // Step 3: Remove FORCE_DISABLE features and their dependents
  const toDisable = new Set<FeatureFlags>();

  for (const feature of FORCE_DISABLE) {
    toDisable.add(feature);

    // Also disable anything that depends on this feature
    const collectDependents = (f: FeatureFlags) => {
      const dependents = getDependents(f);
      for (const dep of dependents) {
        if (!toDisable.has(dep)) {
          toDisable.add(dep);
          collectDependents(dep); // Recursive
        }
      }
    };
    collectDependents(feature);
  }

  toDisable.forEach(f => enabled.delete(f));

  // Cache the result
  _enabledFeaturesCache = enabled;
  _cacheRelease = CURRENT_RELEASE;

  return enabled;
};

/**
 * Clear the feature flags cache (useful for testing or hot-reloading)
 */
export const clearFeatureFlagsCache = (): void => {
  _enabledFeaturesCache = null;
  _cacheRelease = -1;
};

/**
 * Check if a feature flag is enabled
 */
export const isFeatureEnabled = (flag: FeatureFlags): boolean => {
  return getEnabledFeatures().has(flag);
};

/**
 * Check if a feature is force-enabled (for debugging)
 */
export const isForceEnabled = (flag: FeatureFlags): boolean => {
  return FORCE_ENABLE.includes(flag);
};

/**
 * Check if a feature is force-disabled (for debugging)
 */
export const isForceDisabled = (flag: FeatureFlags): boolean => {
  return FORCE_DISABLE.includes(flag);
};

/**
 * Get override status for a feature
 */
export const getOverrideStatus = (
  flag: FeatureFlags,
): 'force-enabled' | 'force-disabled' | 'release-based' => {
  if (FORCE_ENABLE.includes(flag)) {
    return 'force-enabled';
  }
  if (FORCE_DISABLE.includes(flag)) {
    return 'force-disabled';
  }
  return 'release-based';
};

/**
 * Validate overrides and return any warnings
 */
export const validateOverrides = (): string[] => {
  const warnings: string[] = [];

  // Check for conflicts (same feature in both lists)
  for (const feature of FORCE_ENABLE) {
    if (FORCE_DISABLE.includes(feature)) {
      warnings.push(
        `⚠️ "${feature}" is in both FORCE_ENABLE and FORCE_DISABLE. FORCE_DISABLE takes priority.`,
      );
    }
  }

  // Check if disabled features break enabled ones
  for (const disabled of FORCE_DISABLE) {
    const dependents = getDependents(disabled);
    for (const dep of dependents) {
      if (FORCE_ENABLE.includes(dep)) {
        warnings.push(
          `⚠️ "${dep}" depends on disabled feature "${disabled}". It will be disabled too.`,
        );
      }
    }
  }

  return warnings;
};

/**
 * Check if a feature's dependencies are met
 */
export const areDependenciesMet = (flag: FeatureFlags): boolean => {
  const meta = Reflect.get(featureMetadata, flag);
  if (!meta.dependencies.length) {
    return true;
  }

  const enabled = getEnabledFeatures();
  return meta.dependencies.every(dep => enabled.has(dep));
};

/**
 * Check if a screen route is enabled
 */
export const isScreenEnabled = (routeName: string): boolean => {
  const enabled = getEnabledFeatures();
  const metaMap = new Map<string, (typeof featureMetadata)[FeatureFlags]>(
    Object.entries(featureMetadata),
  );

  for (const flag of Object.values(FeatureFlags)) {
    const meta = metaMap.get(flag);
    if (meta?.screenRoutes?.includes(routeName)) {
      if (enabled.has(flag)) {
        return true;
      }
    }
  }

  // Default: allow if no feature gates it
  return true;
};

/**
 * Get release info for display
 */
export const getReleaseInfo = () => {
  const warnings = validateOverrides();

  return {
    currentRelease: CURRENT_RELEASE,
    totalReleases: TOTAL_RELEASES,
    releaseCycleDays: RELEASE_CYCLE_DAYS,
    enabledFeatures: Array.from(getEnabledFeatures()),
    nextRelease: CURRENT_RELEASE < TOTAL_RELEASES ? CURRENT_RELEASE + 1 : null,
    progress: Math.round((CURRENT_RELEASE / TOTAL_RELEASES) * 100),
    // Override info
    forceEnabled: FORCE_ENABLE,
    forceDisabled: FORCE_DISABLE,
    hasOverrides: FORCE_ENABLE.length > 0 || FORCE_DISABLE.length > 0,
    overrideWarnings: warnings,
  };
};

/**
 * Get features for a specific release
 */
export const getFeaturesForRelease = (release: number): FeatureMetadata[] => {
  const flags = Reflect.get(releaseFeatureMap, release) || [];
  return flags.map(flag => Reflect.get(featureMetadata, flag));
};

/**
 * Get the phase name for a release
 *
 * Optimized 43-release schedule:
 * - Phase 1 (R1-R6): Core Foundation (includes Wallet, Account Switch, Prices)
 * - Phase 2 (R7-R9): Basic Transactions
 * - Phase 3 (R10-R13): History & Advanced Power
 * - Phase 4 (R14-R19): Savings & Governance
 * - Phase 5 (R20-R22): Browser
 * - Phase 6 (R23-R26): Keychain Bridge & Initial Requests
 * - Phase 7 (R27-R31): Request Operations
 * - Phase 8 (R32-R35): Advanced Requests
 * - Phase 9 (R36-R39): Trust & Notifications
 * - Phase 10 (R40-R43): Advanced Settings
 */
export const getPhaseForRelease = (release: number): string => {
  if (release <= 6) {
    return 'Phase 1: Core Foundation';
  }
  if (release <= 9) {
    return 'Phase 2: Basic Transactions';
  }
  if (release <= 13) {
    return 'Phase 3: History & Power';
  }
  if (release <= 19) {
    return 'Phase 4: Savings & Governance';
  }
  if (release <= 22) {
    return 'Phase 5: Browser';
  }
  if (release <= 26) {
    return 'Phase 6: Keychain Bridge';
  }
  if (release <= 31) {
    return 'Phase 7: Request Operations';
  }
  if (release <= 35) {
    return 'Phase 8: Advanced Requests';
  }
  if (release <= 39) {
    return 'Phase 9: Trust & Notifications';
  }
  return 'Phase 10: Advanced Settings';
};

export default {
  CURRENT_RELEASE,
  TOTAL_RELEASES,
  RELEASE_CYCLE_DAYS,
  FORCE_ENABLE,
  FORCE_DISABLE,
  FeatureFlags,
  releaseFeatureMap,
  featureMetadata,
  getEnabledFeatures,
  clearFeatureFlagsCache,
  isFeatureEnabled,
  isForceEnabled,
  isForceDisabled,
  getOverrideStatus,
  validateOverrides,
  areDependenciesMet,
  isScreenEnabled,
  getReleaseInfo,
  getFeaturesForRelease,
  getPhaseForRelease,
};
