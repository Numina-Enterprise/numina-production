export const RESEARCH_CHANNELS = Object.freeze([
  'price',
  'news',
  'derivatives',
  'institutional',
  'onchain',
  'quantitative'
]);

export const HANDOFF_FIELDS = Object.freeze(['market', 'idea', 'evidence', 'nextStep']);

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isIsoTimestamp(value) {
  if (!isNonEmptyString(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

export function validateEvidence(evidence) {
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) {
    return { ok: false, reason: 'evidence must be an object' };
  }
  if (!isNonEmptyString(evidence.source)) return { ok: false, reason: 'evidence source is required' };
  if (!isIsoTimestamp(evidence.observedAt)) return { ok: false, reason: 'evidence observedAt must be an ISO-8601 UTC timestamp' };
  if (!isIsoTimestamp(evidence.retrievedAt)) return { ok: false, reason: 'evidence retrievedAt must be an ISO-8601 UTC timestamp' };
  if (Date.parse(evidence.retrievedAt) < Date.parse(evidence.observedAt)) {
    return { ok: false, reason: 'retrievedAt cannot precede observedAt' };
  }
  return { ok: true };
}

export function validateHandoff(handoff) {
  if (!handoff || typeof handoff !== 'object' || Array.isArray(handoff)) {
    return { ok: false, reason: 'handoff must be an object' };
  }
  for (const field of HANDOFF_FIELDS) {
    if (handoff[field] === undefined || handoff[field] === null || handoff[field] === '') {
      return { ok: false, reason: field + ' is required' };
    }
  }
  const evidenceItems = Array.isArray(handoff.evidence) ? handoff.evidence : [handoff.evidence];
  if (evidenceItems.length === 0) return { ok: false, reason: 'at least one evidence item is required' };
  for (const item of evidenceItems) {
    const result = validateEvidence(item);
    if (!result.ok) return result;
  }
  return { ok: true };
}
