# Numina Trading Intelligence Desk — Initial Implementation

## Scope

This implementation translates the available guide pages 1–3 into an offline, research-first foundation:

1. Desk architecture and separation of responsibilities.
2. Lead coordinator and evidence-bearing task handoffs.
3. Research agent with independent market-data channels and a consolidated brief.

The guide's later pages have not yet been supplied, so this implementation does not infer their detailed backtest, execution, or operational designs.

## Components

- `trading/src/lead-agent.mjs`: deterministic task routing to injected workers. Each task has one owner and accepted results must satisfy the handoff contract.
- `trading/src/research-agent.mjs`: six independent collector interfaces: price, news, derivatives, institutional, on-chain, and quantitative. Missing collectors are reported; collector failures do not become findings.
- `trading/src/risk-firewall.mjs`: deterministic default-deny policy evaluation for paper-only proposals. Live trading is explicitly disabled and no order API exists.
- `trading/src/reporting.mjs`: human-readable market brief with source and timestamp attribution.
- `trading/AGENTS.md`: local operating rulebook.

## Trust boundaries

A source timestamp and source name establish traceability fields, not source authenticity. `VERIFIED_SOURCE_PRESENT` means the required provenance fields are present and syntactically valid; it is not cryptographic source verification. Independent verifier approval is a separate required input to the risk firewall.

No signing key, exchange credential, account identifier, provider integration, scheduler, network client, or treasury capability is included. Existing repository signing and release code is not modified.

## Execution lifecycle

Collectors are supplied by an integrating caller. Importing the modules performs no I/O. The research runner gathers findings, the Lead validates delegated handoffs, and reporting produces a brief. The risk firewall can evaluate a proposal for paper-only eligibility but cannot execute it.

## Validation

Run the focused tests with:

```sh
node --test tests/trading-desk.test.mjs
```

Run the repository suite using the existing `npm test` command in the repository's pinned Node environment. This branch does not claim either command has passed until CI executes it.
