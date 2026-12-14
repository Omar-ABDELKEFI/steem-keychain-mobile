import {Logger} from '@/services/logging';
import {STEEM_RPC_NODES} from '@/config/endpoints';
import {fetchWithTimeout} from '@/utils/fetch.utils';
import {
  SteemAccount,
  DynamicGlobalProperties,
  TransactionResult,
  MedianPrice,
  RewardFund,
  ChainConfig,
  VestingDelegation,
  Witness,
  AccountHistoryEntry,
  SavingsWithdrawal,
} from '@/shared/types/steem.types';
import * as dsteem from '@steempro/dsteem';

export interface RpcConfig {
  nodes: readonly string[] | string[];
  timeout: number; // ms
  maxRetries: number;
  backoffMultiplier: number;
  staleBlockThreshold: number; // seconds
}

const DEFAULT_CONFIG: RpcConfig = {
  nodes: STEEM_RPC_NODES,
  timeout: 10000,
  maxRetries: STEEM_RPC_NODES.length,
  backoffMultiplier: 2,
  staleBlockThreshold: 60, // If head block > 60s old, node is stale
};

export class SteemClient {
  private static instance: SteemClient;
  private currentNodeIndex = 0;
  private config: RpcConfig;
  private dsteemClient: dsteem.Client;
  // Coalesce concurrent identical read RPCs without caching across sequential calls
  private inFlightCalls = new Map<string, Promise<unknown>>();

  private constructor(config: Partial<RpcConfig> = {}) {
    this.config = {...DEFAULT_CONFIG, ...config};
    this.dsteemClient = new dsteem.Client(this.config.nodes[0], {timeout: this.config.timeout});
  }

  static getInstance(): SteemClient {
    if (!SteemClient.instance) {
      SteemClient.instance = new SteemClient();
    }
    return SteemClient.instance;
  }

  public setRpcNode(url: string): void {
    if (!url?.trim()) {
      return;
    }
    const cleanUrl = url.trim();
    if (this.config.nodes[0] !== cleanUrl) {
      this.config.nodes = [cleanUrl, ...STEEM_RPC_NODES.filter(n => n !== cleanUrl)];
      this.config.maxRetries = this.config.nodes.length;
    }
    this.currentNodeIndex = 0;
    this.dsteemClient = new dsteem.Client(cleanUrl, {timeout: this.config.timeout});
  }

  public getCurrentNode(): string {
    return this.config.nodes[this.currentNodeIndex];
  }

  public getConfig(): Readonly<RpcConfig> {
    return {...this.config};
  }

  public getDsteem(): dsteem.Client {
    return this.dsteemClient;
  }

  // --- Core API Calls ---

  async getAccount(username: string): Promise<SteemAccount | null> {
    const accounts = await this.call<SteemAccount[]>('condenser_api.get_accounts', [[username]]);
    return accounts.length > 0 ? accounts[0] : null;
  }

  async getAccounts(usernames: string[]): Promise<SteemAccount[]> {
    return await this.call<SteemAccount[]>('condenser_api.get_accounts', [usernames]);
  }

  async getAccountHistory(
    username: string,
    start = -1,
    limit = 1000,
  ): Promise<AccountHistoryEntry[]> {
    return await this.call<AccountHistoryEntry[]>('condenser_api.get_account_history', [
      username,
      start,
      limit,
    ]);
  }

  async getDynamicGlobalProperties(): Promise<DynamicGlobalProperties> {
    return await this.call<DynamicGlobalProperties>(
      'condenser_api.get_dynamic_global_properties',
      [],
    );
  }

  async getCurrentMedianHistoryPrice(): Promise<MedianPrice> {
    return await this.call<MedianPrice>('condenser_api.get_current_median_history_price', []);
  }

  async getRewardFund(name = 'post'): Promise<RewardFund> {
    return await this.call<RewardFund>('condenser_api.get_reward_fund', [name]);
  }

  async getVestingDelegations(
    username: string,
    from = '',
    limit = 100,
  ): Promise<VestingDelegation[]> {
    return await this.call<VestingDelegation[]>('condenser_api.get_vesting_delegations', [
      username,
      from,
      limit,
    ]);
  }

  async getWitnessesByVote(from = '', limit = 100): Promise<Witness[]> {
    return await this.call<Witness[]>('condenser_api.get_witnesses_by_vote', [from, limit]);
  }

  async getSavingsWithdrawFrom(username: string): Promise<SavingsWithdrawal[]> {
    return await this.call<SavingsWithdrawal[]>('condenser_api.get_savings_withdraw_from', [
      username,
    ]);
  }

  async getChainConfig(): Promise<ChainConfig> {
    return await this.call<ChainConfig>('condenser_api.get_config', []);
  }

  async broadcastTransaction(tx: dsteem.SignedTransaction): Promise<TransactionResult> {
    try {
      return await this.call<TransactionResult>('condenser_api.broadcast_transaction_synchronous', [
        tx,
      ]);
    } catch (error) {
      if (
        error instanceof RpcApiError &&
        (error.message.toLowerCase().includes('duplicate transaction') ||
          error.message.toLowerCase().includes('already submitted') ||
          error.message.toLowerCase().includes('transaction is already in a block'))
      ) {
        // SignedTransaction does not expose transaction_id in the type definition;
        // in the duplicate-tx case the network already has it so we return a sentinel.
        const txId = (tx as unknown as {transaction_id?: string}).transaction_id ?? '';
        Logger.info('[SteemClient] Transaction already accepted by network', {id: txId});
        return {
          id: txId,
          block_num: tx.ref_block_num,
          trx_num: 0,
          expired: false,
        };
      }
      throw error;
    }
  }

  async listProposals(
    start: unknown[] = [-1],
    limit = 1000,
    order = 'by_total_votes',
    orderDirection = 'descending',
    status = 'votable',
  ): Promise<unknown[]> {
    return await this.call<unknown[]>('condenser_api.list_proposals', [
      start,
      limit,
      order,
      orderDirection,
      status,
    ]);
  }

  async listProposalVotes(voterName: string, limit = 1000): Promise<unknown[]> {
    return await this.call<unknown[]>('condenser_api.list_proposal_votes', [
      [voterName, 0],
      limit,
      'by_voter_proposal',
      'ascending',
      'votable',
    ]);
  }

  // --- Internal Failover Logic ---

  async call<T>(method: string, params: unknown[]): Promise<T> {
    if (method.includes('broadcast')) {
      return this.executeCall<T>(method, params);
    }

    const requestKey = `${method}:${JSON.stringify(params)}`;
    const existing = this.inFlightCalls.get(requestKey);
    if (existing) {
      return existing as Promise<T>;
    }

    const requestPromise = this.executeCall<T>(method, params).finally(() => {
      this.inFlightCalls.delete(requestKey);
    });
    this.inFlightCalls.set(requestKey, requestPromise);
    return requestPromise;
  }

  private async executeCall<T>(method: string, params: unknown[]): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      const node = this.config.nodes[this.currentNodeIndex];

      try {
        const response = await this.fetchWithTimeout(node, method, params);

        if (method === 'condenser_api.get_dynamic_global_properties') {
          const props = response as DynamicGlobalProperties;
          const timeStr = props?.time
            ? props.time.endsWith('Z')
              ? props.time
              : `${props.time}Z`
            : '';
          const headTime = timeStr ? new Date(timeStr).getTime() : NaN;
          const now = Date.now();
          if (!isNaN(headTime) && now - headTime > this.config.staleBlockThreshold * 1000) {
            throw new StaleNodeError(node, now - headTime);
          }
        }

        return response as T;
      } catch (error) {
        lastError = error as Error;

        if (error instanceof InsufficientRCError || isInsufficientRCError(error)) {
          throw new InsufficientRCError(
            'Not enough Resource Credits to broadcast this transaction. Try again later or delegate more SP to this account.',
          );
        }

        if (error instanceof RpcApiError && !isNodeLevelRpcError(error)) {
          // Deterministic application/consensus failure (bad key, insufficient balance, etc.)
          // Fail fast without useless retry delays across healthy nodes
          throw error;
        }

        const isFailoverCandidate =
          error instanceof StaleNodeError ||
          (error instanceof RpcApiError && isNodeLevelRpcError(error)) ||
          isNodeError(error);

        this.currentNodeIndex = (this.currentNodeIndex + 1) % this.config.nodes.length;
        this.dsteemClient = new dsteem.Client(this.config.nodes[this.currentNodeIndex], {
          timeout: this.config.timeout,
        });

        if (isFailoverCandidate) {
          Logger.warn(
            `[RPC] Node ${node} failed, failing over to ${this.config.nodes[this.currentNodeIndex]}. Error: ${(error as Error).message}`,
          );
        } else {
          Logger.warn(
            `[RPC] Unexpected node error on ${node}, failing over to ${this.config.nodes[this.currentNodeIndex]}. Error: ${(error as Error).message}`,
          );
        }

        if (attempt < this.config.maxRetries - 1) {
          const delay = Math.pow(this.config.backoffMultiplier, attempt) * 1000;
          await sleep(delay);
        }
      }
    }

    throw new RpcError(
      `All ${String(this.config.maxRetries)} RPC attempts failed. Last error: ${lastError?.message ?? 'Unknown error'}`,
    );
  }

  private async fetchWithTimeout(
    node: string,
    method: string,
    params: unknown[],
  ): Promise<unknown> {
    const response = await fetchWithTimeout(
      node,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({jsonrpc: '2.0', method, params, id: 1}),
      },
      this.config.timeout,
    );

    if (!response.ok) {
      throw new RpcError(`HTTP ${String(response.status)} error from node ${node}`);
    }

    const json = (await response.json()) as {
      error?: {
        message: string;
        code: number;
        data?: {message?: string; stack?: {format?: string}[]};
      };
      result?: unknown;
    };
    if (json.error) {
      let errorMessage = json.error.message || 'RPC Error';
      const errorData = json.error.data;
      if (errorData?.stack && errorData.stack.length > 0) {
        const formats = errorData.stack
          .map(s => s.format)
          .filter((f): f is string => Boolean(f) && typeof f === 'string');
        if (formats.length > 0) {
          errorMessage = `${errorMessage}: ${formats.join('; ')}`;
        }
      } else if (errorData?.message && typeof errorData.message === 'string') {
        errorMessage = `${errorMessage}: ${errorData.message}`;
      }
      throw new RpcApiError(errorMessage, json.error.code ?? -32000, errorData);
    }
    return json.result;
  }
}

// ==================== Error Types ====================

export class RpcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RpcError';
  }
}

export class RpcApiError extends RpcError {
  constructor(
    message: string,
    public code: number,
    public data?: unknown,
  ) {
    super(message);
    this.name = 'RpcApiError';
  }
}

export class StaleNodeError extends RpcError {
  constructor(node: string, staleness: number) {
    super(`Node ${node} is stale by ${String(Math.round(staleness / 1000))}s`);
    this.name = 'StaleNodeError';
  }
}

export class InsufficientRCError extends RpcError {
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientRCError';
  }
}

function isNodeLevelRpcError(error: RpcApiError): boolean {
  const msg = error.message.toLowerCase();
  return (
    msg.includes('internal error') ||
    msg.includes('database locked') ||
    msg.includes('node is syncing') ||
    msg.includes('service temporarily unavailable') ||
    msg.includes('plugin not enabled') ||
    msg.includes('maintenance') ||
    msg.includes('gateway timeout') ||
    msg.includes('bad gateway')
  );
}

function isNodeError(error: unknown): boolean {
  if (error instanceof RpcApiError) {
    return isNodeLevelRpcError(error);
  }
  if (error instanceof TypeError || error instanceof SyntaxError) {
    return true;
  }
  if (error instanceof RpcError && error.message.includes('HTTP')) {
    return true;
  }
  let msg = '';
  if (typeof error === 'string') {
    msg = error.toLowerCase();
  } else if (error instanceof Error) {
    msg = `${error.name} ${error.message}`.toLowerCase();
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    msg = error.message.toLowerCase();
  }

  if (
    msg.includes('aborterror') ||
    msg.includes('fetcherror') ||
    msg.includes('aborted') ||
    msg.includes('timeout') ||
    msg.includes('network') ||
    msg.includes('connection') ||
    msg.includes('refused') ||
    msg.includes('reset') ||
    msg.includes('closed') ||
    msg.includes('failed to fetch') ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('etimedout') ||
    msg.includes('ehostunreach') ||
    msg.includes('pipe')
  ) {
    return true;
  }
  return false;
}

function isInsufficientRCError(error: unknown): boolean {
  if (error instanceof RpcApiError) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('has_mana') ||
      msg.includes('rc_plugin') ||
      msg.includes('resource credit') ||
      msg.includes('bandwidth')
    );
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
