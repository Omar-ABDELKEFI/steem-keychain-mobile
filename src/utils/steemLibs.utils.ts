/**
 * Steem Keychain Mobile - Steem Library Utilities (Facade)
 *
 * This file is now a facade pointing to the actual implementations
 * inside src/services/steem/SteemClient.ts and TransactionBuilder.ts
 * It is maintained temporarily for backward compatibility.
 */

import {SteemClient} from '@/services/steem/SteemClient';
import {TransactionBuilder} from '@/services/steem/TransactionBuilder';
import {DynamicGlobalProperties, ChainConfig} from '@/shared/types/steem.types';
import * as dsteem from '@steempro/dsteem';

export const setRpc = (rpc: string): void => {
  SteemClient.getInstance().setRpcNode(rpc);
};
export const getClient = () => SteemClient.getInstance().getDsteem();
export const getCurrentRpc = () => SteemClient.getInstance().getCurrentNode();

// Redirect core getters to SteemClient
export const getAccount = (username: string) => SteemClient.getInstance().getAccount(username);
export const getAccounts = (usernames: string[]) =>
  SteemClient.getInstance().getAccounts(usernames);
export const getAccountHistory = (username: string, start?: number, limit?: number) =>
  SteemClient.getInstance().getAccountHistory(username, start, limit);
export const getDynamicGlobalProperties = () =>
  SteemClient.getInstance().getDynamicGlobalProperties();
export const getCurrentMedianHistoryPrice = () =>
  SteemClient.getInstance().getCurrentMedianHistoryPrice();
export const getRewardFund = (name?: string) => SteemClient.getInstance().getRewardFund(name);
export const getVestingDelegations = (username: string, from?: string, limit?: number) =>
  SteemClient.getInstance().getVestingDelegations(username, from, limit);
export const getWitnessesByVote = (from?: string, limit?: number) =>
  SteemClient.getInstance().getWitnessesByVote(from, limit);
export const getSavingsWithdrawFrom = (username: string) =>
  SteemClient.getInstance().getSavingsWithdrawFrom(username);
export const getChainConfig = () => SteemClient.getInstance().getChainConfig();

// Keep caching logic here or move to a separate layer (for now keep here to not break apps)
let cachedChainConfig: ChainConfig | null = null;
let chainConfigTimestamp = 0;
const CHAIN_CONFIG_CACHE_DURATION = 300000;

export interface ChainParams {
  powerDownWeeks: number;
  powerDownIntervalSeconds: number;
  delegationReturnDays: number;
}
const DEFAULT_CHAIN_PARAMS: ChainParams = {
  powerDownWeeks: 4,
  powerDownIntervalSeconds: 604800,
  delegationReturnDays: 5,
};

export const getChainParams = async (): Promise<ChainParams> => {
  try {
    const now = Date.now();
    let config = cachedChainConfig;
    if (!config || now - chainConfigTimestamp >= CHAIN_CONFIG_CACHE_DURATION) {
      config = await getChainConfig();
      cachedChainConfig = config;
      chainConfigTimestamp = now;
    }

    if (!config) {
      return DEFAULT_CHAIN_PARAMS;
    }

    const intervals =
      config.STEEM_VESTING_WITHDRAW_INTERVALS_HF_23 ??
      config.STEEM_VESTING_WITHDRAW_INTERVALS ??
      DEFAULT_CHAIN_PARAMS.powerDownWeeks;
    const intervalSeconds =
      config.STEEM_VESTING_WITHDRAW_INTERVAL_SECONDS ??
      DEFAULT_CHAIN_PARAMS.powerDownIntervalSeconds;
    const delegationReturnSeconds =
      config.STEEM_DELEGATION_RETURN_PERIOD_HF20 ??
      config.STEEM_DELEGATION_RETURN_PERIOD_HF0 ??
      DEFAULT_CHAIN_PARAMS.delegationReturnDays * 86400;

    return {
      powerDownWeeks: intervals,
      powerDownIntervalSeconds: intervalSeconds,
      delegationReturnDays: Math.round(delegationReturnSeconds / 86400),
    };
  } catch {
    return DEFAULT_CHAIN_PARAMS;
  }
};

let cachedGlobalProps: DynamicGlobalProperties | null = null;
let globalPropsTimestamp = 0;
const GLOBAL_PROPS_CACHE_DURATION = 30000;

export const setCachedGlobalProps = (props: DynamicGlobalProperties): void => {
  cachedGlobalProps = props;
  globalPropsTimestamp = Date.now();
};

const getCachedGlobalProps = async (): Promise<DynamicGlobalProperties> => {
  const now = Date.now();
  if (cachedGlobalProps && now - globalPropsTimestamp < GLOBAL_PROPS_CACHE_DURATION) {
    return cachedGlobalProps;
  }
  cachedGlobalProps = await getDynamicGlobalProperties();
  globalPropsTimestamp = now;
  return cachedGlobalProps;
};

export const vestsToSp = (
  vests: string | number,
  globalProps?: DynamicGlobalProperties,
): string => {
  if (!globalProps) {
    if (cachedGlobalProps) {
      globalProps = cachedGlobalProps;
    } else {
      return '0.000';
    }
  }
  const totalVests = parseFloat(globalProps.total_vesting_shares);
  const totalSteem = parseFloat(globalProps.total_vesting_fund_steem);
  const vestsNum = typeof vests === 'string' ? parseFloat(vests.split(' ')[0]) : vests;
  if (isNaN(vestsNum) || isNaN(totalVests) || isNaN(totalSteem) || totalVests <= 0) {
    return '0.000';
  }
  return ((vestsNum * totalSteem) / totalVests).toFixed(3);
};

export const vestsToSpAsync = async (vests: string | number): Promise<string> => {
  const globalProps = await getCachedGlobalProps();
  return vestsToSp(vests, globalProps);
};

export const spToVests = (sp: string | number, globalProps?: DynamicGlobalProperties): string => {
  if (!globalProps) {
    if (cachedGlobalProps) {
      globalProps = cachedGlobalProps;
    } else {
      return '0.000000';
    }
  }
  const totalVests = parseFloat(globalProps.total_vesting_shares);
  const totalSteem = parseFloat(globalProps.total_vesting_fund_steem);
  const spNum = typeof sp === 'string' ? parseFloat(sp) : sp;
  if (isNaN(spNum) || isNaN(totalVests) || isNaN(totalSteem) || totalSteem <= 0) {
    return '0.000000';
  }
  return ((spNum * totalVests) / totalSteem).toFixed(6);
};

export const spToVestsAsync = async (sp: string | number): Promise<string> => {
  const globalProps = await getCachedGlobalProps();
  return spToVests(sp, globalProps);
};

export const getDsteem = (): typeof dsteem => dsteem;

// Redirect transaction builders to TransactionBuilder
export const broadcast = TransactionBuilder.broadcast.bind(TransactionBuilder);
export const transfer = TransactionBuilder.transfer.bind(TransactionBuilder);
export const powerUp = TransactionBuilder.powerUp.bind(TransactionBuilder);
export const powerDown = TransactionBuilder.powerDown.bind(TransactionBuilder);
export const delegate = TransactionBuilder.delegate.bind(TransactionBuilder);
export const vote = TransactionBuilder.vote.bind(TransactionBuilder);
export const post = TransactionBuilder.post.bind(TransactionBuilder);
export const broadcastJson = TransactionBuilder.broadcastJson.bind(TransactionBuilder);
export const claimRewardBalance = TransactionBuilder.claimRewardBalance.bind(TransactionBuilder);
export const witnessVote = TransactionBuilder.witnessVote.bind(TransactionBuilder);
export const setProxy = TransactionBuilder.setProxy.bind(TransactionBuilder);
export const transferToSavings = TransactionBuilder.transferToSavings.bind(TransactionBuilder);
export const transferFromSavings = TransactionBuilder.transferFromSavings.bind(TransactionBuilder);
export const cancelTransferFromSavings =
  TransactionBuilder.cancelTransferFromSavings.bind(TransactionBuilder);
export const convert = TransactionBuilder.convert.bind(TransactionBuilder);
export const updateAccount = TransactionBuilder.updateAccount.bind(TransactionBuilder);
export const addAccountToAuthority =
  TransactionBuilder.addAccountToAuthority.bind(TransactionBuilder);
export const removeAccountFromAuthority =
  TransactionBuilder.removeAccountFromAuthority.bind(TransactionBuilder);
export const addKeyToAuthority = TransactionBuilder.addKeyToAuthority.bind(TransactionBuilder);
export const removeKeyFromAuthority =
  TransactionBuilder.removeKeyFromAuthority.bind(TransactionBuilder);
export const createClaimedAccount =
  TransactionBuilder.createClaimedAccount.bind(TransactionBuilder);
export const createProposal = TransactionBuilder.createProposal.bind(TransactionBuilder);
export const updateProposalVote = TransactionBuilder.updateProposalVote.bind(TransactionBuilder);
export const removeProposal = TransactionBuilder.removeProposal.bind(TransactionBuilder);

export default {
  getClient,
  setRpc,
  getCurrentRpc,
  getAccount,
  getAccounts,
  getAccountHistory,
  getDynamicGlobalProperties,
  getCurrentMedianHistoryPrice,
  getRewardFund,
  getVestingDelegations,
  getWitnessesByVote,
  broadcast,
  transfer,
  powerUp,
  powerDown,
  delegate,
  vote,
  post,
  broadcastJson,
  claimRewardBalance,
  witnessVote,
  setProxy,
  transferToSavings,
  transferFromSavings,
  cancelTransferFromSavings,
  getSavingsWithdrawFrom,
  vestsToSp,
  vestsToSpAsync,
  spToVests,
  spToVestsAsync,
  getChainConfig,
  getChainParams,
  getDsteem,
  convert,
  updateAccount,
  addAccountToAuthority,
  removeAccountFromAuthority,
  addKeyToAuthority,
  removeKeyFromAuthority,
  createClaimedAccount,
  createProposal,
  updateProposalVote,
  removeProposal,
};
