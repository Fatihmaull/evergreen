#!/usr/bin/env node
/**
 * Secret drop (docs/ops/secret-drop.md): moves Worker secrets from an operator to a GitHub
 * Actions runner without the values ever appearing in a log, a workflow input, a chat or git.
 *
 *   open   <keyfile>                 runner: makes a one-time X25519 key pair, writes the private
 *                                    key to <keyfile> (0600) and prints the public key (base64)
 *   seal   <publicKey>               operator: reads a JSON object of NAME -> value on stdin and
 *                                    prints a sealed envelope (JSON) for that public key only
 *   unseal <keyfile> <envelopeFile> <outDir>
 *                                    runner: opens the envelope and writes each value to
 *                                    <outDir>/<NAME> (0600). Prints the names only.
 *
 * Crypto: ephemeral X25519 on the sender side, HKDF-SHA256 over the shared secret, AES-256-GCM.
 * The private key lives only on the runner for the length of one run, so a sealed envelope
 * committed to a branch is useless to anyone else, then and later.
 */
import { Buffer } from 'node:buffer';
import process from 'node:process';
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INFO = Buffer.from('evergreen secret-drop v1');
/** Secret names a drop may carry. Anything else is refused. */
export const ALLOWED_NAMES = new Set(['DATABASE_URL', 'EMAIL_API_KEY', 'MAINNET_ENGINE_RPC_URL']);
/** `api.DATABASE_URL` style keys: which Worker, which secret. */
export const ALLOWED_KEY = /^(api|scheduler)\.([A-Z][A-Z0-9_]{0,63})$/;

const rawPublic = (key) => key.export({ format: 'der', type: 'spki' }).subarray(-32);
const publicFromRaw = (raw) =>
  createPublicKey({
    key: Buffer.concat([Buffer.from('302a300506032b656e032100', 'hex'), raw]),
    format: 'der',
    type: 'spki',
  });
const aesKey = (shared, salt) => Buffer.from(hkdfSync('sha256', shared, salt, INFO, 32));

export function openDrop() {
  const { publicKey, privateKey } = generateKeyPairSync('x25519');
  return {
    publicKey: rawPublic(publicKey).toString('base64'),
    privatePem: privateKey.export({ format: 'pem', type: 'pkcs8' }),
  };
}

export function seal(publicKeyB64, values) {
  const raw = Buffer.from(publicKeyB64, 'base64');
  if (raw.length !== 32) throw new Error('bad public key');
  checkValues(values);
  const eph = generateKeyPairSync('x25519');
  const shared = diffieHellman({ privateKey: eph.privateKey, publicKey: publicFromRaw(raw) });
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', aesKey(shared, salt), iv);
  const ct = Buffer.concat([cipher.update(JSON.stringify(values), 'utf8'), cipher.final()]);
  return {
    v: 1,
    epk: rawPublic(eph.publicKey).toString('base64'),
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ct: ct.toString('base64'),
  };
}

export function unseal(privatePem, envelope) {
  if (envelope?.v !== 1) throw new Error('bad envelope');
  const shared = diffieHellman({
    privateKey: createPrivateKey(privatePem),
    publicKey: publicFromRaw(Buffer.from(envelope.epk, 'base64')),
  });
  const decipher = createDecipheriv(
    'aes-256-gcm',
    aesKey(shared, Buffer.from(envelope.salt, 'base64')),
    Buffer.from(envelope.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const text = Buffer.concat([
    decipher.update(Buffer.from(envelope.ct, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const values = JSON.parse(text);
  checkValues(values);
  return values;
}

function checkValues(values) {
  if (typeof values !== 'object' || values === null || Array.isArray(values))
    throw new Error('values must be an object');
  const keys = Object.keys(values);
  if (keys.length === 0 || keys.length > 8) throw new Error('1 to 8 values');
  for (const key of keys) {
    const m = ALLOWED_KEY.exec(key);
    if (m === null || !ALLOWED_NAMES.has(m[2])) throw new Error(`name not allowed: ${key}`);
    const value = values[key];
    if (typeof value !== 'string' || value === '' || value.length > 4096 || /[\r\n]/.test(value))
      throw new Error(`bad value for ${key}`);
  }
}

async function main(argv) {
  const [command, ...args] = argv;
  if (command === 'open') {
    const [keyfile] = args;
    const { publicKey, privatePem } = openDrop();
    writeFileSync(keyfile, privatePem, { mode: 0o600 });
    process.stdout.write(`${publicKey}\n`);
  } else if (command === 'seal') {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const values = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    process.stdout.write(`${JSON.stringify(seal(args[0], values))}\n`);
  } else if (command === 'unseal') {
    const [keyfile, envelopeFile, outDir] = args;
    const values = unseal(
      readFileSync(keyfile, 'utf8'),
      JSON.parse(readFileSync(envelopeFile, 'utf8')),
    );
    mkdirSync(outDir, { recursive: true, mode: 0o700 });
    chmodSync(outDir, 0o700);
    for (const [key, value] of Object.entries(values)) {
      writeFileSync(join(outDir, key), value, { mode: 0o600 });
      process.stdout.write(`${key}\n`);
    }
  } else {
    process.stderr.write('usage: secret-drop.mjs open|seal|unseal ...\n');
    process.exitCode = 2;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`secret-drop: ${error.message}\n`);
    process.exitCode = 1;
  });
}
