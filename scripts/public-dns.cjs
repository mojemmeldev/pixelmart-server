/**
 * Opt-in, development-only DNS workaround for environments where Node's default
 * resolver points to a non-working local DNS endpoint (causing MongoDB SRV/TXT
 * lookup failures like ECONNREFUSED on 127.0.0.1:53).
 *
 * Usage (opt-in): node --require ./scripts/public-dns.cjs <your-command>
 * Or use npm scripts: npm run dev:dns / npm run init:data:dns
 *
 * Safety:
 * - Never enabled in production.
 * - Can be explicitly disabled with PIXELMART_PUBLIC_DNS=0.
 * - No credentials, no system DNS changes.
 */
const dns = require('node:dns');

const isProd = process.env.NODE_ENV === 'production';
const explicitlyDisabled = process.env.PIXELMART_PUBLIC_DNS === '0';
const explicitlyEnabled = process.env.PIXELMART_PUBLIC_DNS === '1';

if (isProd || explicitlyDisabled) {
  // No-op in production or when explicitly disabled.
} else {
  // Opt-in by requiring this file (dev:dns scripts). Public resolvers only.
  const raw = process.env.PIXELMART_DNS_SERVERS || '8.8.8.8,1.1.1.1';
  const servers = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (servers.length > 0) {
    try {
      dns.setServers(servers);
      if (explicitlyEnabled || process.env.PIXELMART_DNS_DEBUG === '1') {
        // Debug only when explicitly requested; avoid noisy output by default.
        console.log('[dns] Using public DNS servers for this Node process (development-only workaround).');
      }
    } catch (error) {
      console.warn('[dns] Failed to set public DNS servers:', error?.message || error);
    }
  }
}
