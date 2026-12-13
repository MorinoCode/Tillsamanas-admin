const raw = process.env.DATABASE_URL;

if (!raw) {
  throw new Error('DATABASE_URL is required for the real-backend proof');
}

let url;
try {
  url = new URL(raw);
} catch {
  throw new Error('DATABASE_URL is not a valid URL');
}

const localHost = ['127.0.0.1', 'localhost', '::1'].includes(url.hostname);
const database = url.pathname.replace(/^\//, '');
const disposableName = /(^|[-_])(proof|test)([-_]|$)/i.test(database);

if (!localHost || !disposableName) {
  throw new Error(
    `Refusing to run the real-backend proof against ${url.hostname}/${database}. ` +
      'Use a local database whose name contains "proof" or "test".'
  );
}

console.log(`PROOF_DB=disposable host=${url.hostname} database=${database}`);
