import { Networks, WebAuth, type Keypair } from '@stellar/stellar-sdk';

/**
 * Wallet linking by signed challenge, the SEP-10 pattern (ADR-008,
 * docs/API.md §4), on the pinned SDK's `WebAuth` helpers.
 *
 * **Either network.** A link proves who holds a key, and a G… key is the same
 * on testnet and mainnet, so the page asks for a challenge on whichever network
 * the wallet is on (fatih, 25 Dec 2026: linking must not make the user switch
 * networks). Only the two passphrases below are accepted. The challenge ID is
 * the hash, which covers the passphrase, so a challenge issued for one network
 * cannot be redeemed as the other.
 *
 * **Single use, and bound to the session that asked for it.** A signed
 * challenge is valid for its timeout, so without this, anyone who obtained one
 * inside that window could link the wallet to their own account. The challenge
 * ID is the transaction hash, which covers the body and not the signatures, so
 * the signed copy carries the same ID as the issued one.
 */
export const CHALLENGE_NETWORK_PASSPHRASE = Networks.TESTNET;

/** Every passphrase a link challenge may be issued and verified under. */
export const CHALLENGE_NETWORK_PASSPHRASES: readonly string[] = [Networks.TESTNET, Networks.PUBLIC];

export type ChallengeNetwork = 'testnet' | 'mainnet';

export function challengePassphrase(network: ChallengeNetwork): string {
  return network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET;
}

export interface ChallengeDomains {
  /** The home domain the challenge names (the dashboard's host). */
  readonly homeDomain: string;
  /** The host serving this auth endpoint; same as `homeDomain` under option B. */
  readonly webAuthDomain: string;
}

/** Issued challenges, so each verifies once and only for its own session. */
export interface ChallengeStore {
  remember(id: string, sessionTokenHash: string, expiresAt: number): Promise<void>;
  /** True exactly once, and only for the session it was issued to. Atomic. */
  consume(id: string, sessionTokenHash: string): Promise<boolean>;
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function issueWalletChallenge(args: {
  readonly serverKeypair: Keypair;
  readonly account: string;
  readonly domains: ChallengeDomains;
  readonly timeoutSeconds: number;
  readonly sessionTokenHash: string;
  readonly now: number;
  readonly store: ChallengeStore;
  /** Defaults to testnet, the answer before either network was accepted. */
  readonly network?: ChallengeNetwork;
}): Promise<{
  readonly challengeXdr: string;
  readonly networkPassphrase: string;
  readonly expiresAt: number;
}> {
  const passphrase = challengePassphrase(args.network ?? 'testnet');
  const challengeXdr = WebAuth.buildChallengeTx(
    args.serverKeypair,
    args.account,
    args.domains.homeDomain,
    args.timeoutSeconds,
    passphrase,
    args.domains.webAuthDomain,
  );
  const { tx } = WebAuth.readChallengeTx(
    challengeXdr,
    args.serverKeypair.publicKey(),
    passphrase,
    args.domains.homeDomain,
    args.domains.webAuthDomain,
  );
  const expiresAt = args.now + args.timeoutSeconds;
  await args.store.remember(hex(new Uint8Array(tx.hash())), args.sessionTokenHash, expiresAt);
  return { challengeXdr, networkPassphrase: passphrase, expiresAt };
}

/**
 * The wallet account that signed, or null. Null covers every refusal alike:
 * not our challenge, wrong network, expired, unsigned, signed by someone else,
 * already used, or issued to another session.
 */
export async function verifyWalletChallenge(args: {
  readonly signedXdr: string;
  readonly serverPublicKey: string;
  readonly domains: ChallengeDomains;
  readonly sessionTokenHash: string;
  readonly store: ChallengeStore;
}): Promise<string | null> {
  let found: { account: string; id: string } | null = null;
  // Our server signature covers the hash, and the hash covers the passphrase,
  // so a challenge reads under exactly one of them; the rest refuse.
  for (const passphrase of CHALLENGE_NETWORK_PASSPHRASES) {
    found = verifyUnder(args, passphrase);
    if (found !== null) break;
  }
  if (found === null) return null;
  // Consumed last, so a forged or mis-signed attempt cannot burn the real one.
  return (await args.store.consume(found.id, args.sessionTokenHash)) ? found.account : null;
}

function verifyUnder(
  args: {
    readonly signedXdr: string;
    readonly serverPublicKey: string;
    readonly domains: ChallengeDomains;
  },
  passphrase: string,
): { account: string; id: string } | null {
  try {
    const read = WebAuth.readChallengeTx(
      args.signedXdr,
      args.serverPublicKey,
      passphrase,
      args.domains.homeDomain,
      args.domains.webAuthDomain,
    );
    const account = read.clientAccountID;
    // Throws InvalidChallengeError unless the client account signed (tested:
    // unsigned and stranger-signed both refuse), so its result needs no check.
    WebAuth.verifyChallengeTxSigners(
      args.signedXdr,
      args.serverPublicKey,
      passphrase,
      [account],
      args.domains.homeDomain,
      args.domains.webAuthDomain,
    );
    return { account, id: hex(new Uint8Array(read.tx.hash())) };
  } catch (error) {
    // The SDK wraps every refusal it understands in InvalidChallengeError,
    // garbage XDR included (checked against 17.0.1). Anything else is a fault
    // here, such as a missing global at the edge, and must surface. A bare
    // catch would report it to every user as "invalid challenge", for ever,
    // which is the shape #311 had.
    if (error instanceof WebAuth.InvalidChallengeError) return null;
    throw error;
  }
}
