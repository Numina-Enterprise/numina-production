/**
 * Copyright (c) 2026 Samuel J. Kott and SK Consulting LLC dba Numina Labs
 * License: BSD-3-Clause (see ../LICENSE.md)
 *
 * Source issuer registry validation. Registry authenticity/digest pinning is an
 * external governance responsibility; this module validates its contents only.
 */
import { createHash } from 'node:crypto';

function fail(code) { throw new Error(code); }
function iso(value, field) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('ISSUER_REGISTRY_' + field);
  return Date.parse(value);
}
function decodeKey(value) {
  if (typeof value !== 'string' || !/^(?:[A-Za-z0-9+/]{4}){10,11}[A-Za-z0-9+/]{0,3}={0,2}$/.test(value)) fail('ISSUER_REGISTRY_PUBLIC_KEY');
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32 || key.toString('base64') !== value) fail('ISSUER_REGISTRY_PUBLIC_KEY');
  return key;
}

export function validateSourceIssuerRegistry(registry) {
  if (!registry || typeof registry !== 'object' || Array.isArray(registry)
    || registry.schema !== 'numina.source-issuer-registry.v1'
    || typeof registry.registryId !== 'string' || !registry.registryId
    || !Number.isInteger(registry.version) || registry.version < 1
    || !Array.isArray(registry.issuers)) fail('ISSUER_REGISTRY_SHAPE');
  iso(registry.issuedAt, 'ISSUED_AT');
  const issuers = new Map();
  const keys = new Map();
  for (const issuer of registry.issuers) {
    if (!issuer || typeof issuer.issuerId !== 'string'
      || !/^[a-z0-9][a-z0-9._:-]{2,127}$/.test(issuer.issuerId)
      || typeof issuer.displayName !== 'string' || !issuer.displayName
      || !Array.isArray(issuer.keys) || issuers.has(issuer.issuerId)) fail('ISSUER_REGISTRY_ISSUER');
    issuers.set(issuer.issuerId, issuer);
    for (const entry of issuer.keys) {
      if (!entry || entry.algorithm !== 'Ed25519'
        || !['active', 'retired', 'revoked'].includes(entry.status)
        || typeof entry.kid !== 'string' || !/^[a-f0-9]{64}$/.test(entry.kid)
        || keys.has(entry.kid)) fail('ISSUER_REGISTRY_KEY');
      const publicKey = decodeKey(entry.publicKey);
      const digest = createHash('sha256').update(publicKey).digest('hex');
      if (digest !== entry.kid) fail('ISSUER_REGISTRY_KID_MISMATCH');
      const validFrom = iso(entry.validFrom, 'VALID_FROM');
      const validUntil = entry.validUntil == null ? null : iso(entry.validUntil, 'VALID_UNTIL');
      const revokedAt = entry.revokedAt == null ? null : iso(entry.revokedAt, 'REVOKED_AT');
      if (validUntil !== null && validUntil < validFrom) fail('ISSUER_REGISTRY_VALIDITY_RANGE');
      if (entry.status === 'revoked' && (!revokedAt || typeof entry.revocationReason !== 'string' || !entry.revocationReason)) fail('ISSUER_REGISTRY_REVOCATION');
      if (entry.status !== 'revoked' && (revokedAt !== null || entry.revocationReason != null)) fail('ISSUER_REGISTRY_REVOCATION_FIELDS');
      if (entry.supersedes != null && (typeof entry.supersedes !== 'string' || !/^[a-f0-9]{64}$/.test(entry.supersedes) || entry.supersedes === entry.kid)) fail('ISSUER_REGISTRY_ROTATION');
      keys.set(entry.kid, { issuerId: issuer.issuerId, entry, publicKey, validFrom, validUntil, revokedAt });
    }
  }
  for (const value of keys.values()) {
    const previousKid = value.entry.supersedes;
    if (previousKid) {
      const previous = keys.get(previousKid);
      if (!previous || previous.issuerId !== value.issuerId || previous.validFrom >= value.validFrom
        || !['retired', 'revoked'].includes(previous.entry.status)
        || previous.validUntil === null || previous.validUntil >= value.validFrom) fail('ISSUER_REGISTRY_ROTATION_CHAIN');
    }
  }
  return { registryId: registry.registryId, version: registry.version, issuers, keys };
}

/**
 * Authorizes one already signature-verified Ed25519 public key against the
 * registry. keyId may be the legacy 24-hex receipt prefix; it must resolve to
 * exactly one full SHA-256 key ID. signedAt is mandatory for validity checks.
 */
export function authorizeSourceIssuerKey(registry, { keyId, publicKey, issuerId, signedAt } = {}) {
  let validated;
  try { validated = validateSourceIssuerRegistry(registry); }
  catch (error) { return { authorized: false, reason: error.message }; }
  if (typeof keyId !== 'string' || !/^[a-f0-9]{24,64}$/.test(keyId)) return { authorized: false, reason: 'ISSUER_KEY_ID_INVALID' };
  if (typeof signedAt !== 'string' || !Number.isFinite(Date.parse(signedAt))) return { authorized: false, reason: 'ISSUER_SIGNED_AT_REQUIRED' };
  let raw;
  try { raw = Buffer.isBuffer(publicKey) ? Buffer.from(publicKey) : Buffer.from(publicKey, 'base64'); }
  catch { return { authorized: false, reason: 'ISSUER_PUBLIC_KEY_INVALID' }; }
  if (raw.length !== 32) return { authorized: false, reason: 'ISSUER_PUBLIC_KEY_INVALID' };
  const fullKid = createHash('sha256').update(raw).digest('hex');
  if (!fullKid.startsWith(keyId)) return { authorized: false, reason: 'ISSUER_KEY_ID_MISMATCH' };
  const matches = [...validated.keys.values()].filter((value) => value.entry.kid.startsWith(keyId));
  if (matches.length !== 1) return { authorized: false, reason: matches.length ? 'ISSUER_KEY_ID_AMBIGUOUS' : 'ISSUER_UNKNOWN_KEY' };
  const match = matches[0];
  if (match.entry.kid !== fullKid || !match.publicKey.equals(raw)) return { authorized: false, reason: 'ISSUER_PUBLIC_KEY_MISMATCH' };
  if (issuerId !== undefined && issuerId !== match.issuerId) return { authorized: false, reason: 'ISSUER_ID_MISMATCH' };
  if (match.entry.status === 'revoked') return { authorized: false, reason: 'ISSUER_KEY_REVOKED' };
  const at = Date.parse(signedAt);
  if (at < match.validFrom || (match.validUntil !== null && at > match.validUntil)) return { authorized: false, reason: 'ISSUER_KEY_OUTSIDE_VALIDITY' };
  return { authorized: true, issuerId: match.issuerId, kid: fullKid, status: match.entry.status };
}
