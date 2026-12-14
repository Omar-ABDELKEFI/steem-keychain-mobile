/**
 * Steem Keychain Mobile - Request Operations Map
 *
 * Maps request types to their corresponding UI components.
 * Components are loaded dynamically based on the request type.
 */

import {KeychainRequestTypes} from '@/shared/types/keychain.interface';
import React from 'react';

// Import all request operation components
import Transfer from './Transfer';
import Vote from './Vote';
import Custom from './Custom';
import Delegation from './Delegation';
import WitnessVote from './WitnessVote';
import Proxy from './Proxy';
import PowerUp from './PowerUp';
import PowerDown from './PowerDown';
import SignBuffer from './SignBuffer';
import Broadcast from './Broadcast';
import SignTx from './SignTx';
import Post from './Post';

import Decode from './Decode';
import Encode from './Encode';
import EncodeWithKeys from './EncodeWithKeys';
import AddAccountAuthority from './AddAccountAuthority';
import RemoveAccountAuthority from './RemoveAccountAuthority';
import AddKeyAuthority from './AddKeyAuthority';
import RemoveKeyAuthority from './RemoveKeyAuthority';
import CreateClaimedAccount from './CreateClaimedAccount';
import AddAccount from './AddAccount';
import Convert from './Convert';

import GenericRequestOperation from './GenericRequestOperation';

/**
 * Map of request types to their UI components
 */
const requestOperationsMap = {
  [KeychainRequestTypes.transfer]: Transfer,
  [KeychainRequestTypes.vote]: Vote,
  [KeychainRequestTypes.custom]: Custom,
  [KeychainRequestTypes.delegation]: Delegation,
  [KeychainRequestTypes.witnessVote]: WitnessVote,
  [KeychainRequestTypes.proxy]: Proxy,
  [KeychainRequestTypes.powerUp]: PowerUp,
  [KeychainRequestTypes.powerDown]: PowerDown,
  [KeychainRequestTypes.signBuffer]: SignBuffer,
  [KeychainRequestTypes.broadcast]: Broadcast,
  [KeychainRequestTypes.signTx]: SignTx,
  [KeychainRequestTypes.post]: Post,

  [KeychainRequestTypes.decode]: Decode,
  [KeychainRequestTypes.encode]: Encode,
  [KeychainRequestTypes.addAccountAuthority]: AddAccountAuthority,
  [KeychainRequestTypes.removeAccountAuthority]: RemoveAccountAuthority,
  [KeychainRequestTypes.addKeyAuthority]: AddKeyAuthority,
  [KeychainRequestTypes.removeKeyAuthority]: RemoveKeyAuthority,
  [KeychainRequestTypes.createClaimedAccount]: CreateClaimedAccount,
  [KeychainRequestTypes.addAccount]: AddAccount,
  [KeychainRequestTypes.convert]: Convert,

  [KeychainRequestTypes.createProposal]: GenericRequestOperation,
  [KeychainRequestTypes.updateProposalVote]: GenericRequestOperation,
  [KeychainRequestTypes.removeProposal]: GenericRequestOperation,
  [KeychainRequestTypes.encodeWithKeys]: EncodeWithKeys,
  [KeychainRequestTypes.swap]: GenericRequestOperation,
};

export default requestOperationsMap;

/**
 * Get the request operation component for a given request type
 */
export const getRequestOperationComponent = (
  type: KeychainRequestTypes,
): React.ComponentType<
  import('./requestOperations.types').RequestComponentCommonProps & {request: unknown}
> | null => {
  return (
    (Reflect.get(requestOperationsMap, type) as unknown as React.ComponentType<
      import('./requestOperations.types').RequestComponentCommonProps & {request: unknown}
    >) || null
  );
};
