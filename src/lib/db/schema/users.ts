import { pgTable, serial, varchar, timestamp } from 'drizzle-orm/pg-core';

/**
 * Users table
 *
 * Stores user data synchronized from Clerk.
 * The clerkUserId is the primary identifier used for RLS policies.
 */
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  clerkUserId: varchar('clerk_user_id', { length: 255 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  firstName: varchar('first_name', { length: 255 }),
  lastName: varchar('last_name', { length: 255 }),
  imageUrl: varchar('image_url', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// Export type for the users table
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
