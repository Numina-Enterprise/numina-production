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
      news: async () => { throw new Error('fixture outage'); }
    }
  });
  assert.equal(report.channels.price.status, 'COLLECTED');
  assert.equal(report.channels.news.status, 'COLLECTOR_ERROR');
  assert.equal(report.channels.derivatives.status, 'MISSING_COLLECTOR');
  assert.equal(report.proposals.length, 1);
  assert.equal(report.proposals[0].status, 'RESEARCH_PROPOSAL_NOT_AN_ORDER');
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

test('risk firewall defaults to deny and never authorizes live execution', () => {
  const proposal = {
    status: 'RESEARCH_PROPOSAL_NOT_AN_ORDER',
    verified: true,
    verifierApproved: true,
    instrument: 'BTC-USD',
    risk: { maxLossPct: 0.5, exposureUsd: 100 },
    evidence
  };
  assert.equal(evaluateProposal(proposal, { now: Date.parse(now) }).allowed, false);
  const policy = { ...DEFAULT_RISK_POLICY, paperTradingEnabled: true };
  const result = evaluateProposal(proposal, { policy, now: Date.parse(now) });
  assert.equal(result.allowed, true);
  assert.equal(result.mode, 'PAPER_ONLY');
  assert.equal(result.executionAuthorized, false);
  assert.equal(result.mode === 'LIVE', false);
});

test('risk firewall rejects stale evidence and excessive exposure', () => {
  const policy = { ...DEFAULT_RISK_POLICY, paperTradingEnabled: true };
  const stale = {
    status: 'RESEARCH_PROPOSAL_NOT_AN_ORDER', verified: true, verifierApproved: true,
    instrument: 'BTC-USD', risk: { maxLossPct: 0.5, exposureUsd: 100 }, evidence
  };
  assert.equal(evaluateProposal(stale, { policy, now: Date.parse(now) + 2_000_000 }).allowed, false);
  const excessive = { ...stale, risk: { maxLossPct: 0.5, exposureUsd: 1001 } };
  assert.equal(evaluateProposal(excessive, { policy, now: Date.parse(now) }).allowed, false);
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
