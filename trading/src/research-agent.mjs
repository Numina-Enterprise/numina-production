import { RESEARCH_CHANNELS, validateEvidence, isNonEmptyString } from './contracts.mjs';

const ALLOWED_CLASSIFICATIONS = new Set(['TRENDING', 'RANGING', 'VOLATILE', 'UNKNOWN']);

function normalizeFinding(channel, finding, now) {
  if (!finding || typeof finding !== 'object' || Array.isArray(finding)) {
    return { channel, status: 'NOT_VERIFIED', reason: 'finding must be an object' };
  }
  const evidence = {
    source: finding.source,
    observedAt: finding.observedAt,
    retrievedAt: finding.retrievedAt || now
  };
  const checked = validateEvidence(evidence);
  if (!checked.ok || !isNonEmptyString(finding.claim)) {
    return { channel, status: 'NOT_VERIFIED', reason: checked.ok ? 'claim is required' : checked.reason };
  }
  return {
    channel,
    status: 'SOURCE_FIELDS_PRESENT',
    instrument: isNonEmptyString(finding.instrument) ? finding.instrument : null,
    claim: finding.claim,
    evidence,
    metrics: finding.metrics && typeof finding.metrics === 'object' ? finding.metrics : null,
    classification: ALLOWED_CLASSIFICATIONS.has(finding.classification) ? finding.classification : 'UNKNOWN',
    hypothesis: finding.hypothesis && typeof finding.hypothesis === 'object' ? finding.hypothesis : null
  };
}

export async function runResearch({ collectors = {}, now = new Date().toISOString(), maxIdeas = 5 } = {}) {
  if (!Number.isInteger(maxIdeas) || maxIdeas < 1 || maxIdeas > 5) {
    throw new RangeError('maxIdeas must be an integer from 1 to 5');
  }
  const channelResults = {};
  for (const channel of RESEARCH_CHANNELS) {
    const collector = collectors[channel];
    if (typeof collector !== 'function') {
      channelResults[channel] = { status: 'MISSING_COLLECTOR', findings: [] };
      continue;
    }
    try {
      const raw = await collector();
      const findings = (Array.isArray(raw) ? raw : []).map(item => normalizeFinding(channel, item, now));
      channelResults[channel] = {
        status: findings.length ? 'COLLECTED' : 'NO_FINDINGS',
        findings
      };
    } catch {
      channelResults[channel] = {
        status: 'COLLECTOR_ERROR',
        error: 'collector failed; raw error details suppressed',
        findings: []
      };
    }
  }

  const sourceFieldsPresent = RESEARCH_CHANNELS.flatMap(channel =>
    channelResults[channel].findings.filter(item => item.status === 'SOURCE_FIELDS_PRESENT')
  );
  const ideas = [];
  for (const finding of sourceFieldsPresent) {
    const hypothesis = finding.hypothesis;
    if (!hypothesis || !isNonEmptyString(finding.instrument) ||
        !isNonEmptyString(hypothesis.thesis) || !isNonEmptyString(hypothesis.invalidation)) continue;
    ideas.push({
      instrument: finding.instrument,
      thesis: hypothesis.thesis,
      invalidation: hypothesis.invalidation,
      classification: finding.classification,
      evidence: finding.evidence,
      status: 'RESEARCH_PROPOSAL_NOT_AN_ORDER'
    });
    if (ideas.length >= maxIdeas) break;
  }

  return Object.freeze({
    schema: 'numina.trading.research-report.v1',
    generatedAt: now,
    channels: channelResults,
    sourceFieldsPresentCount: sourceFieldsPresent.length,
    notVerifiedCount: RESEARCH_CHANNELS.flatMap(channel =>
      channelResults[channel].findings.filter(item => item.status === 'NOT_VERIFIED')
    ).length,
    proposals: ideas,
    proposalsNote: 'Source fields are syntactically present; source authenticity is not established. Proposals are hypotheses for review, not trade instructions or evidence of expected returns.'
  });
}
