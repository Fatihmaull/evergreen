/**
 * The Watchtower list: mainnet contracts that a large share of Stellar DeFi
 * depends on, chosen by fatih (23 Dec 2026) from the biggest protocols by TVL.
 *
 * One list for every surface that shows it (the web Watchtower page, the
 * landing section, the MCP `watchtower` tool), so the contracts never drift
 * between them. Nothing here is a reading: each surface reads the chain itself
 * and shows the ledger it read at. The IDs come from each protocol's own
 * deployment page, linked in `source`, never from a third-party list.
 *
 * Watching a contract here says nothing about whether its team renews it.
 * Evergreen holds no key for any of them and extends none of them.
 */

export type WatchtowerProtocol = 'Blend' | 'Soroswap' | 'Aquarius' | 'DeFindex' | 'Circle';

export interface WatchtowerContract {
  /** Mainnet contract address (C…, 56 characters). */
  readonly id: string;
  readonly name: string;
  readonly protocol: WatchtowerProtocol;
  /** What the contract does, in a few words, for the list. */
  readonly role: string;
  /** The protocol's own page that publishes this address. */
  readonly source: string;
}

export const WATCHTOWER_NETWORK = 'mainnet' as const;

const BLEND = 'https://docs.blend.capital/mainnet-deployments';
const SOROSWAP = 'https://docs.soroswap.finance/amm/technical-reference/deployed-addresses';
const AQUA = 'https://docs.aqua.network/developers/reference/addresses-and-networks';
const DEFINDEX = 'https://docs.defindex.io/contract-deployments';
const CIRCLE = 'https://developers.circle.com/stablecoins/usdc-contract-addresses';

export const WATCHTOWER_CONTRACTS: readonly WatchtowerContract[] = [
  {
    id: 'CACUXRNBUFV7BFPKUDLVJFQI6H7EHHNSJPOFJSCWJCYUUYMORM6C63AL',
    name: 'Blend Pool Factory v2.1',
    protocol: 'Blend',
    role: 'Deploys every Blend v2 lending pool',
    source: BLEND,
  },
  {
    id: 'CCS4AZ5ORM6VLLPJTJUFRNXWBMHOO3L5WHHRPL2ZMILE35ZDMQFHOQMJ',
    name: 'Blend Backstop v2.1',
    protocol: 'Blend',
    role: 'Insurance capital behind the pools',
    source: BLEND,
  },
  {
    id: 'CASYAKK3SHDN6S2E6IUOBVRXT3KKPVQCVQO4GNBDTVE6XZQQMW4UMIHE',
    name: 'Blend Comet BLND:USDC v1.1',
    protocol: 'Blend',
    role: 'The BLND:USDC pool backstop deposits use',
    source: BLEND,
  },
  {
    id: 'CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH',
    name: 'Soroswap Router',
    protocol: 'Soroswap',
    role: 'Routes swaps across Soroswap pairs',
    source: SOROSWAP,
  },
  {
    id: 'CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2',
    name: 'Soroswap Factory',
    protocol: 'Soroswap',
    role: 'Creates and indexes Soroswap pairs',
    source: SOROSWAP,
  },
  {
    id: 'CARVQXFP4JF5ELLXUMQ6DALR346YVGBMQOHB4ENA7SSVXAYABXLBDDC4',
    name: 'Soroswap Aggregator v3',
    protocol: 'Soroswap',
    role: 'Splits swaps across Stellar DEXs',
    source: SOROSWAP,
  },
  {
    id: 'CBQDHNBFBZYE4MKPWBSJOPIYLW4SFSXAXUTSXJN76GNKYVYPCKWC6QUK',
    name: 'Aquarius AMM Router',
    protocol: 'Aquarius',
    role: 'Entry point for Aquarius pools',
    source: AQUA,
  },
  {
    id: 'CDKFHFJIET3A73A2YN4KV7NSV32S6YGQMUFH3DNJXLBWL4SKEGVRNFKI',
    name: 'DeFindex Factory',
    protocol: 'DeFindex',
    role: 'Deploys DeFindex vaults',
    source: DEFINDEX,
  },
  {
    id: 'CBOOMLVN6JY5AZT523EBAKLXJBNTZHXXLQEBPOKQEXC7WSC474325NBB',
    name: 'DeFindex Blend Fixed USDC strategy v2.1',
    protocol: 'DeFindex',
    role: 'Vault strategy that lends USDC on Blend',
    source: DEFINDEX,
  },
  {
    id: 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75',
    name: 'USDC (Circle) asset contract',
    protocol: 'Circle',
    role: 'The Stellar Asset Contract for USDC',
    // Not listed as a C… address by Circle: derived from Circle's issuer
    // (USDC:GA5ZSEJY…KZVN on their page) and the public passphrase. The test
    // re-derives it, so a typo here fails CI.
    source: CIRCLE,
  },
];
