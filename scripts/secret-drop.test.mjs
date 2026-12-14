import { Buffer } from 'node:buffer';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { openDrop, seal, unseal } from './secret-drop.mjs';

const values = {
  'api.DATABASE_URL': 'postgresql://eg_api:pw@host/db?sslmode=require',
  'scheduler.DATABASE_URL': 'postgresql://eg_scheduler:pw2@host/db?sslmode=require',
  'api.EMAIL_API_KEY': 're_test_123',
};

test('a sealed drop opens only with its own private key', () => {
  const drop = openDrop();
  const envelope = seal(drop.publicKey, values);
  assert.equal(JSON.stringify(envelope).includes('pw2'), false);
  assert.deepEqual(unseal(drop.privatePem, envelope), values);
  const other = openDrop();
  assert.throws(() => unseal(other.privatePem, envelope));
});

test('a tampered envelope is refused', () => {
  const drop = openDrop();
  const envelope = seal(drop.publicKey, values);
  const ct = Buffer.from(envelope.ct, 'base64');
  ct[0] ^= 1;
  assert.throws(() => unseal(drop.privatePem, { ...envelope, ct: ct.toString('base64') }));
});

test('only allowed Workers and secret names', () => {
  const drop = openDrop();
  assert.throws(() => seal(drop.publicKey, { 'api.ENGINE_SECRET': 'S...' }), /not allowed/);
  assert.throws(() => seal(drop.publicKey, { 'web.DATABASE_URL': 'x' }), /not allowed/);
  assert.throws(() => seal(drop.publicKey, { 'api.DATABASE_URL': 'a\nb' }), /bad value/);
  assert.throws(() => seal(drop.publicKey, {}), /1 to 8/);
});

test('empty, oversized and too many values are refused', () => {
  const drop = openDrop();
  assert.throws(() => seal(drop.publicKey, { 'api.DATABASE_URL': '' }), /bad value/);
  assert.throws(() => seal(drop.publicKey, { 'api.DATABASE_URL': 'x'.repeat(4097) }), /bad value/);
  const many = {};
  for (let i = 0; i < 9; i += 1) many[`api.DATABASE_URL${i}`] = 'x';
  assert.throws(() => seal(drop.publicKey, many));
});

test('a malformed envelope or public key is refused', () => {
  const drop = openDrop();
  const envelope = seal(drop.publicKey, values);
  assert.throws(() => unseal(drop.privatePem, { ...envelope, v: 2 }), /bad envelope/);
  assert.throws(() => unseal(drop.privatePem, { ...envelope, epk: 'AAAA' }));
  assert.throws(() => seal('AAAA', values), /bad public key/);
});
