import { execSync } from 'node:child_process';

const MAX_ATTEMPTS = 4;
const WAIT_MS = 3000;

for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  try {
    execSync('npx prisma migrate deploy --schema=prisma/schema.prisma', {
      stdio: 'inherit',
    });
    process.exit(0);
  } catch (err) {
    if (attempt === MAX_ATTEMPTS) {
      console.error(`prisma migrate deploy failed after ${MAX_ATTEMPTS} attempts.`);
      process.exit(1);
    }
    console.warn(
      `prisma migrate deploy attempt ${attempt} failed (retrying in ${WAIT_MS / 1000}s)...`
    );
    await new Promise((r) => setTimeout(r, WAIT_MS));
  }
}
