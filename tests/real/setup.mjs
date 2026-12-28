import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const api = (process.env.PROOF_API_URL || 'http://127.0.0.1:4000/api/v1').replace(
  /\/$/,
  ''
);
const backendDir = process.env.BACKEND_DIR || path.resolve(process.cwd(), '..', 'backend');
const fixturesPath =
  process.env.REAL_BACKEND_FIXTURES || path.resolve('tests/real/.fixtures.json');
const proofId = (process.env.PROOF_ID || `local-${Date.now()}`)
  .replace(/[^a-zA-Z0-9-]/g, '-')
  .slice(0, 48);
const moderatorEmail = `proof-moderator-${proofId}@example.test`;
const memberEmail = `proof-member-${proofId}@example.test`;
const moderatorPassword = 'Proof-moderator-password-2026';
const memberPassword = 'Proof-member-password-2026';
const memberName = `Proof Member ${proofId}`;

const requireFromBackend = createRequire(path.join(backendDir, 'package.json'));
const tsxCli = requireFromBackend.resolve('tsx/cli');

function createModerator() {
  let output;
  try {
    output = execFileSync(process.execPath, [tsxCli, 'scripts/create-moderator.ts'], {
      cwd: backendDir,
      encoding: 'utf8',
      timeout: 60_000,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NODE_ENV: 'test',
        MODERATOR_EMAIL: moderatorEmail,
        MODERATOR_PASSWORD: moderatorPassword,
        MODERATOR_NAME: 'CI Proof Moderator',
        MODERATOR_ROTATE_MFA: '1',
      },
    });
  } catch (error) {
    const stderr = error && typeof error === 'object' && 'stderr' in error ? error.stderr : '';
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `moderator:create failed: ${message}${stderr ? ` ${String(stderr).trim()}` : ''}`
    );
  }

  const secret = output.match(/secret=([A-Z2-7]+)/)?.[1];
  if (!secret) {
    throw new Error('moderator:create did not print an authenticator secret');
  }
  return secret;
}

async function createMember() {
  const response = await fetch(`${api}/auth/register`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'tillsamanas-admin-real-proof',
    },
    body: JSON.stringify({
      email: memberEmail,
      password: memberPassword,
      name: memberName,
      age: 30,
      city: 'Stockholm',
      interests: ['Coffee / Fika'],
      acceptGuidelines: true,
      lang: 'en',
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `member registration failed: ${response.status} ${String(body.message || '')}`.trim()
    );
  }
  const id = body?.data?.user?.id;
  if (typeof id !== 'string' || !id) {
    throw new Error('member registration did not return a member id');
  }
  return id;
}

async function main() {
  const totpSecret = createModerator();
  const memberId = await createMember();

  mkdirSync(path.dirname(fixturesPath), { recursive: true });
  writeFileSync(
    fixturesPath,
    JSON.stringify({
      api,
      moderator: { email: moderatorEmail, password: moderatorPassword, totpSecret },
      member: { id: memberId, email: memberEmail, password: memberPassword, name: memberName },
    }),
    { mode: 0o600 }
  );

  console.log('PROOF_FIXTURES=ready');
  console.log(`PROOF_MODERATOR_EMAIL=${moderatorEmail}`);
  console.log(`PROOF_MEMBER_EMAIL=${memberEmail}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
