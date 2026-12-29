// MIT, NMKR. See LICENSE-sokosumi.txt.
// Adapted from https://github.com/masumi-network/sokosumi/blob/bfaf8fca1eefd57dd401318cd9452594c4498d9c/apps/core/src/lib/image-studio/fal-webhook.ts
// Plain JS, strict input checks, short rotation cache, coalesced lookups and no redirects.
import crypto from "node:crypto";

/**
 * ED25519 verification for fal webhook deliveries.
 *
 * Reference: https://fal.ai/docs/model-endpoints/webhooks
 *
 * The signed message is four values joined by newlines:
 *   request id, user id, timestamp, hex sha256 of the raw body.
 *
 * The raw body must be the exact bytes fal sent. Verifying a re-serialized
 * object would verify our own JSON round-trip, not fal's payload, and would
 * pass for a body we had already altered.
 */

const JWKS_URL = "https://rest.fal.ai/.well-known/jwks.json";
const JWKS_CACHE_MS = 60 * 1000;
/** fal's documented replay window. */
export const TIMESTAMP_LEEWAY_SECONDS = 300;

export function readWebhookHeaders(headers) {
  return {
    requestId: headers.get("x-fal-webhook-request-id"),
    userId: headers.get("x-fal-webhook-user-id"),
    timestamp: headers.get("x-fal-webhook-timestamp"),
    signature: headers.get("x-fal-webhook-signature"),
  };
}

// Keep responses and in-flight lookups scoped to the transport that obtained them.
const cache = new WeakMap()

async function loadPublicKeys(fetchImpl, now) {
  const current = cache.get(fetchImpl)
  if (current && now - current.fetchedAt < JWKS_CACHE_MS) return current.keys
  const keys = fetchKeys(fetchImpl)
  const record = { keys, fetchedAt: now }
  cache.set(fetchImpl, record)
  try {
    return await keys
  } catch (error) {
    if (cache.get(fetchImpl) === record) cache.delete(fetchImpl)
    throw error
  }
}

async function fetchKeys(fetchImpl) {
  const response = await fetchImpl(JWKS_URL, {
    signal: AbortSignal.timeout(8000), redirect: "error",
  });
  if (!response.ok)
    throw new Error(`fal JWKS fetch failed (${response.status})`);
  const body = await response.json();
  if (!Array.isArray(body.keys)) throw new Error("fal JWKS has no keys");

  const keys = [];
  for (const entry of body.keys) {
    if (typeof entry !== "object" || entry === null) continue;
    const { x } = entry;
    if (typeof x !== "string" || Buffer.from(x, "base64url").length !== 32) continue;
    if ((entry.crv && entry.crv !== "Ed25519") || (entry.kty && entry.kty !== "OKP")) continue;
    try {
      keys.push(
        crypto.createPublicKey({
          key: { kty: "OKP", crv: "Ed25519", x },
          format: "jwk",
        }),
      );
    } catch {
      // A key we cannot parse is not a reason to reject a delivery another
      // key can verify.
    }
  }
  if (keys.length === 0) throw new Error("fal JWKS had no usable Ed25519 key");
  return keys;
}

/**
 * @param rawBody The exact bytes received, not a re-encoded object.
 */
export async function verifyFalWebhook(options) {
  const { requestId, userId, timestamp, signature } = options.headers;
  if (!requestId || !userId || !timestamp || !signature) {
    return { ok: false, reason: "missing_headers" };
  }

  const sentAt = Number(timestamp);
  if (!/^\d{1,12}$/.test(timestamp)) {
    return { ok: false, reason: "bad_timestamp" };
  }
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000);
  if (Math.abs(nowSeconds - sentAt) > TIMESTAMP_LEEWAY_SECONDS) {
    return { ok: false, reason: "stale_timestamp" };
  }

  if (!/^[a-f0-9]{128}$/i.test(signature)) return { ok: false, reason: "bad_signature_encoding" };
  const signatureBytes = Buffer.from(signature, "hex");

  const bodyHash = crypto
    .createHash("sha256")
    .update(options.rawBody)
    .digest("hex");
  const message = Buffer.from(
    [requestId, userId, timestamp, bodyHash].join("\n"),
    "utf8",
  );

  let keys;
  try {
    keys = await loadPublicKeys(options.fetchImpl ?? fetch, Date.now());
  } catch (error) {
    // Failing closed is the only safe choice: we cannot tell a forged delivery
    // from a real one without the keys.
    return {
      ok: false,
      reason: error instanceof Error ? `jwks:${error.message}` : "jwks",
    };
  }

  for (const key of keys) {
    try {
      if (crypto.verify(null, message, key, signatureBytes))
        return { ok: true };
    } catch {
      // Try the next key.
    }
  }
  return { ok: false, reason: "signature_mismatch" };
}
