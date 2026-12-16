/**
 * Copyright (c) 2026 Samuel J. Kott and SK Consulting LLC dba Numina Labs
 * Author: Samuel J. Kott
 * Operator: SK Consulting LLC dba Numina Labs
 * License: BSD-3-Clause (see ../LICENSE.md)
 */

import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { authorizeSourceIssuerKey, validateSourceIssuerRegistry } from '../src/issuer-registry.mjs';
import assert from 'node:assert/strict';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { sealArchive, verifyArchive, archiveKeyFromSeed } from '../src/archive.mjs';
import { canonicalBytes, toBase64 } from '../src/canonical.mjs';
import { OBJECTS } from '../src/meta.mjs';
import { evidenceLog, provenanceRecord, legacyPerson } from './helpers.mjs';

function batch() {
  return [
    evidenceLog({ n: 1, label: 'a' }, Buffer.alloc(32, 5)),
    evidenceLog({ n: 2, label: 'b' }, Buffer.alloc(32, 6)),
    evidenceLog({ n: 3, label: 'c' }, Buffer.alloc(32, 7)),
  ];
}

function policy(keys, k = keys.length) {
  return {
    v: 1,
    threshold: { k },
    signers: keys.map((key) => ({ signerId: key.signerId, kid: key.kid, publicKey: toBase64(key.publicKey) })),
  };
}

test('archive seal round trip and batch tamper detection', () => {
  const records = batch();
  const snapshot = JSON.stringify(records);
  const key = archiveKeyFromSeed({ signerId: 'archivist', seed: Buffer.alloc(32, 9) });
  const archive = sealArchive(records, [key], {
    batchId: 'batch-1', signedAt: '2026-11-26T00:00:00.000Z', deterministic: true,
  });
  const trusted = policy([key]);
  assert.equal(JSON.stringify(records), snapshot);
  assert.equal(JSON.stringify(archive).includes(key.seed.toString('base64')), false);
  const ok = verifyArchive(archive, records, { policy: trusted });
  assert.equal(ok.ok, true);
  assert.equal(ok.verdict, 'valid');
  assert.equal(ok.signatures[0].components['ml-dsa-65'], 'pass');
  const tampered = structuredClone(records);
  tampered[1].payload.label = 'changed';
  const bad = verifyArchive(archive, tampered, { policy: trusted });
  assert.equal(bad.ok, false);
  assert.ok(bad.reasons.includes('MERKLE_ROOT_MISMATCH'));
  assert.ok(bad.reasons.includes('ED25519_LOG_FAILED'));
  const flipped = structuredClone(archive);
  const sig = Buffer.from(flipped.signatures[0].sig, 'base64');
  sig[20] ^= 0x01;
  flipped.signatures[0].sig = sig.toString('base64');
  const badSig = verifyArchive(flipped, records, { policy: trusted });
  assert.equal(badSig.ok, false);
  assert.ok(badSig.reasons.includes('ML_DSA_FAILED'));
  assert.equal(badSig.reasons.includes('MERKLE_ROOT_MISMATCH'), false);
});

test('archive threshold counts distinct people under trusted policy', () => {
  const records = batch();
  const one = archiveKeyFromSeed({ signerId: 'ada', seed: Buffer.alloc(32, 8) });
  const other = archiveKeyFromSeed({ signerId: 'bea', seed: Buffer.alloc(32, 12) });
  const doubled = sealArchive(records, [one, other], {
    batchId: 'people', signedAt: '2026-11-26T00:00:00.000Z', thresholdK: 2, deterministic: true,
  });
  // Simulate a duplicated signature from the same trusted signer. The policy
  // contains two distinct trusted identities, but the archive repeats one.
  doubled.signatures[1] = structuredClone(doubled.signatures[0]);
  const trustedDouble = policy([one, other], 2);
  const notEnough = verifyArchive(doubled, records, { policy: trustedDouble });
  assert.equal(notEnough.ok, false);
  assert.equal(notEnough.distinctSigners, 1);
  assert.ok(notEnough.reasons.includes('THRESHOLD_NOT_MET'));
  assert.equal(notEnough.signatures.filter((sig) => sig.counts === 1).length, 1);
  const enough = sealArchive(records, [one, other], {
    batchId: 'people', signedAt: '2026-11-26T00:00:00.000Z', thresholdK: 2, deterministic: true,
  });
  const passed = verifyArchive(enough, records, { policy: policy([one, other], 2) });
  assert.equal(passed.ok, true);
  assert.equal(passed.distinctSigners, 2);
});

test('archive verifier fails closed without independently trusted policy', () => {
  const records = batch();
  const attacker = archiveKeyFromSeed({ signerId: 'numina-authority', seed: Buffer.alloc(32, 31) });
  const archive = sealArchive(records, [attacker], {
    batchId: 'self-authorized', signedAt: '2026-11-26T00:00:00.000Z', deterministic: true,
  });
  const missing = verifyArchive(archive, records);
  assert.equal(missing.ok, false);
  assert.deepEqual(missing.reasons, ['ARCHIVE_POLICY_REQUIRED']);
  const victimPolicy = policy([archiveKeyFromSeed({ signerId: 'numina-authority', seed: Buffer.alloc(32, 32) })]);
  const rejected = verifyArchive(archive, records, { policy: victimPolicy });
  assert.equal(rejected.ok, false);
  assert.ok(rejected.reasons.includes('ML_DSA_FAILED'));
  assert.ok(rejected.signatures.some((item) => item.reason === 'UNKNOWN_OR_MISMATCHED_SIGNER'));
});

test('archive threshold must match the externally trusted threshold', () => {
  const records = batch();
  const first = archiveKeyFromSeed({ signerId: 'ada', seed: Buffer.alloc(32, 41) });
  const second = archiveKeyFromSeed({ signerId: 'bea', seed: Buffer.alloc(32, 42) });
  const archive = sealArchive(records, [first, second], {
    batchId: 'threshold-binding', signedAt: '2026-11-26T00:00:00.000Z', thresholdK: 1, deterministic: true,
  });
  const trusted = policy([first, second], 2);
  const result = verifyArchive(archive, records, { policy: trusted });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.includes('ARCHIVE_THRESHOLD_POLICY_MISMATCH'));
  assert.equal(result.threshold.k, 2);
});

test('archive verifier rejects valid signatures over unsupported v1 metadata', () => {
  const records = batch();
  const key = archiveKeyFromSeed({ signerId: 'authority', seed: Buffer.alloc(32, 61) });
  const original = sealArchive(records, [key], {
    batchId: 'metadata-binding', signedAt: '2026-11-26T00:00:00.000Z', deterministic: true,
  });
  const { signatures, ...body } = structuredClone(original);
  body.hash = 'sha512';
  const message = Buffer.concat([
    Buffer.from('ARCHIVE-SEAL-V1\n', 'utf8'),
    canonicalBytes(body),
  ]);
  const signature = Buffer.from(ml_dsa65.sign(message, key.secretKey, {
    context: Buffer.from(OBJECTS['archive-seal'].ctx, 'utf8'),
    extraEntropy: false,
  }));
  const malformedButSigned = {
    ...body,
    signatures: [{ ...signatures[0], sig: toBase64(signature) }],
  };
  const result = verifyArchive(malformedButSigned, records, { policy: policy([key]) });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.includes('ARCHIVE_METADATA'));
});

test('archive policy rejects duplicate identities and key substitution', () => {
  const records = batch();
  const key = archiveKeyFromSeed({ signerId: 'ada', seed: Buffer.alloc(32, 51) });
  const archive = sealArchive(records, [key], {
    batchId: 'policy-shape', signedAt: '2026-11-26T00:00:00.000Z', deterministic: true,
  });
  const duplicate = policy([key]);
  duplicate.signers.push({ ...duplicate.signers[0] });
  assert.ok(verifyArchive(archive, records, { policy: duplicate }).reasons.includes('ARCHIVE_POLICY_DUPLICATE_SIGNER'));
  const substituted = policy([key]);
  substituted.signers[0].publicKey = toBase64(Buffer.alloc(1952, 1));
  assert.ok(verifyArchive(archive, records, { policy: substituted }).reasons.includes('ARCHIVE_POLICY_KID_MISMATCH'));
});

test('archive accepts a provenance manifest without changing it', () => {
  const signer = legacyPerson('logger');
  const manifest = provenanceRecord([signer]);
  const before = JSON.stringify(manifest);
  const key = archiveKeyFromSeed({ signerId: 'archivist', seed: Buffer.alloc(32, 15) });
  const archive = sealArchive([manifest], [key], {
    batchId: 'prov', signedAt: '2026-11-26T00:00:00.000Z', deterministic: true,
  });
  assert.equal(JSON.stringify(manifest), before);
  assert.equal(verifyArchive(archive, [manifest], { policy: policy([key]) }).ok, true);
  const tampered = structuredClone(manifest);
  tampered.multiSignature.signers[0].signatureHex = 'ab'.repeat(64);
  const bad = verifyArchive(archive, [tampered], { policy: policy([key]) });
  assert.equal(bad.ok, false);
  assert.ok(bad.reasons.includes('MERKLE_ROOT_MISMATCH'));
});

import { authorizeSourceIssuerKey, validateSourceIssuerRegistry } from '../src/issuer-registry.mjs';
import { createHash } from 'node:crypto';

test('source issuer registry binds identities, rotations, validity, and revocation', () => {
  const raw = Buffer.alloc(32, 101);
  const kid = createHash('sha256').update(raw).digest('hex');
  const registry = {
    schema: 'numina.source-issuer-registry.v1',
    registryId: 'test-registry',
    version: 2,
    issuedAt: '2026-12-16T00:00:00.000Z',
    issuers: [{
      issuerId: 'numina-ci',
      displayName: 'Numina CI',
      keys: [{
        algorithm: 'Ed25519', kid, publicKey: raw.toString('base64'),
        status: 'active', validFrom: '2026-01-01T00:00:00.000Z',
        validUntil: null, revokedAt: null, revocationReason: null, supersedes: null,
      }],
    }],
  };
  assert.equal(validateSourceIssuerRegistry(registry).keys.size, 1);
  assert.equal(authorizeSourceIssuerKey(registry, {
    keyId: kid.slice(0, 24), publicKey: raw, issuerId: 'numina-ci', signedAt: '2026-12-15T00:00:00.000Z',
  }).authorized, true);
  assert.equal(authorizeSourceIssuerKey(registry, {
    keyId: kid, publicKey: raw, issuerId: 'spoofed-issuer', signedAt: '2026-12-15T00:00:00.000Z',
  }).reason, 'ISSUER_ID_MISMATCH');
  registry.issuers[0].keys[0].status = 'revoked';
  registry.issuers[0].keys[0].revokedAt = '2026-12-16T00:00:00.000Z';
  registry.issuers[0].keys[0].revocationReason = 'test compromise';
  assert.equal(authorizeSourceIssuerKey(registry, {
    keyId: kid, publicKey: raw, signedAt: '2026-12-15T00:00:00.000Z',
  }).reason, 'ISSUER_KEY_REVOKED');
  registry.issuers[0].keys[0].kid = '0'.repeat(64);
  assert.throws(() => validateSourceIssuerRegistry(registry), /ISSUER_REGISTRY_KID_MISMATCH/);
});
