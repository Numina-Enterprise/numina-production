import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  RECORDED_INFORMATION_LIMITS,
  RECORDED_INFORMATION_MODEL_ID,
  evaluateReceiptRecord,
  evaluateRecordedInformation,
  maxInterferenceVisibility,
} from '../src/numina-recorded-information.js';

test('no recorded path information leaves full visibility available', () => {
  const result = evaluateRecordedInformation({
    pathInformationRecorded: false,
    distinguishability: 0,
    observerRead: false,
  });
  assert.equal(result.model, RECORDED_INFORMATION_MODEL_ID);
  assert.equal(result.maxInterferenceVisibility, 1);
  assert.equal(result.recordedInformationMattersWithoutObserverRead, false);
});

test('recorded path information matters without an observer read', () => {
  const result = evaluateRecordedInformation({
    pathInformationRecorded: true,
    distinguishability: 0.6,
    observerRead: false,
  });
  assert.equal(result.observerRead, false);
  assert.equal(result.observerReadRequired, false);
  assert.equal(result.recordedInformationMattersWithoutObserverRead, true);
  assert.ok(Math.abs(result.maxInterferenceVisibility - 0.8) < 1e-12);
});

test('full distinguishability leaves no interference visibility', () => {
  assert.equal(maxInterferenceVisibility(1), 0);
  assert.throws(() => maxInterferenceVisibility(1.01), /0 to 1/);
  assert.throws(
    () => evaluateRecordedInformation({ distinguishability: 0.5 }),
    /requires recorded path information/,
  );
});

test('receipt verification does not require the original observer', () => {
  const result = evaluateReceiptRecord({
    receiptHash: 'a'.repeat(64),
    recordedAt: '2026-12-18T10:17:46.000Z',
    tamperEvident: true,
    independentlyVerifiable: true,
    observerRead: false,
  });
  assert.equal(result.status, 'RECORDED_AND_INDEPENDENTLY_VERIFIABLE');
  assert.equal(result.verificationDoesNotRequireOriginalObserver, true);
  assert.deepEqual(result.gaps, []);
});

test('incomplete receipt records fail closed with named gaps', () => {
  const result = evaluateReceiptRecord({
    receiptHash: 'not-a-hash',
    recordedAt: 'not-a-date',
    tamperEvident: false,
    independentlyVerifiable: false,
  });
  assert.equal(result.status, 'RECEIPT_RECORD_INCOMPLETE');
  assert.equal(result.verificationDoesNotRequireOriginalObserver, false);
  assert.equal(result.gaps.length, 4);
});

test('metadata and documentation keep the honest limits', () => {
  const metadata = JSON.parse(readFileSync(
    new URL('../config/numina-recorded-information.v1.json', import.meta.url),
    'utf8',
  ));
  const doc = readFileSync(
    new URL('../docs/Recorded-Information-Provenance-2026-12-18.md', import.meta.url),
    'utf8',
  );

  assert.equal(metadata.status, 'ENGINEERING_ANALOGY_ONLY');
  assert.deepEqual(metadata.limits, { ...RECORDED_INFORMATION_LIMITS });
  assert.match(doc, /engineering analogy only/i);
  assert.match(doc, /does not validate pair binding/i);
  assert.match(doc, /does not show a way to break Ed25519/i);
  assert.match(doc, /does not demonstrate a Shor algorithm threat/i);
});
