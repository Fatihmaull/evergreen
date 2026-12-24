import { describe, expect, test } from 'vitest';
import { Asset, Networks, StrKey } from '@stellar/stellar-sdk';
import { WATCHTOWER_CONTRACTS, WATCHTOWER_NETWORK } from '../src/index.js';

describe('the Watchtower list', () => {
  test('is mainnet, five to ten contracts, each a valid and distinct contract address', () => {
    expect(WATCHTOWER_NETWORK).toBe('mainnet');
    expect(WATCHTOWER_CONTRACTS.length).toBeGreaterThanOrEqual(5);
    expect(WATCHTOWER_CONTRACTS.length).toBeLessThanOrEqual(10);
    for (const c of WATCHTOWER_CONTRACTS) expect(StrKey.isValidContract(c.id), c.name).toBe(true);
    expect(new Set(WATCHTOWER_CONTRACTS.map((c) => c.id)).size).toBe(WATCHTOWER_CONTRACTS.length);
  });

  test('every entry names the protocol page its address comes from', () => {
    for (const c of WATCHTOWER_CONTRACTS) expect(c.source, c.name).toMatch(/^https:\/\//);
  });

  test("the USDC entry is the asset contract of Circle's issuer on mainnet", () => {
    const usdc = WATCHTOWER_CONTRACTS.find((c) => c.protocol === 'Circle');
    const derived = new Asset(
      'USDC',
      'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
    ).contractId(Networks.PUBLIC);
    expect(usdc?.id).toBe(derived);
  });
});
