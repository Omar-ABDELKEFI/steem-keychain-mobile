/**
 * SteemDataService
 *
 * Unified service for fetching data from SDS (Steem Data Services) API.
 * Handles notifications, transfers, delegations, and account history.
 *
 * @see https://sds.steemworld.org
 *
 * Key Architecture Decisions:
 * - Wallet Data (transfers, power ops, delegations): Financial ledger, NO read/unread concept
 * - Activity Data (votes, replies, mentions, follows, resteems): Social notifications WITH read/unread
 */

import {Logger} from '@/services/logging';
import {fetchWithTimeout as sharedFetchWithTimeout} from '@/utils/fetch.utils';
import {
  SdsNotification,
  SdsTransfer,
  SdsDelegation,
  SdsUnreadSummary,
  SdsApiResponse,
  TransferType,
  NotificationType,
  WalletTransaction,
  SdsAccountOperation,
} from '@/shared/types/sds.interface';
import {SDS_ENDPOINTS} from '@/config/endpoints';

const SDS_BASE = SDS_ENDPOINTS.primary;
const REQUEST_TIMEOUT = 15000;

const SNAKE_TO_CAMEL_RE = /_([a-z])/g;
const inFlightJsonRequests = new Map<string, Promise<unknown>>();

/**
 * Parse SDS column-based response into array of objects.
 * Precomputes camelCase column names once per response instead of per cell.
 */
export function parseRows<T>(result: {cols: Record<string, number>; rows: unknown[][]}): T[] {
  if (!result?.cols || !result?.rows || result.rows.length === 0) {
    return [];
  }

  const colEntries: [string, number][] = Object.entries(result.cols).map(([key, index]) => [
    key.includes('_')
      ? key.replace(SNAKE_TO_CAMEL_RE, (_, letter: string) => letter.toUpperCase())
      : key,
    index,
  ]);

  const parsed: T[] = [];
  for (const row of result.rows) {
    const obj: Record<string, unknown> = {};
    for (const [camelKey, colIndex] of colEntries) {
      Reflect.set(obj, camelKey, Reflect.get(row, colIndex));
    }
    parsed.push(obj as T);
  }
  return parsed;
}

function mapNotifications(rawRows: Record<string, unknown>[]): SdsNotification[] {
  return rawRows.map(n => ({
    id: Number(n.id),
    time: Number(n.time),
    type: n.type as NotificationType,
    isRead: n.isRead === 1 || n.is_read === 1,
    isUpdate: n.isUpdate === 1 || n.is_update === 1,
    account: (n.account as string) || '',
    author: (n.author as string) || '',
    permlink: (n.permlink as string) || '',
    linkDepth: Number(n.linkDepth ?? n.link_depth ?? 0),
    votedRshares: Number(n.votedRshares ?? n.voted_rshares ?? 0),
  }));
}

/**
 * Fetch and parse JSON from an SDS GET endpoint with timeout, retry,
 * and concurrent in-flight request coalescing.
 */
async function fetchJsonWithTimeout<T>(
  url: string,
  timeout: number = REQUEST_TIMEOUT,
  maxRetries = 3,
): Promise<T> {
  const existing = inFlightJsonRequests.get(url);
  if (existing) {
    return existing as Promise<T>;
  }

  const requestPromise = (async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await sharedFetchWithTimeout(url, {}, timeout);
        if (!response.ok) {
          throw new Error(`HTTP ${String(response.status)}`);
        }
        return (await response.json()) as T;
      } catch (error: unknown) {
        lastError = error;
        if (error instanceof Error && error.name === 'AbortError') {
          lastError = new Error(`Request timed out after ${String(timeout)}ms: ${url}`);
        }
        if (attempt < maxRetries - 1) {
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        }
      }
    }
    throw lastError;
  })().finally(() => {
    inFlightJsonRequests.delete(url);
  });

  inFlightJsonRequests.set(url, requestPromise);
  return requestPromise;
}

class SteemDataServiceClass {
  // ============================================================================
  // ACTIVITY NOTIFICATIONS (Social - has read/unread status)
  // ============================================================================

  /**
   * Get social notifications (votes, replies, mentions, follows, resteems)
   *
   * @param account - Steem account name
   * @param status - 'all' | 'new' (unread) | 'old' (read)
   * @param limit - Max notifications to fetch
   * @param offset - Pagination offset
   */
  async getNotifications(
    account: string,
    status: 'all' | 'new' | 'old' = 'all',
    limit = 50,
    offset = 0,
  ): Promise<SdsNotification[]> {
    try {
      const url = `${SDS_BASE}/notifications_api/getNotificationsByStatus/${account}/${status}/${String(limit)}/${String(offset)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        Logger.error('[SDS] getNotifications error', data);
        return [];
      }

      // Parse the column-based response
      const notifications = parseRows<Record<string, unknown>>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );

      return mapNotifications(notifications);
    } catch (error) {
      Logger.error('[SDS] Failed to fetch notifications', error);
      return [];
    }
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(account: string): Promise<number> {
    try {
      const url = `${SDS_BASE}/notifications_api/getUnreadCount/${account}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0) {
        return 0;
      }
      return (data.result as number) ?? 0;
    } catch (error) {
      Logger.error('[SDS] Failed to fetch unread count', error);
      return 0;
    }
  }

  /**
   * Get unread notification summary by type
   * Returns: { total, follow, mention, reply, resteem, vote }
   */
  async getUnreadSummary(account: string): Promise<SdsUnreadSummary> {
    try {
      const url = `${SDS_BASE}/notifications_api/getUnreadSummary/${account}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return {total: 0, follow: 0, mention: 0, reply: 0, resteem: 0, vote: 0};
      }

      return data.result as SdsUnreadSummary;
    } catch (error) {
      Logger.error('[SDS] Failed to fetch unread summary', error);
      return {total: 0, follow: 0, mention: 0, reply: 0, resteem: 0, vote: 0};
    }
  }

  /**
   * Get notifications by specific type
   */
  async getNotificationsByType(
    account: string,
    type: NotificationType,
    limit = 30,
    offset = 0,
  ): Promise<SdsNotification[]> {
    try {
      const url = `${SDS_BASE}/notifications_api/getNotificationsByType/${account}/${type}/${String(limit)}/${String(offset)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      const notifications = parseRows<Record<string, unknown>>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
      return mapNotifications(notifications);
    } catch (error) {
      Logger.error(`[SDS] Failed to fetch ${type} notifications`, error);
      return [];
    }
  }

  // ============================================================================
  // WALLET TRANSACTIONS (Financial Ledger - NO read/unread concept)
  // ============================================================================

  /**
   * Get incoming transfers to an account
   */
  async getIncomingTransfers(
    account: string,
    type: TransferType = 'transfer',
    limit = 50,
    offset = 0,
  ): Promise<SdsTransfer[]> {
    try {
      // Note: orderDir must be uppercase (DESC, ASC)
      const url = `${SDS_BASE}/transfers_api/getTransfersByTypeTo/${type}/${account}/time/DESC/${String(limit)}/${String(offset)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<SdsTransfer>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch incoming transfers', error);
      return [];
    }
  }

  /**
   * Get outgoing transfers from an account
   */
  async getOutgoingTransfers(
    account: string,
    type: TransferType = 'transfer',
    limit = 50,
    offset = 0,
  ): Promise<SdsTransfer[]> {
    try {
      const url = `${SDS_BASE}/transfers_api/getTransfersByTypeFrom/${type}/${account}/time/DESC/${String(limit)}/${String(offset)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<SdsTransfer>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch outgoing transfers', error);
      return [];
    }
  }

  /**
   * Get all wallet transactions (unified view)
   * Combines: transfers, power ups, power downs, savings
   */
  async getWalletHistory(account: string, limit = 50): Promise<WalletTransaction[]> {
    try {
      // Fetch multiple transaction types in parallel
      const [
        incomingTransfers,
        outgoingTransfers,
        powerUpsIn,
        powerUpsOut,
        powerDowns,
        savingsIn,
        savingsOut,
        savingsDepositsOut,
      ] = await Promise.all([
        this.getIncomingTransfers(account, 'transfer', limit),
        this.getOutgoingTransfers(account, 'transfer', limit),
        this.getIncomingTransfers(account, 'transfer_to_vesting', limit),
        this.getOutgoingTransfers(account, 'transfer_to_vesting', limit),
        this.getOutgoingTransfers(account, 'withdraw_vesting', limit),
        this.getIncomingTransfers(account, 'transfer_to_savings', limit),
        this.getOutgoingTransfers(account, 'transfer_from_savings', limit),
        this.getOutgoingTransfers(account, 'transfer_to_savings', limit),
      ]);

      const transactions: WalletTransaction[] = [];

      // Map incoming transfers
      incomingTransfers.forEach((t, i) => {
        transactions.push({
          id: `transfer-in-${String(t.time)}-${t.from}-${String(i)}`,
          type: 'transfer_in',
          time: t.time,
          from: t.from,
          to: t.to,
          amount: t.amount,
          unit: t.unit as 'STEEM' | 'SBD',
          memo: t.memo,
        });
      });

      // Map outgoing transfers
      outgoingTransfers.forEach((t, i) => {
        transactions.push({
          id: `transfer-out-${String(t.time)}-${t.to}-${String(i)}`,
          type: 'transfer_out',
          time: t.time,
          from: t.from,
          to: t.to,
          amount: t.amount,
          unit: t.unit as 'STEEM' | 'SBD',
          memo: t.memo,
        });
      });

      // Map power ups (incoming to user from external sender)
      powerUpsIn.forEach((t, i) => {
        if (t.from !== account) {
          transactions.push({
            id: `powerup-in-${String(t.time)}-${t.from}-${String(i)}`,
            type: 'power_up',
            time: t.time,
            from: t.from,
            to: t.to,
            amount: t.amount,
            unit: 'STEEM',
          });
        }
      });

      // Map power ups (initiated by user: self or external)
      powerUpsOut.forEach((t, i) => {
        transactions.push({
          id: `powerup-out-${String(t.time)}-${t.to}-${String(i)}`,
          type: 'power_up',
          time: t.time,
          from: t.from,
          to: t.to,
          amount: t.amount,
          unit: 'STEEM',
        });
      });

      // Map power downs
      powerDowns.forEach((t, i) => {
        transactions.push({
          id: `powerdown-${String(t.time)}-${String(i)}`,
          type: 'power_down',
          time: t.time,
          from: t.from,
          to: t.to,
          amount: t.amount,
          unit: 'VESTS',
        });
      });

      // Map savings deposits (incoming)
      savingsIn.forEach((t, i) => {
        if (t.from !== account) {
          transactions.push({
            id: `savings-in-${String(t.time)}-${String(i)}`,
            type: 'savings_deposit',
            time: t.time,
            from: t.from,
            to: t.to,
            amount: t.amount,
            unit: t.unit as 'STEEM' | 'SBD',
            memo: t.memo,
          });
        }
      });

      // Map savings deposits (outgoing from user)
      savingsDepositsOut.forEach((t, i) => {
        transactions.push({
          id: `savings-deposit-${String(t.time)}-${String(i)}`,
          type: 'savings_deposit',
          time: t.time,
          from: t.from,
          to: t.to,
          amount: t.amount,
          unit: t.unit as 'STEEM' | 'SBD',
          memo: t.memo,
        });
      });

      // Map savings withdrawals
      savingsOut.forEach((t, i) => {
        transactions.push({
          id: `savings-out-${String(t.time)}-${String(i)}`,
          type: 'savings_withdraw',
          time: t.time,
          from: t.from,
          to: t.to,
          amount: t.amount,
          unit: t.unit as 'STEEM' | 'SBD',
          memo: t.memo,
        });
      });

      // Sort by time descending
      transactions.sort((a, b) => b.time - a.time);

      return transactions;
    } catch (error) {
      Logger.error('[SDS] Failed to fetch wallet history', error);
      return [];
    }
  }

  // ============================================================================
  // ACCOUNT HISTORY (via SDS account_history_api)
  // ============================================================================

  /**
   * Parse the SDS column-based account history response into SdsAccountOperation[].
   * Handles both normal responses and empty responses ({cols:{}, rows:[]}).
   */
  private parseHistoryRows(result: unknown): SdsAccountOperation[] {
    const sdsResult = result as {cols?: Record<string, number>; rows?: unknown[][]};
    if (!sdsResult?.rows?.length) {
      return [];
    }

    const {cols, rows} = sdsResult;
    // Empty result has cols: {} — guard against that
    if (!cols || Object.keys(cols).length === 0) {
      return [];
    }

    return rows.map((row: unknown[]) => ({
      id: Number(row[cols.id]),
      time: row[cols.time] as number,
      blockNum: row[cols.block_num] as number,
      transIndex: row[cols.trans_index] as number,
      opIndex: row[cols.op_index] as number,
      virtual: row[cols.virtual] === 1,
      op: row[cols.op] as [string, Record<string, unknown>],
    }));
  }

  /**
   * Get ALL account operations within a time range (no op-type filtering).
   * SDS returns results ordered oldest-first.
   *
   * Use this for the "All" filter tab. Results are reversed to newest-first.
   *
   * @param account - Steem account name
   * @param fromTime - Start Unix timestamp (seconds)
   * @param toTime - End Unix timestamp (seconds)
   * @param limit - Max results (default 1000, max 10000)
   * @param offset - Pagination offset (default 0)
   * @param signal - Optional AbortSignal for cancellation
   */
  async getHistoryByTime(
    account: string,
    fromTime: number,
    toTime: number,
    limit = 1000,
    offset = 0,
    signal?: AbortSignal,
  ): Promise<{operations: SdsAccountOperation[]; hasMore: boolean}> {
    try {
      const url = `${SDS_BASE}/account_history_api/getHistoryByTime/${account}/${String(fromTime)}-${String(toTime)}/${String(limit)}/${String(offset)}`;
      const response = await sharedFetchWithTimeout(url, {}, REQUEST_TIMEOUT, signal);

      const data = (await response.json()) as SdsApiResponse;
      if (data.code !== 0 || !data.result) {
        return {operations: [], hasMore: false};
      }

      const operations = this.parseHistoryRows(data.result);
      // SDS returns oldest-first → reverse for newest-first display
      operations.reverse();

      return {
        operations,
        hasMore: operations.length >= limit,
      };
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw error;
      } // Let caller handle abort
      Logger.error('[SDS] Failed to fetch history by time', error);
      return {operations: [], hasMore: false};
    }
  }

  /**
   * Get filtered account operations by type(s) within a time range.
   * SDS returns results ordered oldest-first.
   *
   * Use this for filtered tabs (Transfers, Votes, Rewards, etc.).
   * Results are reversed to newest-first.
   *
   * @param account - Steem account name
   * @param opTypes - Comma-separated operation types (e.g. "vote,comment")
   * @param fromTime - Start Unix timestamp (seconds)
   * @param toTime - End Unix timestamp (seconds)
   * @param limit - Max results (default 1000, max 10000)
   * @param offset - Pagination offset (default 0)
   * @param signal - Optional AbortSignal for cancellation
   */
  async getHistoryByOpTypesTime(
    account: string,
    opTypes: string,
    fromTime: number,
    toTime: number,
    limit = 1000,
    offset = 0,
    signal?: AbortSignal,
  ): Promise<{operations: SdsAccountOperation[]; hasMore: boolean}> {
    try {
      const url = `${SDS_BASE}/account_history_api/getHistoryByOpTypesTime/${account}/${opTypes}/${String(fromTime)}-${String(toTime)}/${String(limit)}/${String(offset)}`;
      const response = await sharedFetchWithTimeout(url, {}, REQUEST_TIMEOUT, signal);

      const data = (await response.json()) as SdsApiResponse;
      if (data.code !== 0 || !data.result) {
        return {operations: [], hasMore: false};
      }

      const operations = this.parseHistoryRows(data.result);
      // SDS returns oldest-first → reverse for newest-first display
      operations.reverse();

      return {
        operations,
        hasMore: operations.length >= limit,
      };
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw error;
      }
      Logger.error('[SDS] Failed to fetch history by op types', error);
      return {operations: [], hasMore: false};
    }
  }

  /**
   * Get account operations starting from a specific operation ID, going backward.
   * This is ideal for getting the NEWEST operations (startId = -1).
   *
   * Unlike time-based endpoints, this returns results in NEWEST-FIRST order,
   * which is exactly what we need for display — no reversal needed.
   *
   * @param account - Steem account name
   * @param startId - Starting operation ID (-1 for most recent)
   * @param limit - Max results (default 1000, max 10000)
   * @param signal - Optional AbortSignal for cancellation
   */
  async getHistoryFromStartId(
    account: string,
    startId = -1,
    limit = 1000,
    signal?: AbortSignal,
  ): Promise<{operations: SdsAccountOperation[]; hasMore: boolean}> {
    try {
      const url = `${SDS_BASE}/account_history_api/getHistoryFromStartId/${account}/${String(startId)}/${String(limit)}`;
      const response = await sharedFetchWithTimeout(url, {}, REQUEST_TIMEOUT, signal);

      const data = (await response.json()) as SdsApiResponse;
      if (data.code !== 0 || !data.result) {
        return {operations: [], hasMore: false};
      }

      const operations = this.parseHistoryRows(data.result);
      // getHistoryFromStartId returns newest-first — NO reversal needed

      return {
        operations,
        hasMore: operations.length >= limit,
      };
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw error;
      }
      Logger.error('[SDS] Failed to fetch history from start ID', error);
      return {operations: [], hasMore: false};
    }
  }

  /**
   * Get recent account activity (convenience wrapper).
   * Uses getHistoryFromStartId to fetch the N most recent operations.
   * This is reliable regardless of how many ops the account has — it always
   * starts from the newest and returns exactly what we need.
   *
   * @param account - Steem account name
   * @param limit - Max operations to fetch (default 15)
   */
  async getRecentActivity(account: string, limit = 15): Promise<SdsAccountOperation[]> {
    try {
      const {operations} = await this.getHistoryFromStartId(account, -1, limit);
      return operations;
    } catch (error) {
      Logger.error('[SDS] Failed to fetch recent activity', error);
      return [];
    }
  }

  // ============================================================================
  // DELEGATIONS
  // ============================================================================

  /**
   * Get incoming delegations (delegated TO this account)
   */
  async getIncomingDelegations(account: string, limit = 100): Promise<SdsDelegation[]> {
    try {
      const url = `${SDS_BASE}/delegations_api/getIncomingDelegations/${account}/${String(limit)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<SdsDelegation>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch incoming delegations', error);
      return [];
    }
  }

  /**
   * Get outgoing delegations (delegated FROM this account)
   */
  async getOutgoingDelegations(account: string, limit = 100): Promise<SdsDelegation[]> {
    try {
      const url = `${SDS_BASE}/delegations_api/getOutgoingDelegations/${account}/${String(limit)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<SdsDelegation>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch outgoing delegations', error);
      return [];
    }
  }

  /**
   * Get expiring delegations (being returned)
   */
  async getExpiringDelegations(account: string, limit = 50): Promise<SdsDelegation[]> {
    try {
      const url = `${SDS_BASE}/delegations_api/getExpiringDelegations/${account}/${String(limit)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<SdsDelegation>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch expiring delegations', error);
      return [];
    }
  }

  // ============================================================================
  // REWARDS
  // ============================================================================

  /**
   * Get author rewards
   */
  async getAuthorRewards(
    account: string,
    limit = 50,
    offset = 0,
  ): Promise<Record<string, unknown>[]> {
    try {
      const url = `${SDS_BASE}/rewards_api/getAuthorRewards/${account}/${String(limit)}/${String(offset)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<Record<string, unknown>>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch author rewards', error);
      return [];
    }
  }

  /**
   * Get curation rewards
   */
  async getCurationRewards(
    account: string,
    limit = 50,
    offset = 0,
  ): Promise<Record<string, unknown>[]> {
    try {
      const url = `${SDS_BASE}/rewards_api/getCurationRewards/${account}/${String(limit)}/${String(offset)}`;
      const data = await fetchJsonWithTimeout<SdsApiResponse>(url);

      if (data.code !== 0 || !data.result) {
        return [];
      }

      return parseRows<Record<string, unknown>>(
        data.result as {cols: Record<string, number>; rows: unknown[][]},
      );
    } catch (error) {
      Logger.error('[SDS] Failed to fetch curation rewards', error);
      return [];
    }
  }

  // ============================================================================
  // WITNESS
  // ============================================================================

  /**
   * Check if an account is a registered witness.
   * Uses SDS witnesses_api/getWitness — returns true if the account is found.
   */
  async isWitness(account: string): Promise<boolean> {
    try {
      const url = `${SDS_BASE}/witnesses_api/getWitness/${account}`;
      const data = await fetchJsonWithTimeout<{code?: number; result?: unknown}>(url);
      return data.code === 0 && !!data.result;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const SteemDataService = new SteemDataServiceClass();
