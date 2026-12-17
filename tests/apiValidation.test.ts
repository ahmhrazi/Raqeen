import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  hashPassword,
  signSessionToken,
  verifyFirebaseJwtWithCerts,
  verifyPassword,
  verifySessionToken,
} from '../server/auth.ts';
import { createCheckoutIntent, SUBSCRIPTION_PLANS } from '../server/billing.ts';
import {
  ActivityInputSchema,
  AiGenerateRequestSchema,
  RegisterSchema,
  SubmissionInputSchema,
} from '../shared/validation.ts';

describe('Auth Hashing & Session Tokens', () => {
  it('hashes passwords with scrypt and verifies timing-safely', () => {
    const hash = hashPassword('EducatorPass#2026');
    assert.ok(hash.startsWith('scrypt:'));
    assert.equal(verifyPassword('EducatorPass#2026', hash), true);
    assert.equal(verifyPassword('WrongPassword', hash), false);
  });

  it('signs and verifies HMAC session tokens and rejects tampered tokens', () => {
    const token = signSessionToken({
      userId: 'usr_123',
      email: 'teacher@qalamplay.app',
      displayName: 'Teacher One',
      role: 'teacher',
    });
    const decoded = verifySessionToken(token);
    assert.ok(decoded);
    assert.equal(decoded.userId, 'usr_123');
    assert.equal(decoded.role, 'teacher');

    const tampered = `${token.slice(0, -4)}xxxx`;
    assert.equal(verifySessionToken(tampered), null);
  });

  it('verifies Firebase RS256 ID tokens with public certs and rejects invalid claims or signatures', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const signJwt = (payload: Record<string, unknown>, kid = 'key-1') => {
      const h = Buffer.from(JSON.stringify({ alg: 'RS256', kid }), 'utf8').toString('base64url');
      const p = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
      const sig = crypto.sign('RSA-SHA256', Buffer.from(`${h}.${p}`, 'utf8'), privateKey).toString('base64url');
      return `${h}.${p}.${sig}`;
    };

    const projectId = 'demo-firebase-proj';
    const certs = { 'key-1': publicKey };
    const validJwt = signJwt({
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: 'uid_abc123',
      email: 'teacher@raqen.app',
      email_verified: true,
      name: 'Teacher',
      iat: nowSec - 10,
      auth_time: nowSec - 10,
      exp: nowSec + 3600,
    });

    const claims = verifyFirebaseJwtWithCerts(validJwt, certs, projectId, nowSec);
    assert.ok(claims);
    assert.equal(claims.uid, 'uid_abc123');
    assert.equal(claims.email, 'teacher@raqen.app');
    assert.equal(claims.email_verified, true);

    // Reject wrong audience, wrong issuer, expired, unknown kid, tampered signature
    assert.equal(verifyFirebaseJwtWithCerts(validJwt, certs, 'other-proj', nowSec), null);
    assert.equal(
      verifyFirebaseJwtWithCerts(
        signJwt({
          iss: 'https://securetoken.google.com/wrong',
          aud: projectId,
          sub: 'uid_abc123',
          iat: nowSec - 10,
          exp: nowSec + 3600,
        }),
        certs,
        projectId,
        nowSec,
      ),
      null,
    );
    assert.equal(
      verifyFirebaseJwtWithCerts(
        signJwt({
          iss: `https://securetoken.google.com/${projectId}`,
          aud: projectId,
          sub: 'uid_abc123',
          iat: nowSec - 4000,
          exp: nowSec - 100,
        }),
        certs,
        projectId,
        nowSec,
      ),
      null,
    );
    assert.equal(verifyFirebaseJwtWithCerts(`${validJwt.slice(0, -4)}AAAA`, certs, projectId, nowSec), null);
  });
});

describe('Zod Schema Validation', () => {
  it('validates registration, activity, AI, and submission payloads', () => {
    const regOk = RegisterSchema.safeParse({
      email: 'layla@school.edu',
      password: 'SecurePassword123',
      displayName: 'Dr. Layla',
      role: 'teacher',
      language: 'ar',
    });
    assert.equal(regOk.success, true);

    const regWeak = RegisterSchema.safeParse({
      email: 'not-an-email',
      password: 'short',
      displayName: 'A',
    });
    assert.equal(regWeak.success, false);

    const actBadId = ActivityInputSchema.safeParse({
      id: '../etc/passwd',
      title: 'Test',
      language: 'en',
      subject: 'Math',
      gradeLevel: 'Grade 6',
      templateId: 'quiz',
      content: {
        primaryFamily: 'mcq',
        questions: [],
        pairs: [],
        groups: [],
        sequence: [],
        clozeItems: [],
        wordItems: [],
        diagramPoints: [],
        equations: [],
        speakingPrompts: [],
      },
      settings: {
        timerMode: 'count_up',
        timeLimitSec: 60,
        shuffleItems: false,
        shuffleOptions: true,
        showExplanations: true,
        soundEnabled: true,
        livesCount: 3,
        allowRetry: true,
        pointsPerCorrect: 100,
      },
    });
    assert.equal(actBadId.success, false);

    const aiValid = AiGenerateRequestSchema.safeParse({
      topic: 'Solar System',
      language: 'en',
      contentFamily: 'mcq',
      itemCount: 5,
    });
    assert.equal(aiValid.success, true);

    const subValid = SubmissionInputSchema.safeParse({
      activityId: 'act_1',
      activityTitle: 'Quiz 1',
      templateId: 'quiz',
      studentName: 'Omar',
      score: 300,
      maxScore: 400,
      accuracy: 75,
      durationMs: 12000,
      attempts: [],
    });
    assert.equal(subValid.success, true);
  });
});

describe('Subscription & Billing Honesty', () => {
  it('exposes 3 plans and never fakes paid checkout without a configured provider', () => {
    assert.equal(SUBSCRIPTION_PLANS.length, 3);
    const freeRes = createCheckoutIntent('free');
    assert.equal(freeRes.status, 'checkout_created');

    if (!process.env.STRIPE_SECRET_KEY) {
      const paidRes = createCheckoutIntent('educator_pro');
      assert.equal(paidRes.configured, false);
      assert.equal(paidRes.status, 'requires_provider_config');
    }
  });
});
