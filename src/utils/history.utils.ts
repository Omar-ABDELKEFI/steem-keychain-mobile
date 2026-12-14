/**
 * history.utils.ts
 *
 * Shared helpers for displaying account history operations.
 * Used by both WalletScreen (Recent Activity) and AccountHistoryScreen.
 */

import {Ionicons} from '@expo/vector-icons';
import {vestsToSp} from '@/utils/steemLibs.utils';

// ============================================================================
// OPERATION ICON MAPPING
// ============================================================================

/** Map operation type to Ionicon name (all icons use theme.primary) */
export const OPERATION_ICONS: Record<string, string> = {
  // Transfers
  transfer: 'swap-horizontal',
  transfer_to_savings: 'lock-closed',
  transfer_from_savings: 'lock-open',
  cancel_transfer_from_savings: 'close-circle',
  fill_transfer_from_savings: 'shield-outline',
  convert: 'repeat-outline',
  fill_convert_request: 'repeat-outline',
  escrow_transfer: 'shield-half-outline',
  escrow_approve: 'checkmark-circle-outline',
  escrow_dispute: 'alert-circle-outline',
  escrow_release: 'log-out-outline',
  // Votes
  vote: 'heart',
  // Rewards
  curation_reward: 'star',
  author_reward: 'ribbon-outline',
  producer_reward: 'server-outline',
  claim_reward_balance: 'gift',
  comment_benefactor_reward: 'heart-circle-outline',
  liquidity_reward: 'water-outline',
  interest: 'cash-outline',
  proposal_pay: 'briefcase-outline',
  sps_fund: 'cash-outline',
  // Power
  transfer_to_vesting: 'trending-up',
  withdraw_vesting: 'trending-down',
  fill_vesting_withdraw: 'download-outline',
  delegate_vesting_shares: 'git-compare-outline',
  return_vesting_delegation: 'return-down-back-outline',
  set_withdraw_vesting_route: 'git-branch-outline',
  // Witness
  account_witness_vote: 'shield-checkmark',
  account_witness_proxy: 'person-circle',
  witness_update: 'create-outline',
  witness_set_properties: 'options-outline',
  feed_publish: 'bar-chart-outline',
  shutdown_witness: 'power-outline',
  // Social
  comment: 'chatbubble',
  delete_comment: 'trash-outline',
  custom_json: 'code-slash',
  custom: 'code-outline',
  comment_options: 'options-outline',
  // Account
  account_create: 'person-add',
  account_create_with_delegation: 'person-add-outline',
  account_update: 'settings-outline',
  account_update2: 'settings-outline',
  create_claimed_account: 'person-add',
  claim_account: 'key-outline',
  change_recovery_account: 'swap-horizontal-outline',
  recover_account: 'refresh-outline',
  request_account_recovery: 'help-circle-outline',
  decline_voting_rights: 'remove-circle-outline',
  fill_order: 'swap-horizontal',
  limit_order_create: 'cart-outline',
  limit_order_create2: 'cart-outline',
  limit_order_cancel: 'close-circle',
  create_proposal: 'document-text-outline',
  remove_proposal: 'document-text-outline',
  update_proposal_votes: 'thumbs-up-outline',
  hardfork: 'hardware-chip-outline',
  hardfork23: 'hardware-chip-outline',
  pow: 'flash-outline',
  pow2: 'flash-outline',
};

/** Compact display config for Recent Activity widget (WalletScreen) */
export const OP_DISPLAY: Record<string, {icon: keyof typeof Ionicons.glyphMap; label: string}> = {
  // Transfers
  transfer: {icon: 'swap-horizontal', label: 'Transfer'},
  transfer_to_savings: {icon: 'lock-closed', label: 'Savings Deposit'},
  transfer_from_savings: {icon: 'lock-open', label: 'Savings Withdraw'},
  cancel_transfer_from_savings: {icon: 'close-circle', label: 'Cancel Savings'},
  fill_transfer_from_savings: {icon: 'shield-outline', label: 'Savings Filled'},
  convert: {icon: 'repeat-outline', label: 'Convert'},
  fill_convert_request: {icon: 'repeat-outline', label: 'Conversion Filled'},
  escrow_transfer: {icon: 'shield-half-outline', label: 'Escrow Transfer'},
  escrow_approve: {icon: 'checkmark-circle-outline', label: 'Escrow Approve'},
  escrow_dispute: {icon: 'alert-circle-outline', label: 'Escrow Dispute'},
  escrow_release: {icon: 'log-out-outline', label: 'Escrow Release'},
  // Votes
  vote: {icon: 'heart', label: 'Vote'},
  // Rewards
  claim_reward_balance: {icon: 'gift', label: 'Claim Rewards'},
  curation_reward: {icon: 'star', label: 'Curation Reward'},
  author_reward: {icon: 'ribbon', label: 'Author Reward'},
  producer_reward: {icon: 'server', label: 'Witness Reward'},
  comment_benefactor_reward: {icon: 'heart-circle-outline', label: 'Benefactor Reward'},
  liquidity_reward: {icon: 'water-outline', label: 'Liquidity Reward'},
  interest: {icon: 'cash-outline', label: 'SBD Interest'},
  proposal_pay: {icon: 'briefcase-outline', label: 'Proposal Payment'},
  sps_fund: {icon: 'cash-outline', label: 'SPS Fund'},
  // Power
  transfer_to_vesting: {icon: 'trending-up', label: 'Power Up'},
  withdraw_vesting: {icon: 'trending-down', label: 'Power Down'},
  fill_vesting_withdraw: {icon: 'download-outline', label: 'Power Down Fill'},
  delegate_vesting_shares: {icon: 'git-compare-outline', label: 'Delegation'},
  return_vesting_delegation: {icon: 'return-down-back-outline', label: 'Delegation Return'},
  set_withdraw_vesting_route: {icon: 'git-branch-outline', label: 'Withdraw Route'},
  // Witness
  account_witness_vote: {icon: 'people', label: 'Witness Vote'},
  account_witness_proxy: {icon: 'person-circle', label: 'Witness Proxy'},
  witness_update: {icon: 'create-outline', label: 'Witness Update'},
  witness_set_properties: {icon: 'options-outline', label: 'Witness Props'},
  feed_publish: {icon: 'bar-chart-outline', label: 'Price Feed'},
  shutdown_witness: {icon: 'power-outline', label: 'Witness Shutdown'},
  // Social
  comment: {icon: 'chatbubble', label: 'Post/Comment'},
  delete_comment: {icon: 'trash-outline', label: 'Delete Post'},
  custom_json: {icon: 'code-slash', label: 'Custom JSON'},
  custom: {icon: 'code-outline', label: 'Custom'},
  comment_options: {icon: 'options-outline', label: 'Post Options'},
  // Account
  account_create: {icon: 'person-add', label: 'Account Create'},
  account_create_with_delegation: {icon: 'person-add-outline', label: 'Account Create'},
  account_update: {icon: 'settings-outline', label: 'Account Update'},
  account_update2: {icon: 'settings-outline', label: 'Account Update'},
  create_claimed_account: {icon: 'person-add', label: 'Create Account'},
  claim_account: {icon: 'key-outline', label: 'Claim Account'},
  change_recovery_account: {icon: 'swap-horizontal-outline', label: 'Recovery Change'},
  recover_account: {icon: 'refresh-outline', label: 'Account Recovery'},
  request_account_recovery: {icon: 'help-circle-outline', label: 'Recovery Request'},
  decline_voting_rights: {icon: 'remove-circle-outline', label: 'Voting Rights'},
  fill_order: {icon: 'swap-horizontal', label: 'Filled Order'},
  limit_order_create: {icon: 'cart-outline', label: 'Limit Order'},
  limit_order_create2: {icon: 'cart-outline', label: 'Limit Order'},
  limit_order_cancel: {icon: 'close-circle', label: 'Cancel Order'},
  create_proposal: {icon: 'document-text-outline', label: 'Create Proposal'},
  remove_proposal: {icon: 'document-text-outline', label: 'Remove Proposal'},
  update_proposal_votes: {icon: 'thumbs-up-outline', label: 'Proposal Vote'},
  hardfork: {icon: 'hardware-chip-outline', label: 'Hardfork'},
  hardfork23: {icon: 'hardware-chip-outline', label: 'Hardfork 23'},
  pow: {icon: 'flash-outline', label: 'Proof of Work'},
  pow2: {icon: 'flash-outline', label: 'Proof of Work'},
};

export const DEFAULT_OP_DISPLAY = {
  icon: 'ellipsis-horizontal' as keyof typeof Ionicons.glyphMap,
  label: 'Operation',
};

// ============================================================================
// ICON HELPER
// ============================================================================

/** Get the icon name for an operation type (falls back to ellipsis) */
export function getOperationIcon(type: string): string {
  return Reflect.get(OPERATION_ICONS, type) || 'ellipsis-horizontal';
}

/**
 * Get direction-aware icon for an operation.
 * For transfers, returns different icons for sent vs received.
 * Falls back to static OPERATION_ICONS for non-directional ops.
 */
export function getOperationIconForOp(
  op: [string, Record<string, unknown>],
  account: string,
): string {
  const [type, data] = op;

  switch (type) {
    case 'transfer':
      return data.from === account ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline';
    case 'transfer_to_savings':
      return data.from === account ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline';
    default:
      return Reflect.get(OPERATION_ICONS, type) || 'ellipsis-horizontal';
  }
}

/**
 * Get direction-aware display config for an operation.
 * For transfers, shows "Sent" / "Received" with distinct icons.
 * Falls back to static OP_DISPLAY for non-directional ops.
 */
export function getOpDisplayForOp(
  op: [string, Record<string, unknown>],
  account: string,
): {icon: keyof typeof Ionicons.glyphMap; label: string} {
  const [type, data] = op;

  switch (type) {
    case 'transfer':
      if (data.from === account) {
        return {icon: 'arrow-up-circle-outline', label: 'Sent'};
      }
      return {icon: 'arrow-down-circle-outline', label: 'Received'};
    case 'transfer_to_savings':
      if (data.from === account) {
        return {icon: 'arrow-up-circle-outline', label: 'Savings Deposit'};
      }
      return {icon: 'arrow-down-circle-outline', label: 'Savings Received'};
    default:
      return Reflect.get(OP_DISPLAY, type) || DEFAULT_OP_DISPLAY;
  }
}

// ============================================================================
// DESCRIPTION HELPER
// ============================================================================

/**
 * Build a human-readable description from an operation.
 * Works with both the SDS [opType, opData] tuple format
 * and the legacy HistoryEntry {type, data} format.
 */
export function getOperationDescription(
  op: [string, Record<string, unknown>],
  account: string,
): string {
  const [type, data] = op;

  switch (type) {
    case 'transfer':
      if (data.from === account) {
        return `Sent ${data.amount as string} to @${data.to as string}`;
      }
      return `Received ${data.amount as string} from @${data.from as string}`;

    case 'transfer_to_vesting':
      if (data.from !== data.to && data.to !== account) {
        return `Powered up ${data.amount as string} to @${data.to as string}`;
      }
      return `Powered up ${data.amount as string}`;

    case 'withdraw_vesting': {
      const vestStr =
        typeof data.vesting_shares === 'string' ? data.vesting_shares.split(' ')[0] : '0';
      const vestAmount = parseFloat(vestStr) || 0;
      if (vestAmount === 0) {
        return 'Cancelled power down';
      }
      return 'Started power down';
    }

    case 'fill_vesting_withdraw':
      return `Power down received: ${data.deposited as string}`;

    case 'transfer_to_savings':
      return `Deposited ${data.amount as string} to savings`;

    case 'transfer_from_savings':
      return `Withdrew ${data.amount as string} from savings`;

    case 'cancel_transfer_from_savings':
      return 'Cancelled savings withdrawal';

    case 'vote': {
      const weightVal = Number(data.weight);
      const weight = Math.abs(weightVal / 100).toFixed(0);
      if (data.author === account) {
        if (weightVal === 0) {
          return `@${data.voter as string} unvoted your post`;
        }
        return `@${data.voter as string} ${weightVal > 0 ? 'upvoted' : 'downvoted'} your post (${weight}%)`;
      }
      if (weightVal === 0) {
        return `Unvoted @${data.author as string}`;
      }
      return `${weightVal > 0 ? 'Upvoted' : 'Downvoted'} @${data.author as string} (${weight}%)`;
    }

    case 'claim_reward_balance': {
      const rewards: string[] = [];
      if (data.reward_steem && data.reward_steem !== '0.000 STEEM') {
        rewards.push(data.reward_steem as string);
      }
      if (data.reward_sbd && data.reward_sbd !== '0.000 SBD') {
        rewards.push(data.reward_sbd as string);
      }
      if (data.reward_vests && data.reward_vests !== '0.000000 VESTS') {
        const sp = vestsToSp(data.reward_vests as string);
        rewards.push(`${sp} SP`);
      }
      return `Claimed ${rewards.join(', ') || 'rewards'}`;
    }

    case 'curation_reward': {
      const curSp = data.reward ? vestsToSp(data.reward as string | number) : '0';
      return `Curation reward: ${curSp} SP \u00b7 @${data.comment_author as string}`;
    }

    case 'author_reward': {
      const payouts: string[] = [];
      if (data.sbd_payout && data.sbd_payout !== '0.000 SBD') {
        payouts.push(data.sbd_payout as string);
      }
      if (data.steem_payout && data.steem_payout !== '0.000 STEEM') {
        payouts.push(data.steem_payout as string);
      }
      if (data.vesting_payout && data.vesting_payout !== '0.000000 VESTS') {
        const sp = vestsToSp(data.vesting_payout as string);
        payouts.push(`${sp} SP`);
      }
      return payouts.length > 0 ? `Author reward: ${payouts.join(', ')}` : 'Author reward';
    }

    case 'producer_reward': {
      const prodSp = data.vesting_shares ? vestsToSp(data.vesting_shares as string) : '0';
      return `Witness reward: ${prodSp} SP`;
    }

    case 'delegate_vesting_shares': {
      const vestStr =
        typeof data.vesting_shares === 'string' ? data.vesting_shares.split(' ')[0] : '0';
      const vests = parseFloat(vestStr) || 0;
      if (vests === 0) {
        return data.delegator === account
          ? `Removed delegation to @${data.delegatee as string}`
          : `@${data.delegator as string} removed delegation`;
      }
      const rawVests = typeof data.vesting_shares === 'string' ? data.vesting_shares : '0 VESTS';
      const delSp = vestsToSp(rawVests);
      return data.delegator === account
        ? `Delegated ${delSp} SP to @${data.delegatee as string}`
        : `Received ${delSp} SP from @${data.delegator as string}`;
    }

    case 'account_witness_vote':
      return `${data.approve ? 'Voted for' : 'Unvoted'} witness @${data.witness as string}`;

    case 'account_witness_proxy':
      if (!data.proxy) {
        return 'Cleared witness proxy';
      }
      return `Set @${data.proxy as string} as witness proxy`;

    case 'comment':
      if (data.parent_author) {
        return `Replied to @${data.parent_author as string}`;
      }
      return data.title ? `Published "${data.title as string}"` : 'Published a post';

    case 'delete_comment':
      return 'Deleted post/comment';

    case 'claim_account':
      return 'Claimed account creation token';

    case 'custom_json': {
      try {
        const parsed = (
          typeof data.json === 'string' ? JSON.parse(data.json) : data.json
        ) as unknown;
        if (data.id === 'follow' && Array.isArray(parsed)) {
          const [action, payload] = parsed as [
            string,
            {what?: string[]; following?: string; author?: string},
          ];
          if (action === 'follow' && payload?.what?.includes('blog')) {
            return `Followed @${payload.following ?? 'unknown'}`;
          }
          if (action === 'follow' && payload?.what?.length === 0) {
            return `Unfollowed @${payload.following ?? 'unknown'}`;
          }
          if (action === 'reblog') {
            return `Reblogged @${payload?.author ?? 'unknown'}'s post`;
          }
        }
      } catch {
        // Ignore JSON parse errors
      }
      return data.id ? `Custom: ${data.id as string}` : 'Custom operation';
    }

    case 'fill_order':
      return `Filled order: ${data.current_pays as string} for ${data.open_pays as string}`;

    case 'limit_order_create':
      return `Created order: selling ${data.amount_to_sell as string}`;

    case 'limit_order_cancel':
      return 'Cancelled open order';

    // --- New: Transfers ---
    case 'fill_transfer_from_savings':
      return `Savings transfer completed: ${data.amount as string}`;

    case 'convert':
      return `Initiated conversion of ${data.amount as string}`;

    case 'fill_convert_request':
      return `Conversion filled: ${data.amount_out as string}`;

    case 'escrow_transfer':
      return `Escrow transfer to @${data.to as string}: ${(data.sbd_amount || data.steem_amount) as string}`;

    case 'escrow_approve':
      return `${data.approve ? 'Approved' : 'Rejected'} escrow #${data.escrow_id as string}`;

    case 'escrow_dispute':
      return `Disputed escrow #${data.escrow_id as string}`;

    case 'escrow_release':
      return `Released escrow #${data.escrow_id as string}: ${(data.sbd_amount || data.steem_amount) as string}`;

    // --- New: Rewards ---
    case 'comment_benefactor_reward': {
      const benSp = data.reward ? vestsToSp(data.reward as string) : null;
      return benSp
        ? `Benefactor reward: ${benSp} SP from @${data.author as string}`
        : `Benefactor reward from @${data.author as string}`;
    }

    case 'liquidity_reward':
      return `Liquidity reward: ${data.payout as string}`;

    case 'interest':
      return `SBD interest: ${data.interest as string}`;

    case 'proposal_pay':
      return `Proposal payment: ${data.payment as string}`;

    case 'sps_fund':
      return `SPS fund: ${data.additional_funds as string}`;

    // --- New: Power ---
    case 'return_vesting_delegation': {
      const retSp = data.vesting_shares ? vestsToSp(data.vesting_shares as string) : null;
      return retSp ? `Delegation returned: ${retSp} SP` : 'Delegation returned';
    }

    case 'set_withdraw_vesting_route': {
      const pct =
        data.percent !== null && data.percent !== undefined ? Number(data.percent) / 100 : 0;
      return `Set power down route to @${data.to_account as string} (${pct as unknown as string}%)`;
    }

    // --- New: Witness ---
    case 'witness_update':
      return 'Updated witness properties';

    case 'witness_set_properties':
      return 'Set witness properties';

    case 'feed_publish':
      return `Published price feed: ${(data.exchange_rate as Record<string, unknown>)?.base as string}`;

    case 'shutdown_witness':
      return 'Witness shutdown';

    // --- New: Social ---
    case 'custom':
      return data.id ? `Custom: ${data.id as string}` : 'Custom operation';

    case 'comment_options':
      return `Set post options for "${data.permlink as string}"`;

    // --- New: Account ---
    case 'account_create_with_delegation':
      return `Created @${data.new_account_name as string} with delegation`;

    case 'account_update2':
      return 'Updated account settings';

    case 'create_claimed_account':
      return `Created @${data.new_account_name as string} from token`;

    case 'change_recovery_account':
      return `Changed recovery account to @${data.new_recovery_account as string}`;

    case 'recover_account':
      return `Recovered account @${data.account_to_recover as string}`;

    case 'request_account_recovery':
      return `Requested recovery for @${data.account_to_recover as string}`;

    case 'decline_voting_rights':
      return `${data.decline ? 'Declined' : 'Restored'} voting rights`;

    case 'limit_order_create2':
      return `Created order: selling ${data.amount_to_sell as string}`;

    case 'create_proposal':
      return `Created proposal: "${data.subject as string}"`;

    case 'remove_proposal':
      return 'Removed proposal';

    case 'update_proposal_votes':
      return `${data.approve ? 'Voted for' : 'Unvoted'} proposal(s)`;

    case 'hardfork':
      return `Hardfork ${data.hardfork_id as string}`;

    case 'hardfork23':
      return 'Hardfork 23 operation';

    case 'pow':
    case 'pow2':
      return 'Proof of work';

    default:
      return type.replace(/_/g, ' ');
  }
}

// ============================================================================
// TIME FORMATTING HELPERS
// ============================================================================

// ============================================================================
// OWN-ACTION FILTER
// ============================================================================

/**
 * Returns true if the operation was initiated BY the account.
 * Filters out noise from other users' actions that appear in our history
 * (e.g., someone voting on our post, someone replying to us).
 *
 * Financially relevant incoming events (transfers, delegations, rewards)
 * are always kept — only social noise is filtered.
 */
export function isOwnAction(op: [string, Record<string, unknown>], account: string): boolean {
  const [type, data] = op;
  switch (type) {
    case 'vote':
      // Keep only votes I cast, not votes others cast on my posts
      return data.voter === account;
    case 'comment':
      // Keep only posts/replies I authored, not others replying to me
      return data.author === account;
    default:
      // All other ops (transfers, rewards, delegations, etc.) are kept
      return true;
  }
}

// ============================================================================
// TIME FORMATTING HELPERS
// ============================================================================

/**
 * Format a unix timestamp (seconds) to relative time (e.g. "2h ago", "3d ago").
 * Used for compact displays like Recent Activity and history list items.
 */
export function formatRelativeTime(unixTimestamp: number): string {
  if (!unixTimestamp || isNaN(unixTimestamp) || !Number.isFinite(unixTimestamp)) {
    return 'just now';
  }
  const now = Math.floor(Date.now() / 1000);
  const diff = now - unixTimestamp;

  if (diff < 0) {
    return 'just now';
  }
  if (diff < 60) {
    return 'just now';
  }
  if (diff < 3600) {
    return `${Math.floor(diff / 60).toString()}m ago`;
  }
  if (diff < 86400) {
    return `${Math.floor(diff / 3600).toString()}h ago`;
  }
  if (diff < 604800) {
    return `${Math.floor(diff / 86400).toString()}d ago`;
  }
  return new Date(unixTimestamp * 1000).toLocaleDateString();
}

/**
 * Format an ISO timestamp string (from blockchain API) to relative time.
 * Converts to unix seconds then delegates to formatRelativeTime.
 */
export function formatIsoTimestamp(isoTimestamp: string): string {
  if (!isoTimestamp || typeof isoTimestamp !== 'string') {
    return 'just now';
  }
  const normalized = isoTimestamp.endsWith('Z') ? isoTimestamp : `${isoTimestamp}Z`;
  const date = new Date(normalized);
  if (isNaN(date.getTime())) {
    return 'just now';
  }
  const unixSeconds = Math.floor(date.getTime() / 1000);
  return formatRelativeTime(unixSeconds);
}
