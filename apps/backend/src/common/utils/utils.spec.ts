import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  encryptSecret,
  decryptSecret,
  generateResetToken,
  hashResetToken,
} from './crypto';
import { generateBase32Secret, generateTotpCode, verifyTotpCode } from './totp';
import { maskEmail, maskPhone, generateInviteCode, computeSafetyReadiness } from './helpers';

describe('HomePulse core utils', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('StrongPass!2026');
    assert.ok(hash.startsWith('scrypt$'));
    assert.equal(verifyPassword('StrongPass!2026', hash), true);
    assert.equal(verifyPassword('WrongPass', hash), false);
  });

  it('encrypts and decrypts secrets with AES-256-GCM', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const enc = encryptSecret(secret);
    assert.notEqual(enc, secret);
    assert.equal(decryptSecret(enc), secret);
  });

  it('generates and verifies RFC-6238 TOTP codes', () => {
    const secret = generateBase32Secret();
    const now = Date.now();
    const code = generateTotpCode(secret, now);
    assert.match(code, /^\d{6}$/);
    assert.equal(verifyTotpCode(secret, code, 1, now), true);
    assert.equal(verifyTotpCode(secret, '000000', 0, now), code === '000000');
  });

  it('masks PII safely and generates strong invite codes', () => {
    assert.equal(maskPhone('+919876543210'), '+919****10');
    assert.equal(maskEmail('rahul@gmail.com'), 'ra***@gmail.com');
    const invite = generateInviteCode(8);
    assert.match(invite, /^HMP-[A-HJ-NP-Z2-9]{8}$/);
  });

  it('computes Safety Readiness Score without GPS data', () => {
    const ready = computeSafetyReadiness({
      platform: 'android',
      locationPermStatus: 'always',
      pushPermStatus: 'granted',
      batteryOptExempt: true,
      exactAlarmPermStatus: 'granted',
      lastActiveAt: new Date().toISOString(),
    });
    assert.equal(ready.score, 5);
    assert.equal(ready.status, 'ready');

    const partial = computeSafetyReadiness({
      platform: 'android',
      locationPermStatus: 'when_in_use',
      pushPermStatus: 'granted',
      batteryOptExempt: false,
      exactAlarmPermStatus: 'denied',
      lastActiveAt: new Date().toISOString(),
    });
    assert.equal(partial.score, 2);
    assert.equal(partial.status, 'at_risk');
    assert.deepEqual(partial.missingItems, ['location_always', 'battery_optimization', 'exact_alarm']);
  });

  it('generates URL-safe reset tokens and deterministic SHA-256 digests', () => {
    const first = generateResetToken();
    const second = generateResetToken();
    assert.ok(first.rawToken.length >= 40);
    assert.notEqual(first.rawToken, second.rawToken);
    assert.equal(first.tokenHash, hashResetToken(first.rawToken));
    assert.notEqual(first.tokenHash, first.rawToken);
    assert.match(first.tokenHash, /^[a-f0-9]{64}$/);
  });
});
