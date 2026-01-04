import { drizzle, PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import postgres from 'postgres';

import * as organizations from './schema/organizations';
import * as users from './schema/users';

const schema = {
  ...organizations,
  ...users
};

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

const getConnectionString = (): string => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  return connectionString;
};

let db: Database | null = null;
let queryClient: postgres.Sql | null = null;

export const getDb = async (): Promise<Database> => {
  if (!db) {
    const connectionString = getConnectionString();
    queryClient = postgres(connectionString);
    db = drizzle(queryClient, { schema });
  }
  return db;
};

export const getDbWithRLS = async (
  userId: string,
  orgId: string | null
): Promise<Database> => {
  const database = await getDb();

  await database.execute(sql`SET LOCAL app.user_id = ${userId}`);
  if (orgId) {
    await database.execute(sql`SET LOCAL app.org_id = ${orgId}`);
  } else {
    await database.execute(sql`SET LOCAL app.org_id = ''`);
  }

  return database;
};

export const withRLSTransaction = async <T>(
  userId: string,
  orgId: string | null,
  callback: (tx: Transaction) => Promise<T>
): Promise<T> => {
  const database = await getDb();

  return database.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL app.user_id = ${userId}`);
    if (orgId) {
      await tx.execute(sql`SET LOCAL app.org_id = ${orgId}`);
    } else {
      await tx.execute(sql`SET LOCAL app.org_id = ''`);
    }

    return callback(tx);
  });
};
