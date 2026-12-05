import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialAppState } from '../data/categories';
import { decryptBackupData, encryptBackupData } from './cryptoBackup';

test('encryptBackupData and decryptBackupData roundtrip preserves state', async () => {
  const state = createInitialAppState();
  const encrypted = await encryptBackupData(state, 'mint-secret-2026');
  const parsedEnvelope = JSON.parse(encrypted);

  assert.equal(parsedEnvelope.format, 'pocketmint-encrypted-v1');
  assert.equal(parsedEnvelope.algorithm, 'AES-GCM');

  const restored = await decryptBackupData(encrypted, 'mint-secret-2026');
  assert.equal(restored.primaryCurrency, state.primaryCurrency);
  assert.equal(restored.transactions.length, state.transactions.length);
  assert.equal(restored.savingsGoals.length, state.savingsGoals.length);
});

test('decryptBackupData rejects wrong passphrase', async () => {
  const state = createInitialAppState();
  const encrypted = await encryptBackupData(state, 'correct-passphrase');

  await assert.rejects(
    () => decryptBackupData(encrypted, 'wrong-passphrase'),
    /Incorrect passphrase/
  );
});
