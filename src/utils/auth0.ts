import jwt from "jsonwebtoken";
import type { AuthUser } from "../types/index.js";

interface KeyCache {
  keys: Record<string, string>;
  timestamp: number;
}

let keyCache: KeyCache | null = null;
const KEY_CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

async function fetchAuth0PublicKeys(
  auth0Domain: string
): Promise<Record<string, string>> {
  if (keyCache && Date.now() - keyCache.timestamp < KEY_CACHE_DURATION) {
    console.log("using cached Auth0 public keys");
    return keyCache.keys;
  }

  try {
    console.log("Fetching Auth0 public keys from JWKS endpoint");
    const response = await fetch(
      `https://${auth0Domain}/.well-known/jwks.json`
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch JWKS: ${response.statusText}`);
    }

    const jwks = (await response.json()) as {
      keys: Array<{ kid: string; x5c: string[] }>;
    };

    // Convert JWKS to PEM format
    const keys: Record<string, string> = {};
    for (const key of jwks.keys) {
      if (key.x5c && key.x5c[0]) {
        // Convert certificate to PEM format
        const cert = key.x5c[0];
        keys[
          key.kid
        ] = `-----BEGIN CERTIFICATE-----\n${cert}\n-----END CERTIFICATE-----`;
      }
    }

    // Cache the keys
    keyCache = {
      keys,
      timestamp: Date.now(),
    };

    console.log("Auth0 public keys cached successfully");
    return keys;
  } catch (error) {
    console.error("Error fetching Auth0 public keys:", error);
    throw error;
  }
}

/**
 * Verify Auth0 JWT token with proper signature verification
 */
export async function verifyAuth0Token(token: string): Promise<AuthUser> {
  const auth0Domain = process.env.AUTH0_DOMAIN;
  const auth0Audience = process.env.AUTH0_AUDIENCE;

  if (!auth0Domain || !auth0Audience) {
    throw new Error(
      "Auth0 configuration missing: AUTH0_DOMAIN or AUTH0_AUDIENCE"
    );
  }

  try {
    // Decode token header to get the key ID (kid)
    const decoded = jwt.decode(token, { complete: true });

    if (!decoded || !decoded.header || !decoded.payload) {
      throw new Error("Invalid token format");
    }

    const kid = decoded.header.kid;
    if (!kid) {
      throw new Error("Token missing key ID (kid)");
    }

    // Fetch Auth0 public keys
    const publicKeys = await fetchAuth0PublicKeys(auth0Domain);

    if (!publicKeys[kid]) {
      throw new Error(`Public key not found for kid: ${kid}`);
    }

    // Verify token signature and claims
    const verified = jwt.verify(token, publicKeys[kid], {
      algorithms: ["RS256"],
      audience: auth0Audience,
      issuer: `https://${auth0Domain}/`,
    }) as any;

    console.log("Token verified successfully for user:", verified.sub);

    // Extract user information
    const user: AuthUser = {
      sub: verified.sub,
      email: verified.email || "",
      email_verified: verified.email_verified || false,
    };

    return user;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error("Token has expired");
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error(`Token verification failed: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Verify token without signature (for development/testing only)
 * Use only when Auth0 is not properly configured
 */
export function verifyAuth0TokenBasic(token: string): AuthUser {
  try {
    const decoded = jwt.decode(token, { complete: true });

    if (!decoded || !decoded.payload) {
      throw new Error("Invalid token format");
    }

    const payload = decoded.payload as any;

    // Check token expiration
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      throw new Error("Token expired");
    }

    // Verify token has required Auth0 claims
    if (!payload.sub) {
      throw new Error("Token missing required claims (sub)");
    }

    console.log("Token verified (basic mode) for user:", payload.sub);

    return {
      sub: payload.sub,
      email: payload.email || "",
      email_verified: payload.email_verified || false,
    };
  } catch (error) {
    throw new Error(
      `Token verification failed: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}
