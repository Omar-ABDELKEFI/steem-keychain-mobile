/**
 * Navigation Param List Types
 *
 * Centralized navigation types to prevent circular dependencies between
 * navigator definitions and individual screen components.
 */

export interface AuthStackParamList extends Record<string, object | undefined> {
  Intro: undefined;
  Signup: undefined;
  Unlock: undefined;
  AddAccount: {importData?: Record<string, unknown>} | undefined;
  AddAccountByKey: undefined;
  AddAccountByMaster: undefined;
  ScanQR: {onScan?: (data: string) => void} | undefined;
}

export interface MainStackParamList extends Record<string, object | undefined> {
  Wallet: undefined;
  AddAccount: {importData?: Record<string, unknown>} | undefined;
  AddAccountByKey: undefined;
  AddAccountByMaster: undefined;
  ScanQR: {onScan?: (data: string) => void} | undefined;
  UniversalScanner: undefined;
  ManageAccounts: undefined;
  Settings: undefined;
  RPCSettings: undefined;
  NotificationSettings: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  Notifications: undefined;
  Transfer: {to?: string; amount?: string; currency?: 'STEEM' | 'SBD'; memo?: string} | undefined;
  Receive: undefined;
  PowerUp: undefined;
  Delegate: undefined;
  Delegations: undefined;
  Browser: {url?: string} | undefined;
  WitnessVoting: undefined;
  Proxy: undefined;
  Savings: undefined;
  PowerDown: undefined;
  AccountHistory: undefined;
  Proposals: undefined;
}
