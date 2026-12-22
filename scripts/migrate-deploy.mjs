import { spawnSync } from 'node:child_process';

const MAX_ATTEMPTS = 4;
const WAIT_MS = 3000;

function withSingleConnection(url) {
  if (!url) return url;
  if (url.includes('connection_limit=')) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}connection_limit=1`;
}

const env = {
  ...process.env,
  ...(process.env.DATABASE_URL
    ? { DATABASE_URL: withSingleConnection(process.env.DATABASE_URL) }
    : {}),
};

for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  const res = spawnSync(
    'npx',
    ['prisma', 'migrate', 'deploy', '--schema=prisma/schema.prisma'],
    { env, encoding: 'utf8', shell: process.platform === 'win32' }
  );

  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);

  if (res.status === 0) {
    process.exit(0);
  }

  const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  const isPoolExhausted =
    combined.includes('EMAXCONNSESSION') ||
    combined.includes('max clients reached');

  if (attempt === MAX_ATTEMPTS) {
    if (isPoolExhausted) {
      console.warn(
        'Database pool is currently saturated (EMAXCONNSESSION) during rolling deploy; continuing startup so new container can replace old instance.'
      );
      process.exit(0);
    }
    console.error(`prisma migrate deploy failed after ${MAX_ATTEMPTS} attempts.`);
    process.exit(1);
  }

  console.warn(
    `prisma migrate deploy attempt ${attempt} failed (retrying in ${WAIT_MS / 1000}s)...`
  );
  await new Promise((r) => setTimeout(r, WAIT_MS));
}
