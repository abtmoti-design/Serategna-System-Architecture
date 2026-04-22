import { boolean, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userRoleEnum = pgEnum("user_role", ["worker", "employer", "agent"]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  phone: text("phone").notNull().unique(),
  role: userRoleEnum("role").notNull(),
  name: text("name").notNull().default(""),
  faydaId: text("fayda_id"),
  faydaVerified: boolean("fayda_verified").notNull().default(false),
  trustScore: integer("trust_score").notNull().default(400),
  walletBalance: integer("wallet_balance").notNull().default(0),
  ratingSum: integer("rating_sum").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  completedJobs: integer("completed_jobs").notNull().default(0),
  skills: jsonb("skills").$type<string[]>().default([]),
  location: jsonb("location").$type<{ lat: number; lng: number; address: string } | null>().default(null),
  commissionRate: integer("commission_rate").default(200),
  birthDate: text("birth_date"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
