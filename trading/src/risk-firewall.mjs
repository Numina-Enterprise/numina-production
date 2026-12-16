const REASONS = Object.freeze({
  LIVE_DISABLED: 'live trading is disabled',
  PAPER_DISABLED: 'paper trading is disabled',
  EVIDENCE_REQUIRED: 'independent evidence verification is required',
  VERIFIER_REQUIRED: 'independent verifier approval is required',
  INSTRUMENT_REQUIRED: 'instrument is required',
  LOSS_LIMIT: 'proposed loss exceeds policy limit',
  EXPOSURE_LIMIT: 'proposed exposure exceeds policy limit',
  INVALID_METRIC: 'risk metrics or policy limits must be finite non-negative numbers'
});

export const DEFAULT_RISK_POLICY = Object.freeze({
  paperTradingEnabled: false,
  liveTradingEnabled: false,
  maxLossPct: 1,
  maxExposureUsd: 1000,
  maxEvidenceAgeMs: 15 * 60 * 1000
});

export function evaluateProposal(proposal, {
  policy = DEFAULT_RISK_POLICY,
  now = Date.now(),
  verifyEvidence,
  verifyVerifierApproval
} = {}) {
  const reject = reason => Object.freeze({ allowed: false, mode: 'NONE', reason });
  if (!policy || policy.liveTradingEnabled !== false) return reject(REASONS.LIVE_DISABLED);
  if (policy.paperTradingEnabled !== true) return reject(REASONS.PAPER_DISABLED);
  if (!Number.isFinite(now) || !Number.isFinite(policy.maxLossPct) || policy.maxLossPct < 0 ||
      !Number.isFinite(policy.maxExposureUsd) || policy.maxExposureUsd < 0 ||
      !Number.isFinite(policy.maxEvidenceAgeMs) || policy.maxEvidenceAgeMs < 0) {
    return reject(REASONS.INVALID_METRIC);
  }
  if (!proposal || typeof proposal !== 'object') return reject('proposal is required');
  if (proposal.status !== 'RESEARCH_PROPOSAL_NOT_AN_ORDER') return reject('proposal status is not eligible');

  let evidenceVerified = false;
  try {
    evidenceVerified = typeof verifyEvidence === 'function' &&
      verifyEvidence(proposal.evidence) === true;
  } catch {
    evidenceVerified = false;
  }
  if (!evidenceVerified) return reject(REASONS.EVIDENCE_REQUIRED);

  let verifierApproved = false;
  try {
    verifierApproved = typeof verifyVerifierApproval === 'function' &&
      verifyVerifierApproval(proposal.verifierReceipt, proposal) === true;
  } catch {
    verifierApproved = false;
  }
  if (!verifierApproved) return reject(REASONS.VERIFIER_REQUIRED);

  if (typeof proposal.instrument !== 'string' || !proposal.instrument.trim()) return reject(REASONS.INSTRUMENT_REQUIRED);

  const lossPct = proposal.risk?.maxLossPct;
  const exposureUsd = proposal.risk?.exposureUsd;
  if (!Number.isFinite(lossPct) || lossPct < 0 || !Number.isFinite(exposureUsd) || exposureUsd < 0) {
    return reject(REASONS.INVALID_METRIC);
  }
  if (lossPct > policy.maxLossPct) return reject(REASONS.LOSS_LIMIT);
  if (exposureUsd > policy.maxExposureUsd) return reject(REASONS.EXPOSURE_LIMIT);

  const observedAt = Date.parse(proposal.evidence?.observedAt || '');
  const retrievedAt = Date.parse(proposal.evidence?.retrievedAt || '');
  if (!Number.isFinite(observedAt) || !Number.isFinite(retrievedAt) ||
      retrievedAt < observedAt || retrievedAt > now || now - observedAt > policy.maxEvidenceAgeMs) {
    return reject(REASONS.EVIDENCE_REQUIRED);
  }

  return Object.freeze({
    allowed: true,
    mode: 'PAPER_ONLY',
    reason: 'proposal passed deterministic paper-trading policy checks',
    executionAuthorized: false
  });
}
