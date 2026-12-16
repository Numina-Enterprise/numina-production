<!-- Copyright (c) 2026 Samuel J. Kott and SK Consulting LLC dba Numina Labs. Author: Samuel J. Kott. Operator: SK Consulting LLC dba Numina Labs. License: BSD-3-Clause. -->

# Archive Seal v1

Author: Samuel J. Kott
Operator: SK Consulting LLC dba Numina Labs
Copyright (c) 2026 Samuel J. Kott and SK Consulting LLC dba Numina Labs
License: BSD-3-Clause (see ../LICENSE.md)

Archive Seal is the backup product from the 26 November 2026 memo. It takes a batch of existing Ed25519-signed logs, builds a hash tree, and signs the root with ML-DSA-65. Live Ed25519 signing is not modified. The tool writes a separate archive object.

## Logs it understands

1. Provenance manifests (`schemaVersion` `numina-provenance-manifest-v1`) whose `multiSignature` Ed25519 signatures verify over the repository transcript.
2. Evidence receipts of the shape in `scripts/trusted-release-evidence.mjs`: `algorithm` `Ed25519`, base64 raw public key, base64 signature over the canonical `{artifact_type, key_id, payload}`, and `key_id` equal to the first 24 hex characters of SHA-256(public key).

Any other record is rejected. A batch that fails its embedded Ed25519 checks is not sealed. These embedded checks establish signature integrity against the public key carried by each record; by themselves they do not establish that the key belongs to an authorized source issuer. The Archive Seal trust policy authenticates archive signers, not the issuers of the input records. Deployments that require source-issuer authorization must authenticate those input keys through a separate trusted registry or release-verification gate before sealing or accepting the batch.

## Tree

Leaf hash: `SHA-256(0x00 || canonical JSON of the whole record)`.

Node hash: `SHA-256(0x01 || left || right)`.

An odd level duplicates the last hash. The signed header includes the ordered leaf hashes and the root, so a reordered or edited record cannot be explained away as an odd-node duplicate.

## Signed statement

The signed bytes are the ASCII prefix `ARCHIVE-SEAL-V1\n` plus the canonical JSON of the archive with `signatures` removed. ML-DSA-65 signs those bytes with FIPS 204 context `singularity/archive-seal/v1`. This is not the RFC 10073 composite. The classical signatures remain the ones already inside the logs.

Each archive signature carries `signerId`, `kid` (SHA-256 of the 1,952-byte ML-DSA-65 public key), the public key, and the signature. The verifier checks `kid` against the public key and requires an independently provisioned trust policy. The policy is not read from the archive. It must have `v: 1`, `threshold: { k }`, and `signers: [{ signerId, kid, publicKey }]`. The verifier binds each signer ID to the exact public-key bytes and fingerprint in that policy; a self-presented key cannot authorize itself. Missing or malformed policy fails closed.

The archive's signed `threshold.k` must exactly equal the external policy threshold. Threshold acceptance is calculated using the policy value, never the archive value. Duplicate signer IDs or key fingerprints in the policy are rejected. The verifier also enforces the v1 product, suite, SHA-256 algorithm, leaf/node domain tags, odd-node rule, non-empty batch ID and timestamp, and positive integer leaf count; a valid signature over unsupported metadata is still rejected.

Example:

```json
{
  "v": 1,
  "threshold": { "k": 2 },
  "signers": [
    { "signerId": "authority", "kid": "<sha256-public-key>", "publicKey": "<base64-ml-dsa-65-public-key>" },
    { "signerId": "guardian", "kid": "<sha256-public-key>", "publicKey": "<base64-ml-dsa-65-public-key>" }
  ]
}
```

Protect and distribute this policy out of band through the Numina trust/governance process. Never accept a policy supplied solely by the archive being verified.

The threshold counts distinct `signerId` values. Two ML-DSA keys for the same person count as one person.

## Verifier results

`archive-verify` recomputes the leaves from the batch. A changed record produces `MERKLE_ROOT_MISMATCH` and, when the Ed25519 payload no longer matches, `ED25519_LOG_FAILED`. A changed archive signature produces `ML_DSA_FAILED` while the tree still matches. The verdict is `valid` only when every check passes. Archive Seal does not emit a legacy verdict: the post-quantum signature is ML-DSA-65, and the Ed25519 log signatures are inputs, not a migration mode.

## Source issuer registry v1 (proposed control; trust anchors not yet provisioned)

The machine-readable registry contract is defined at `modules/singularity-seal/schemas/source-issuer-registry.v1.schema.json`; the initial registry at `config/source-issuer-registry.json` is intentionally empty. No issuer or public key has been invented or implicitly trusted. An empty registry authorizes no source issuer.

**Identity.** Each issuer has a stable, non-reassignable `issuerId`. Each Ed25519 key entry is identified by the full lowercase SHA-256 digest (`kid`) of its 32-byte raw public key. The registry binds that digest to the exact base64 public-key bytes, algorithm, issuer, validity interval, and lifecycle status. Evidence receipt `key_id` values are only 24 hex characters; resolve them by comparing that prefix to exactly one full registry `kid`, then independently verify the full public-key digest and signature. Zero or multiple matches fail closed.

**Rotation.** Add a new key entry; never overwrite a key or reuse a `kid`. The new key must be independently authenticated out of band, assigned a validity start, and linked to the old full `kid` with `supersedes`. Keep the old key record. Mark it `retired` with `validUntil` after the approved overlap window. Retired keys may validate records whose trusted signing time falls within their recorded validity interval; they cannot sign new records after `validUntil`. A rotation is not authorization until the registry update is approved and its new digest is distributed through the trust channel.

**Revocation.** Revocation is monotonic: set status to `revoked`, record `revokedAt` and a reason, and never reactivate that key or remove its history. Revoked keys fail closed for new acceptance, including historical records, unless a separately governed archival exception explicitly establishes a trusted pre-revocation timestamp and a policy for compromise windows. Missing, malformed, ambiguous, or unverifiable timestamps fail closed. Replacing a revoked key requires a new key and a new `kid`.

**Registry authenticity and governance.** The registry is a trust input, never data supplied by the archive or source receipt. Consumers must pin the exact registry digest through an independently controlled release/governance channel and verify the registry schema, version monotonicity, approval/signature evidence, and rollback protection before use. This PR does not claim those external approval keys or issuer identities have been provisioned. The registry remains empty until the owner/governance process supplies and independently verifies issuer identities and public keys.

**Current enforcement boundary.** Archive Seal still verifies embedded Ed25519 signatures cryptographically; the empty registry is not yet wired as a mandatory source-issuer authorization gate. Until that verifier integration and real trust-anchor provisioning are complete, consumers must treat embedded input-record issuer identity as untrusted and must not describe a valid Archive Seal verdict as proof of authorized source origin.
