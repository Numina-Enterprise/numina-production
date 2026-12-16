# Trading Desk Rulebook

Read this file before operating any component under `trading/`.

## Authority and boundaries

- The human owner retains all authority over policy changes and any future live-trading decision.
- Research agents may collect and summarize evidence; they may not execute, route, or authorize orders.
- The Lead coordinates tasks and checks evidence; it cannot override the risk firewall.
- The risk firewall is deterministic and defaults to rejection.
- This subsystem has no exchange credentials and no order-placement adapter.
- NUSD minting, treasury custody, settlement, and the Base bridge are outside this subsystem and must remain isolated.

## Handoff contract

Every delegated result must include `market`, `idea`, `evidence`, and `nextStep`. Evidence must identify its source and observation/retrieval timestamps. Missing or malformed evidence is not verified.

## Research contract

Research channels are independent: price, news, derivatives, institutional, on-chain, and quantitative. Preserve source attribution and timestamps. Do not manufacture missing observations or citations. Findings that cannot be supported are marked `NOT_VERIFIED`.

## Proposal and risk contract

A research proposal is not an order. The risk firewall requires current evidence, an independent verifier approval, a valid instrument, bounded loss and exposure, and an explicitly enabled paper-trading policy. Live trading is hard-disabled in the initial implementation.

## Reporting contract

Reports distinguish verified findings, unverified findings, rejected proposals, and missing channel results. Never describe a proposed relationship, market signal, backtest, or trade as established without its supporting evidence.

## Operational contract

- No side effects on import.
- No network calls, timers, child processes, or credential reads in core modules.
- No private keys, API tokens, exchange secrets, or account identifiers in logs or reports.
- Keep tests deterministic and offline.
