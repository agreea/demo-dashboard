import { pgTable, serial, varchar, timestamp } from 'drizzle-orm/pg-core';

/**
 * Organizations table
 *
 * Stores organization data synchronized from Clerk.
 * The clerkOrganizationId is the primary identifier used for RLS policies.
 */
export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  clerkOrganizationId: varchar('clerk_organization_id', { length: 255 })
    .notNull()
    .unique(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// Export type for the organizations table
export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
