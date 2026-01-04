import { drizzle, PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import postgres from 'postgres';

import * as organizations from './schema/organizations';
import * as users from './schema/users';

const schema = {
  ...organizations,
  ...users
};

type Schema = typeof schema;
type DrizzleDb = PostgresJsDatabase<Schema>;

export type Transaction = Parameters<
  Parameters<DrizzleDb['transaction']>[0]
>[0];

let connectionString = process.env.DATABASE_URL;

const createClient = () => {
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  return postgres(connectionString, { max: 10 });
};

let globalDb: DrizzleDb | undefined;

/**
 * Get a database connection without RLS session variables.
 * Use this for admin operations or when RLS is not required.
 */
export const getDb = async (): Promise<DrizzleDb> => {
  if (!globalDb) {
    const client = createClient();
    globalDb = drizzle(client, { schema });
  }
  return globalDb;
};

/**
 * Get a database connection with RLS session variables set.
 * This creates a new connection and sets the session variables for RLS policies.
 * Note: For RLS to work correctly, this should be used within a transaction.
 */
export const getDbWithRLS = async (
  userId: string,
  orgId: string | null
): Promise<DrizzleDb> => {
  const client = createClient();
  const db = drizzle(client, { schema });

  await db.execute(sql`SET LOCAL app.user_id = ${userId}`);
  if (orgId) {
    await db.execute(sql`SET LOCAL app.org_id = ${orgId}`);
  } else {
    await db.execute(sql`SET LOCAL app.org_id = ''`);
  }

  return db;
};

/**
 * Execute a callback within a transaction with RLS session variables set.
 * This is the recommended way to perform database operations with RLS.
 * The SET LOCAL statements are transaction-scoped and will be automatically
 * cleared when the transaction completes.
 */
export const withRLSTransaction = async <T>(
  userId: string,
  orgId: string | null,
  callback: (tx: Transaction) => Promise<T>
): Promise<T> => {
  const db = await getDb();

  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL app.user_id = ${userId}`);
    if (orgId) {
      await tx.execute(sql`SET LOCAL app.org_id = ${orgId}`);
    } else {
      await tx.execute(sql`SET LOCAL app.org_id = ''`);
    }

    return callback(tx);
  });
};

export { schema };
