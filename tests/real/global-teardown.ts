import { spawnSync } from 'node:child_process';

/**
 * Run the residue check inside the Playwright process after the test, so a
 * leftover row fails the test run itself. run.sh keeps a second cleanup in its
 * trap as a safety net for failures before Playwright starts.
 */
export default function globalTeardown() {
  const result = spawnSync(process.execPath, ['tests/real/cleanup.mjs'], {
    stdio: 'inherit',
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error('real backend proof cleanup failed; proof rows remain');
  }
}
