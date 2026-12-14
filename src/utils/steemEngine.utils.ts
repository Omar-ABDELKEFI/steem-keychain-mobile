export interface SEValidationResult {
  valid: boolean;
  error?: string;
}

interface SteemEngineCustomJsonPayload {
  contractName?: string;
  contractAction?: string;
  contractPayload?: unknown;
}

export function validateSteemEnginePayload(json: string): SEValidationResult {
  const ALLOWED_CONTRACTS = ['tokens', 'market', 'mining', 'nft', 'witnesses'];
  const ALLOWED_ACTIONS: Record<string, string[]> = {
    tokens: ['transfer', 'stake', 'unstake', 'delegate', 'undelegate', 'issue'],
    market: ['buy', 'sell', 'cancel'],
    mining: ['mine'],
    nft: ['transfer', 'burn', 'setProperties'],
    witnesses: ['approve', 'disapprove'],
  };

  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {valid: false, error: 'Payload is not an object'};
    }
    const payload = parsed as SteemEngineCustomJsonPayload;
    if (
      typeof payload.contractName !== 'string' ||
      !ALLOWED_CONTRACTS.includes(payload.contractName)
    ) {
      return {
        valid: false,
        error: `Unknown contract: ${payload.contractName ?? 'unknown'}`,
      };
    }
    const allowedActions = ALLOWED_ACTIONS[payload.contractName] ?? [];
    if (
      typeof payload.contractAction !== 'string' ||
      !allowedActions.includes(payload.contractAction)
    ) {
      return {
        valid: false,
        error: `Unknown action: ${payload.contractAction ?? 'unknown'}`,
      };
    }
    return {valid: true};
  } catch {
    return {valid: false, error: 'Invalid JSON in custom_json payload'};
  }
}
