import { describe, expect, test } from 'vitest';
import { cliCommand, scanHref, scanNetworkName } from '../src/lib/scan-panel';

const ID = 'CACUXRNBUFV7BFPKUDLVJFQI6H7EHHNSJPOFJSCWJCYUUYMORM6C63AL';

describe('scanner network choice', () => {
  test('only ?network=mainnet reads mainnet; anything else is testnet', () => {
    expect(scanNetworkName('?network=mainnet')).toBe('mainnet');
    expect(scanNetworkName('?network=mainnet&id=' + ID)).toBe('mainnet');
    expect(scanNetworkName('')).toBe('testnet');
    expect(scanNetworkName('?network=testnet')).toBe('testnet');
    expect(scanNetworkName('?network=MAINNET')).toBe('testnet');
    expect(scanNetworkName('?network=futurenet')).toBe('testnet');
  });

  test('the CLI line names the network and an RPC on mainnet only', () => {
    expect(cliCommand(ID, 'testnet')).toBe(`npx @evergreen-stellar/cli scan ${ID}`);
    const main = cliCommand(ID, 'mainnet');
    expect(main).toContain('--network mainnet');
    expect(main).toContain('SOROBAN_RPC_URL=https://');
  });

  test('the switch keeps a valid contract ID and drops anything else', () => {
    expect(scanHref('mainnet', ID)).toBe(`?network=mainnet&id=${ID}`);
    expect(scanHref('testnet', '')).toBe('?network=testnet');
    expect(scanHref('mainnet', 'not-an-id')).toBe('?network=mainnet');
  });
});
