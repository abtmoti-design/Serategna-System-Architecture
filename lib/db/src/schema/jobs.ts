import { integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const jobStatusEnum = pgEnum("job_status", ["requested", "matched", "funded", "active", "completed", "rated"]);
export const jobCategoryEnum = pgEnum("job_category", ["plumbing", "electrical", "cleaning", "construction", "driving", "cooking", "gardening", "moving", "security", "other"]);
export const urgencyEnum = pgEnum("urgency", ["flexible", "normal", "urgent"]);
export const escrowStatusEnum = pgEnum("escrow_status", ["pending", "locked", "released", "disputed"]);

export const jobs = pgTable("jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  employerId: uuid("employer_id").notNull(),
  workerId: uuid("worker_id"),
  agentId: uuid("agent_id"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: jobCategoryEnum("category").notNull(),
  status: jobStatusEnum("status").notNull().default("requested"),
  price: integer("price").notNull(),
  workerAmount: integer("worker_amount").notNull(),
  platformFee: integer("platform_fee").notNull(),
  agentCommission: integer("agent_commission").notNull(),
  tax: integer("tax").notNull(),
  location: jsonb("location").$type<{ lat: number; lng: number; address: string }>().notNull(),
  urgency: urgencyEnum("urgency").notNull().default("normal"),
  workerCount: integer("worker_count").notNull().default(1),
  escrowStatus: escrowStatusEnum("escrow_status").notNull().default("pending"),
  paymentMethod: text("payment_method"),
  aiGenerated: integer("ai_generated").notNull().default(0),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertJobSchema = createInsertSchema(jobs).omit({ id: true, createdAt: true, updatedAt: true });
export type Job = typeof jobs.$inferSelect;
export type InsertJob = z.infer<typeof insertJobSchema>;
