# Numina Trading Intelligence Desk

This directory contains the initial, research-first trading-desk foundation.

## Implemented scope

- A Lead coordinator with explicit task ownership and evidence-bearing handoffs.
- A multi-channel research runner with six independently collected research angles.
- A deterministic, default-deny risk firewall for paper-trading proposals.
- A consolidated, source-linked research brief.
- Contract and policy tests.

## Explicit non-capabilities

This implementation does not connect to exchanges, place orders, hold credentials, move funds, mint or transfer NUSD, operate the Base bridge, or authorize live trading. Research output is not investment advice, a prediction guarantee, or proof of profitability.

Collectors are injected by the caller. No network access or scheduled job is started by importing these modules. Scheduling, provider integrations, signed attestations, and any live execution path require separate design and review.
