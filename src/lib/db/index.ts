import { drizzle, PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import postgres from 'postgres';
import * as schema from './schema';

// Connection string from environment
const connectionString = process.env.DATABASE_URL!;

// Create a single postgres connection instance for use with Drizzle
const queryClient = postgres(connectionString);

// Create the Drizzle database instance with schema
const db = drizzle(queryClient, { schema });

// Export types
export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Get a database connection.
 * This returns the shared database instance.
 */
export const getDb = async (): Promise<Database> => {
  return db;
};

/**
 * Get a database connection with RLS session variables set.
 * This creates a new connection and sets the app.user_id and app.org_id
 * session variables for Row Level Security policies.
 *
 * Note: This function creates a new connection for each call to ensure
 * isolated session variables. The caller is responsible for cleanup.
 */
export const getDbWithRLS = async (
  userId: string,
  orgId: string | null
): Promise<Database> => {
  // Create a new connection for this RLS context
  const rlsClient = postgres(connectionString);
  const rlsDb = drizzle(rlsClient, { schema });

  // Set the session variables for RLS
  await rlsDb.execute(sql`SET LOCAL app.user_id = ${userId}`);
  if (orgId) {
    await rlsDb.execute(sql`SET LOCAL app.org_id = ${orgId}`);
  } else {
    await rlsDb.execute(sql`SET LOCAL app.org_id = ''`);
  }

  return rlsDb;
};

/**
 * Execute a callback within a transaction with RLS session variables set.
 * This ensures that all operations within the transaction respect RLS policies.
 *
 * @param userId - The user ID to set for RLS
 * @param orgId - The organization ID to set for RLS (can be null)
 * @param callback - The callback function to execute within the transaction
 * @returns The result of the callback
 */
export const withRLSTransaction = async <T>(
  userId: string,
  orgId: string | null,
  callback: (tx: Transaction) => Promise<T>
): Promise<T> => {
  return db.transaction(async (tx) => {
    // Set the session variables for RLS within this transaction
    await tx.execute(sql`SET LOCAL app.user_id = ${userId}`);
    if (orgId) {
      await tx.execute(sql`SET LOCAL app.org_id = ${orgId}`);
    } else {
      await tx.execute(sql`SET LOCAL app.org_id = ''`);
    }

    // Execute the callback within the transaction
    return callback(tx);
  });
};

// Export the base db instance for cases where RLS is not needed
export { db };
