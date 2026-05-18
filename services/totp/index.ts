import type { TOTPAlgorithm, DecryptedTOTPCode } from '@/types';

/**
 * Base32 alphabet for TOTP secrets
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Decode a base32 string to Uint8Array
 */
export function base32Decode(input: string): Uint8Array {
  // Remove spaces and convert to uppercase
  const cleaned = input.replace(/\s/g, '').toUpperCase();

  // Remove padding
  const unpadded = cleaned.replace(/=+$/, '');

  const output: number[] = [];
  let bits = 0;
  let value = 0;

  for (const char of unpadded) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) {
      throw new Error(`Invalid base32 character: ${char}`);
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bits -= 8;
      output.push((value >> bits) & 0xff);
    }
  }

  return new Uint8Array(output);
}

/**
 * Encode bytes to base32 string
 */
export function base32Encode(input: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      bits -= 5;
      output += BASE32_ALPHABET[(value >> bits) & 0x1f];
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 0x1f];
  }

  // Add padding
  while (output.length % 8 !== 0) {
    output += '=';
  }

  return output;
}

/**
 * Pure JavaScript SHA-1 implementation for TOTP compatibility
 * Works with raw byte arrays without encoding issues
 */
function sha1(data: Uint8Array): Uint8Array {
  // SHA-1 constants
  const K = [0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xca62c1d6];

  // Initial hash values
  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  // Pre-processing: adding padding bits
  const msgLen = data.length;
  const bitLen = msgLen * 8;

  // Message + 1 byte (0x80) + padding + 8 bytes (length)
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[msgLen] = 0x80;

  // Append length in bits as 64-bit big-endian
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen, false);

  // Process each 64-byte chunk
  const w = new Uint32Array(80);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    // Break chunk into sixteen 32-bit big-endian words
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }

    // Extend the sixteen 32-bit words into eighty 32-bit words
    for (let i = 16; i < 80; i++) {
      const val = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (val << 1) | (val >>> 31);
    }

    // Initialize working variables
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    // Main loop
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;

      if (i < 20) {
        f = (b & c) | (~b & d);
        k = K[0];
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = K[1];
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = K[2];
      } else {
        f = b ^ c ^ d;
        k = K[3];
      }

      const temp = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = temp;
    }

    // Add this chunk's hash to result
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  // Produce the final hash value (big-endian)
  const result = new Uint8Array(20);
  const resultView = new DataView(result.buffer);
  resultView.setUint32(0, h0, false);
  resultView.setUint32(4, h1, false);
  resultView.setUint32(8, h2, false);
  resultView.setUint32(12, h3, false);
  resultView.setUint32(16, h4, false);

  return result;
}

/**
 * HMAC-SHA1 implementation for TOTP
 * HMAC(K, m) = H((K ⊕ opad) || H((K ⊕ ipad) || m))
 */
function hmacSha1(key: Uint8Array, message: Uint8Array): Uint8Array {
  const blockSize = 64;

  // If key is longer than block size, hash it first
  let keyBytes = key;
  if (keyBytes.length > blockSize) {
    keyBytes = sha1(keyBytes);
  }

  // Pad key to block size
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(keyBytes);

  // Create inner and outer padded keys
  const innerPad = new Uint8Array(blockSize);
  const outerPad = new Uint8Array(blockSize);

  for (let i = 0; i < blockSize; i++) {
    innerPad[i] = paddedKey[i] ^ 0x36;
    outerPad[i] = paddedKey[i] ^ 0x5c;
  }

  // Inner hash: H(innerPad || message)
  const innerData = new Uint8Array(blockSize + message.length);
  innerData.set(innerPad);
  innerData.set(message, blockSize);
  const innerHash = sha1(innerData);

  // Outer hash: H(outerPad || innerHash)
  const outerData = new Uint8Array(blockSize + innerHash.length);
  outerData.set(outerPad);
  outerData.set(innerHash, blockSize);

  return sha1(outerData);
}

/**
 * HMAC digest for TOTP - currently only SHA1 is implemented
 * (SHA1 is the default and most widely used for TOTP)
 */
async function hmacDigest(
  algorithm: TOTPAlgorithm,
  key: Uint8Array,
  message: Uint8Array
): Promise<Uint8Array> {
  // Most TOTP implementations use SHA1
  // SHA256 and SHA512 are rare and can be added if needed
  if (algorithm !== 'SHA1') {
    console.warn(`TOTP algorithm ${algorithm} not fully supported, using SHA1`);
  }

  return hmacSha1(key, message);
}

/**
 * Convert number to 8-byte big-endian buffer (counter for HOTP)
 */
function intToBytes(num: number): Uint8Array {
  const buffer = new Uint8Array(8);
  for (let i = 7; i >= 0; i--) {
    buffer[i] = num & 0xff;
    num = Math.floor(num / 256);
  }
  return buffer;
}

/**
 * Generate HOTP (HMAC-based OTP)
 */
async function generateHOTP(
  secret: Uint8Array,
  counter: number,
  digits: number,
  algorithm: TOTPAlgorithm
): Promise<string> {
  const counterBytes = intToBytes(counter);
  const hmac = await hmacDigest(algorithm, secret, counterBytes);

  // Dynamic truncation
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % Math.pow(10, digits);
  return otp.toString().padStart(digits, '0');
}

/**
 * Generate TOTP code for current time
 */
export async function generateTOTP(
  secret: string,
  options: {
    algorithm?: TOTPAlgorithm;
    digits?: number;
    period?: number;
    timestamp?: number;
  } = {}
): Promise<string> {
  const {
    algorithm = 'SHA1',
    digits = 6,
    period = 30,
    timestamp = Date.now(),
  } = options;

  const secretBytes = base32Decode(secret);
  const counter = Math.floor(timestamp / 1000 / period);

  return generateHOTP(secretBytes, counter, digits, algorithm);
}

/**
 * Generate TOTP with remaining time
 */
export async function generateTOTPWithTime(
  secret: string,
  options: {
    algorithm?: TOTPAlgorithm;
    digits?: number;
    period?: number;
  } = {}
): Promise<{ code: string; remainingSeconds: number; period: number }> {
  const period = options.period || 30;
  const now = Date.now();
  const code = await generateTOTP(secret, { ...options, timestamp: now });

  const elapsed = Math.floor(now / 1000) % period;
  const remainingSeconds = period - elapsed;

  return { code, remainingSeconds, period };
}

/**
 * Verify a TOTP code (allows for time drift)
 */
export async function verifyTOTP(
  secret: string,
  code: string,
  options: {
    algorithm?: TOTPAlgorithm;
    digits?: number;
    period?: number;
    window?: number; // Number of periods to check before/after current
  } = {}
): Promise<boolean> {
  const { window = 1, period = 30 } = options;
  const now = Date.now();

  for (let i = -window; i <= window; i++) {
    const timestamp = now + i * period * 1000;
    const expectedCode = await generateTOTP(secret, { ...options, timestamp });

    if (expectedCode === code) {
      return true;
    }
  }

  return false;
}

/**
 * Parse an otpauth:// URI
 */
export function parseOTPAuthURI(uri: string): {
  type: 'totp' | 'hotp';
  label: string;
  secret: string;
  issuer?: string;
  algorithm?: TOTPAlgorithm;
  digits?: number;
  period?: number;
  counter?: number;
} | null {
  try {
    const url = new URL(uri);

    if (url.protocol !== 'otpauth:') {
      return null;
    }

    const type = url.host as 'totp' | 'hotp';
    if (type !== 'totp' && type !== 'hotp') {
      return null;
    }

    const label = decodeURIComponent(url.pathname.slice(1));
    const params = url.searchParams;

    const secret = params.get('secret');
    if (!secret) {
      return null;
    }

    return {
      type,
      label,
      secret: secret.toUpperCase(),
      issuer: params.get('issuer') || undefined,
      algorithm: (params.get('algorithm')?.toUpperCase() as TOTPAlgorithm) || undefined,
      digits: params.get('digits') ? parseInt(params.get('digits')!, 10) : undefined,
      period: params.get('period') ? parseInt(params.get('period')!, 10) : undefined,
      counter: params.get('counter') ? parseInt(params.get('counter')!, 10) : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Generate an otpauth:// URI
 */
export function generateOTPAuthURI(
  accountName: string,
  secret: string,
  options: {
    issuer?: string;
    algorithm?: TOTPAlgorithm;
    digits?: number;
    period?: number;
  } = {}
): string {
  const { issuer, algorithm, digits, period } = options;

  const label = issuer
    ? `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`
    : encodeURIComponent(accountName);

  const params = new URLSearchParams();
  params.set('secret', secret.toUpperCase().replace(/\s/g, ''));

  if (issuer) {
    params.set('issuer', issuer);
  }
  if (algorithm && algorithm !== 'SHA1') {
    params.set('algorithm', algorithm);
  }
  if (digits && digits !== 6) {
    params.set('digits', digits.toString());
  }
  if (period && period !== 30) {
    params.set('period', period.toString());
  }

  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Generate a random TOTP secret
 */
export async function generateTOTPSecret(length: number = 20): Promise<string> {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

/**
 * Validate a base32 secret
 */
export function isValidBase32Secret(secret: string): boolean {
  try {
    const cleaned = secret.replace(/\s/g, '').toUpperCase().replace(/=+$/, '');
    // Must have at least some content
    if (cleaned.length < 8) {
      return false;
    }
    // All characters must be valid base32
    for (const char of cleaned) {
      if (!BASE32_ALPHABET.includes(char)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
