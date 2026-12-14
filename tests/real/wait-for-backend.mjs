const api = new URL(process.env.PROOF_API_URL || 'http://127.0.0.1:4000/api/v1');
const ready = new URL('/api/ready', api);
const deadline = Date.now() + 60_000;
let last = 'no response';

while (Date.now() < deadline) {
  try {
    const response = await fetch(ready, { signal: AbortSignal.timeout(3_000) });
    if (response.ok) {
      console.log('PROOF_BACKEND=ready');
      process.exit(0);
    }
    last = `HTTP ${response.status}`;
  } catch (error) {
    last = error instanceof Error ? error.message : String(error);
  }
  await new Promise((resolve) => setTimeout(resolve, 1_000));
}

console.error(`Backend did not become ready at ${ready.href}: ${last}`);
process.exit(1);
