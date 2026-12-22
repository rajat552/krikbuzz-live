import { PrismaClient } from '@prisma/client';

function buildRuntimeDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  let url = raw;
  // Supabase Session Pooler (:5432) has a strict 15-client limit;
  // use Transaction Pooler (:6543) with pgbouncer=true for runtime queries.
  if (url.includes('pooler.supabase.com:5432')) {
    url = url.replace('pooler.supabase.com:5432', 'pooler.supabase.com:6543');
    if (!url.includes('pgbouncer=true')) {
      const sep = url.includes('?') ? '&' : '?';
      url = `${url}${sep}pgbouncer=true`;
    }
  }

  if (!url.includes('connection_limit=')) {
    const sep = url.includes('?') ? '&' : '?';
    url = `${url}${sep}connection_limit=5`;
  }
  return url;
}

const datasourceUrl = buildRuntimeDatabaseUrl();

export const prisma = new PrismaClient(
  datasourceUrl
    ? {
        datasources: {
          db: { url: datasourceUrl },
        },
      }
    : undefined
);
