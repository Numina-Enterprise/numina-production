import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeadAgent } from '../trading/src/lead-agent.mjs';
import { runResearch } from '../trading/src/research-agent.mjs';
import { evaluateProposal, DEFAULT_RISK_POLICY } from '../trading/src/risk-firewall.mjs';
import { buildResearchBrief } from '../trading/src/reporting.mjs';

const now = '2026-12-16T18:00:00.000Z';
const evidence = {
  source: 'test-fixture',
  observedAt: '2026-12-16T17:59:00.000Z',
  retrievedAt: now
};
const trustedPaperChecks = {
  verifyEvidence: candidate => candidate?.source === evidence.source,
  verifyVerifierApproval: receipt => receipt?.status === 'APPROVED' && receipt?.verifierId === 'independent-test-verifier'
};

test('Lead accepts only complete evidence-bearing handoffs', async () => {
  const lead = createLeadAgent({
    workers: {
      researcher: async () => ({
        market: 'BTC-USD',
        idea: 'Example hypothesis',
        evidence,
        nextStep: 'Independent review'
      })
    }
  });
  const accepted = await lead.dispatch({ id: 'task-1', owner: 'research', worker: 'researcher' });
  assert.equal(accepted.status, 'EVIDENCE_RECEIVED');
  const rejected = await lead.dispatch({ id: 'task-2', owner: 'research', worker: 'missing' });
  assert.equal(rejected.status, 'REJECTED');
});

test('Lead rejects handoffs without source timestamps', async () => {
  const lead = createLeadAgent({
    workers: { researcher: async () => ({
      market: 'BTC-USD', idea: 'Unsupported', evidence: {}, nextStep: 'Review'
    }) }
  });
  const result = await lead.dispatch({ id: 'task-3', owner: 'research', worker: 'researcher' });
  assert.equal(result.status, 'REJECTED');
});

test('research runner isolates missing collectors and collector errors', async () => {
  const report = await runResearch({
    now,
    collectors: {
      price: async () => [{
        instrument: 'BTC-USD',
        claim: 'Fixture trend observation',
        source: 'fixture://price',
        observedAt: evidence.observedAt,
        retrievedAt: evidence.retrievedAt,
        classification: 'TRENDING',
        hypothesis: { thesis: 'Example only', invalidation: 'Fixture condition fails' }
      }],
      news: async () => { throw new Error('sensitive collector detail must not leak'); }
    }
  });
  assert.equal(report.channels.price.status, 'COLLECTED');
  assert.equal(report.channels.news.status, 'COLLECTOR_ERROR');
  assert.equal(report.channels.news.error, 'collector failed; raw error details suppressed');
  assert.equal(report.channels.derivatives.status, 'MISSING_COLLECTOR');
  assert.equal(report.proposals.length, 1);
  assert.equal(report.proposals[0].status, 'RESEARCH_PROPOSAL_NOT_AN_ORDER');
  assert.equal(report.proposalsNote.includes('source authenticity is not established'), true);
});

test('research runner never promotes malformed evidence into a proposal', async () => {
  const report = await runResearch({
    now,
    collectors: {
      price: async () => [{
        instrument: 'BTC-USD', claim: 'No source timestamp', source: 'fixture://price',
        observedAt: 'not-a-date',
        hypothesis: { thesis: 'Unsupported', invalidation: 'Unsupported' }
      }]
    }
  });
  assert.equal(report.notVerifiedCount, 1);
  assert.equal(report.proposals.length, 0);
});

test('risk firewall defaults to deny and requires independent verification callbacks', () => {
  const proposal = {
    status: 'RESEARCH_PROPOSAL_NOT_AN_ORDER',
    instrument: 'BTC-USD',
    risk: { maxLossPct: 0.5, exposureUsd: 100 },
    evidence,
    verifierReceipt: { status: 'APPROVED', verifierId: 'independent-test-verifier' }
  };
  assert.equal(evaluateProposal(proposal, { now: Date.parse(now) }).allowed, false);
  const policy = { ...DEFAULT_RISK_POLICY, paperTradingEnabled: true };
  assert.equal(evaluateProposal(proposal, { policy, now: Date.parse(now) }).allowed, false);
  const result = evaluateProposal(proposal, {
    policy, now: Date.parse(now), ...trustedPaperChecks
  });
  assert.equal(result.allowed, true);
  assert.equal(result.mode, 'PAPER_ONLY');
  assert.equal(result.executionAuthorized, false);
  assert.equal(result.mode === 'LIVE', false);
});

test('risk firewall rejects stale evidence, excessive exposure and malformed policy', () => {
  const policy = { ...DEFAULT_RISK_POLICY, paperTradingEnabled: true };
  const proposal = {
    status: 'RESEARCH_PROPOSAL_NOT_AN_ORDER',
    instrument: 'BTC-USD',
    risk: { maxLossPct: 0.5, exposureUsd: 100 },
    evidence,
    verifierReceipt: { status: 'APPROVED', verifierId: 'independent-test-verifier' }
  };
  const checks = { ...trustedPaperChecks };
  assert.equal(evaluateProposal(proposal, {
    policy, now: Date.parse(now) + 2_000_000, ...checks
  }).allowed, false);
  const excessive = { ...proposal, risk: { maxLossPct: 0.5, exposureUsd: 1001 } };
  assert.equal(evaluateProposal(excessive, {
    policy, now: Date.parse(now), ...checks
  }).allowed, false);
  assert.equal(evaluateProposal(proposal, {
    policy: { ...policy, maxExposureUsd: Infinity }, now: Date.parse(now), ...checks
  }).allowed, false);
});

test('brief preserves channel status and proposal provenance', async () => {
  const report = await runResearch({
    now,
    collectors: {
      price: async () => [{
        instrument: 'ETH-USD', claim: 'Fixture observation', source: 'fixture://eth',
        observedAt: evidence.observedAt, retrievedAt: evidence.retrievedAt,
        hypothesis: { thesis: 'Fixture thesis', invalidation: 'Fixture invalidation' }
      }]
    }
  });
  const brief = buildResearchBrief(report);
  assert.match(brief, /Numina Market Research Brief/);
  assert.match(brief, /fixture:\/\/eth/);
  assert.match(brief, /does not authorize or execute trades/);
});
