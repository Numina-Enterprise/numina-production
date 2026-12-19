# Recorded information and provenance

Recorded December 18, 2026.

## Physics, stated narrowly

In the double-slit experiment, light passing through two slits can form an
interference pattern. When which-path information becomes recorded in atoms
or the environment, interference visibility falls. Nobody has to read the
measurement for that physical correlation to matter. Partial path
information does not act like a simple on/off switch: as path
distinguishability rises, maximum interference visibility falls, summarized
by:

`visibility^2 + distinguishability^2 <= 1`

In July 2025, MIT physicists led by Wolfgang Ketterle reported an idealized
double-slit experiment in Physical Review Letters. Individual ultracold
atoms acted as slits, and the light was weak enough that each atom scattered
at most one photon. By preparing atoms in different states, the team changed
how much path information the atoms obtained. More path information meant
lower interference visibility. That supported Bohr's complementarity position
against Einstein's 1927 proposal that path information and full interference
could both be obtained at once.

Source: https://news.mit.edu/2025/famous-double-slit-experiment-holds-when-stripped-to-quantum-essentials-0728

The quantum mirage is related wave behavior in a different setting. Electron
partial waves scattered from a cobalt atom at one focus of an elliptical
corral on copper are coherently refocused, producing a weaker Kondo
signature at the empty second focus.

Source: https://pubmed.ncbi.nlm.nih.gov/10676952/

## Numina design principle

The closest Numina link is provenance. Recorded information can change what
can be verified even when no one reads it at the time. An agent action should
therefore leave a tamper-evident receipt that can be checked later,
independent of whether anyone was watching when the action happened.

Implementation:

- `src/numina-recorded-information.js`
- `config/numina-recorded-information.v1.json`
- `tests/numina-recorded-information.test.mjs`

The module models distinguishability and maximum interference visibility,
and evaluates whether a receipt record is recorded, tamper-evident, and
independently verifiable without requiring the original observer to have read
it.

## Honest limits

This is an engineering analogy only.

- It does not validate pair binding or the Singularity Protocol.
- It does not validate a consciousness claim.
- It does not show a way to break Ed25519.
- It does not show a way to break Bitcoin signatures.
- It does not demonstrate a Shor algorithm threat.
- It does not replace cryptographic verification, signed provenance, replay,
  or independent read-back receipts.
