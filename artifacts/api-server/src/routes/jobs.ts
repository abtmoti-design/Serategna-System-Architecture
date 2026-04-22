import { Router } from "express";
import { db } from "@workspace/db";
import { jobs, users, ratings, chatRooms, chatMessages } from "@workspace/db";
import { eq, desc, or } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";

const router = Router();

const MIN_BUDGET = 150;

// List jobs (filtered by role)
router.get("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const { role, userId } = req.user;

    let rows;
    if (role === "employer") {
      rows = await db.select().from(jobs).where(eq(jobs.employerId, userId)).orderBy(desc(jobs.createdAt)).limit(50);
    } else if (role === "worker") {
      rows = await db.select().from(jobs).where(
        or(eq(jobs.workerId, userId), eq(jobs.status, "requested"))
      ).orderBy(desc(jobs.createdAt)).limit(50);
    } else {
      rows = await db.select().from(jobs).orderBy(desc(jobs.createdAt)).limit(50);
    }

    res.json({ jobs: await Promise.all(rows.map(enrichJob)) });
  } catch (err) { next(err); }
});

// Create job
router.post("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const data = z.object({
      title: z.string().min(3),
      description: z.string().min(10),
      category: z.enum(["plumbing", "electrical", "cleaning", "construction", "driving", "cooking", "gardening", "moving", "security", "other"]),
      price: z.number().int().min(MIN_BUDGET),
      location: z.object({ lat: z.number(), lng: z.number(), address: z.string() }),
      urgency: z.enum(["flexible", "normal", "urgent"]).default("normal"),
      workerCount: z.number().int().min(1).default(1),
      aiGenerated: z.number().int().default(0),
    }).parse(req.body);

    const workerAmount = Math.round(data.price * 0.87);
    const platformFee = Math.round(data.price * 0.08);
    const agentCommission = Math.round(data.price * 0.02);
    const tax = Math.round(data.price * 0.03);

    const [job] = await db.insert(jobs).values({
      ...data,
      employerId: req.user.userId,
      workerAmount,
      platformFee,
      agentCommission,
      tax,
    }).returning();

    res.status(201).json({ job: await enrichJob(job) });
  } catch (err) { next(err); }
});

// Get job by ID
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    res.json({ job: await enrichJob(job) });
  } catch (err) { next(err); }
});

// Accept job (worker)
router.post("/:id/accept", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (req.user.role !== "worker") { res.status(403).json({ error: "Only workers can accept jobs" }); return; }

    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.status !== "requested") { res.status(409).json({ error: "Job is no longer available" }); return; }

    const [updated] = await db.update(jobs)
      .set({ workerId: req.user.userId, status: "matched", updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id))
      .returning();

    // Create chat room
    const existing = await db.query.chatRooms.findFirst({ where: eq(chatRooms.jobId, req.params.id) });
    if (!existing) {
      await db.insert(chatRooms).values({
        jobId: req.params.id,
        participants: [job.employerId, req.user.userId],
      });
    }

    res.json({ job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// Fund escrow (employer)
router.post("/:id/fund-escrow", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (req.user.role !== "employer") { res.status(403).json({ error: "Only employers can fund escrow" }); return; }

    const { method } = z.object({ method: z.enum(["telebirr", "cbe"]) }).parse(req.body);

    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.employerId !== req.user.userId) { res.status(403).json({ error: "Forbidden" }); return; }
    if (job.status !== "matched") { res.status(409).json({ error: "Job must be matched before funding escrow" }); return; }

    // Deduct from employer wallet
    const employer = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    if (!employer || employer.walletBalance < job.price) {
      res.status(402).json({ error: "Insufficient wallet balance" });
      return;
    }

    await db.update(users).set({ walletBalance: employer.walletBalance - job.price, updatedAt: new Date() }).where(eq(users.id, req.user.userId));

    const [updated] = await db.update(jobs)
      .set({ status: "funded", escrowStatus: "locked", paymentMethod: method, updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id))
      .returning();

    // System message in chat
    const room = await db.query.chatRooms.findFirst({ where: eq(chatRooms.jobId, req.params.id) });
    if (room) {
      await db.insert(chatMessages).values({
        roomId: room.id,
        senderId: req.user.userId,
        content: `Payment of ${job.price.toLocaleString()} ETB secured in escrow via ${method === "telebirr" ? "Telebirr" : "CBE Birr"}.`,
        type: "system",
      });
    }

    res.json({ job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// Start job
router.post("/:id/start", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.workerId !== req.user.userId && job.employerId !== req.user.userId) {
      res.status(403).json({ error: "Forbidden" }); return;
    }
    if (job.status !== "funded") { res.status(409).json({ error: "Job must be funded before starting" }); return; }

    const [updated] = await db.update(jobs)
      .set({ status: "active", startedAt: new Date(), updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id))
      .returning();

    res.json({ job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// Complete job & release escrow
router.post("/:id/complete", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.employerId !== req.user.userId) { res.status(403).json({ error: "Only employer can complete job" }); return; }
    if (job.status !== "active") { res.status(409).json({ error: "Job must be active to complete" }); return; }

    // Release escrow to worker
    if (job.workerId) {
      const worker = await db.query.users.findFirst({ where: eq(users.id, job.workerId) });
      if (worker) {
        await db.update(users).set({
          walletBalance: worker.walletBalance + job.workerAmount,
          completedJobs: worker.completedJobs + 1,
          trustScore: Math.min(1000, worker.trustScore + 5),
          updatedAt: new Date(),
        }).where(eq(users.id, job.workerId));
      }
    }

    const [updated] = await db.update(jobs)
      .set({ status: "completed", completedAt: new Date(), escrowStatus: "released", updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id))
      .returning();

    res.json({ job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// Rate job
router.post("/:id/rate", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const { score, feedback } = z.object({
      score: z.number().int().min(1).max(5),
      feedback: z.string().optional(),
    }).parse(req.body);

    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.status !== "completed") { res.status(409).json({ error: "Job must be completed to rate" }); return; }

    const ratedId = req.user.role === "employer" ? job.workerId : job.employerId;
    if (!ratedId) { res.status(400).json({ error: "No counterparty to rate" }); return; }

    await db.insert(ratings).values({
      jobId: job.id,
      raterId: req.user.userId,
      ratedId,
      score,
      feedback,
    });

    // Update rated user's rating
    const ratedUser = await db.query.users.findFirst({ where: eq(users.id, ratedId) });
    if (ratedUser) {
      await db.update(users).set({
        ratingSum: ratedUser.ratingSum + score,
        ratingCount: ratedUser.ratingCount + 1,
        updatedAt: new Date(),
      }).where(eq(users.id, ratedId));
    }

    const [updated] = await db.update(jobs)
      .set({ status: "rated", updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id))
      .returning();

    res.json({ job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

async function enrichJob(job: typeof jobs.$inferSelect) {
  const employer = await db.query.users.findFirst({ where: eq(users.id, job.employerId) });
  const worker = job.workerId ? await db.query.users.findFirst({ where: eq(users.id, job.workerId) }) : null;
  return {
    id: job.id,
    employerId: job.employerId,
    employerName: employer?.name ?? "Unknown",
    workerId: job.workerId,
    workerName: worker?.name,
    title: job.title,
    description: job.description,
    category: job.category,
    status: job.status,
    price: job.price,
    workerAmount: job.workerAmount,
    platformFee: job.platformFee,
    agentCommission: job.agentCommission,
    tax: job.tax,
    location: job.location,
    urgency: job.urgency,
    workerCount: job.workerCount,
    escrowStatus: job.escrowStatus,
    paymentMethod: job.paymentMethod,
    aiGenerated: job.aiGenerated,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export default router;
