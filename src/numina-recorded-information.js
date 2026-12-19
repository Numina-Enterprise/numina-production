// Recorded-information provenance model.
//
// Physics reference point, stated narrowly:
// - In double-slit experiments, which-path information recorded by atoms or
//   the environment reduces interference visibility. A person does not need
//   to read that information for the physical correlation to matter.
// - The July 2025 MIT idealized double-slit experiment used individual
//   ultracold atoms as slits and weak light so each atom scattered at most
//   one photon. More path information meant lower interference visibility.
// - The quantum mirage is coherent refocusing of electron partial waves in
//   an elliptical corral, producing a weaker Kondo signature at the empty
//   focus.
//
// Numina use is an engineering analogy only: agent actions should leave a
// tamper-evident receipt that can be verified later, whether or not anyone
// watched the action when it happened. This module does not validate pair
// binding, consciousness claims, or any claim that Ed25519 or Bitcoin
// signatures are broken.

export const RECORDED_INFORMATION_MODEL_ID =
  'numina-recorded-information-provenance-v1';

export const RECORDED_INFORMATION_LIMITS = Object.freeze({
  analogyOnly: true,
  validatesPairBinding: false,
  validatesConsciousnessClaim: false,
  breaksEd25519: false,
  breaksBitcoinSignatures: false,
  demonstratesShorThreat: false,
  observerReadRequired: false,
});

const SHA256_HEX = /^[0-9a-f]{64}$/;

function requireUnitInterval(name, value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new TypeError(`${name} must be a finite number from 0 to 1`);
  }
  return value;
}

export function maxInterferenceVisibility(distinguishability) {
  const d = requireUnitInterval('distinguishability', distinguishability);
  return Math.sqrt(Math.max(0, 1 - d * d));
}

export function evaluateRecordedInformation(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('input must be an object');
  }

  const distinguishability = requireUnitInterval(
    'distinguishability',
    input.distinguishability ?? 0,
  );
  const pathInformationRecorded = input.pathInformationRecorded === true;
  const observerRead = input.observerRead === true;

  if (!pathInformationRecorded && distinguishability !== 0) {
    throw new Error(
      'distinguishability requires recorded path information in this model',
    );
  }

  return Object.freeze({
    model: RECORDED_INFORMATION_MODEL_ID,
    pathInformationRecorded,
    observerRead,
    observerReadRequired: false,
    distinguishability,
    maxInterferenceVisibility: maxInterferenceVisibility(distinguishability),
    relation: 'visibility^2 + distinguishability^2 <= 1',
    recordedInformationMattersWithoutObserverRead: pathInformationRecorded,
    limits: RECORDED_INFORMATION_LIMITS,
  });
}

export function evaluateReceiptRecord(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('input must be an object');
  }

  const receiptHash = typeof input.receiptHash === 'string'
    ? input.receiptHash.toLowerCase()
    : '';
  const recordedAt = typeof input.recordedAt === 'string' ? input.recordedAt : '';
  const recordedAtMs = Date.parse(recordedAt);
  const observerRead = input.observerRead === true;

  const gaps = [];
  if (!SHA256_HEX.test(receiptHash)) gaps.push('receiptHash: SHA-256 hex required');
  if (!recordedAt || !Number.isFinite(recordedAtMs)) {
    gaps.push('recordedAt: valid date-time required');
  }
  if (input.tamperEvident !== true) gaps.push('tamperEvident: true required');
  if (input.independentlyVerifiable !== true) {
    gaps.push('independentlyVerifiable: true required');
  }

  return Object.freeze({
    model: RECORDED_INFORMATION_MODEL_ID,
    status: gaps.length === 0
      ? 'RECORDED_AND_INDEPENDENTLY_VERIFIABLE'
      : 'RECEIPT_RECORD_INCOMPLETE',
    receiptHash: SHA256_HEX.test(receiptHash) ? receiptHash : null,
    recordedAt: Number.isFinite(recordedAtMs)
      ? new Date(recordedAtMs).toISOString()
      : null,
    observerRead,
    observerReadRequired: false,
    verificationDoesNotRequireOriginalObserver: gaps.length === 0,
    gaps: Object.freeze(gaps),
    limits: RECORDED_INFORMATION_LIMITS,
  });
}
