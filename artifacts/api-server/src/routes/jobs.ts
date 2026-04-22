import { Router } from "express";
import { db } from "@workspace/db";
import { jobs, users, ratings, chatRooms, chatMessages } from "@workspace/db";
import { eq, desc, or, and, inArray } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";

const router = Router();

const MIN_BUDGET = 150;

const JOB_TYPES = ["informal","formal","gig","short_run","contract","seasonal","professional","emergency","remote","internship","mass_hire"] as const;
const JOB_CATEGORIES = ["plumbing","electrical","construction","carpentry","welding","painting","cleaning","cooking","gardening","moving","childcare","eldercare","driving","delivery","logistics","security","bodyguard","it_tech","finance_admin","legal","healthcare","education","engineering","agriculture","livestock","fishing","hospitality","retail","events","arts_media","tailoring","hairdressing","manufacturing","other"] as const;

// ─── List jobs ────────────────────────────────────────────────────────────────
router.get("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const { role, userId } = req.user;

    const query = z.object({
      jobType: z.string().optional(),
      category: z.string().optional(),
      status: z.string().optional(),
      urgency: z.string().optional(),
      isRemote: z.string().optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(20),
    }).parse(req.query);

    const offset = (query.page - 1) * query.limit;

    let baseQuery = db.select().from(jobs);

    // Role-based visibility
    const roleFilter =
      role === "employer" ? eq(jobs.employerId, userId) :
      role === "worker"   ? or(eq(jobs.workerId, userId), eq(jobs.status, "requested")) :
      undefined;

    const filters = [roleFilter].filter(Boolean) as Parameters<typeof and>[];

    // Optional filters
    if (query.jobType) filters.push(eq(jobs.jobType, query.jobType as typeof JOB_TYPES[number]));
    if (query.category) filters.push(eq(jobs.category, query.category as typeof JOB_CATEGORIES[number]));
    if (query.status) filters.push(eq(jobs.status, query.status as "requested" | "matched" | "funded" | "active" | "completed" | "rated" | "cancelled"));
    if (query.urgency) filters.push(eq(jobs.urgency, query.urgency as "flexible" | "normal" | "urgent"));
    if (query.isRemote !== undefined) filters.push(eq(jobs.isRemote, query.isRemote === "true"));

    const rows = await (filters.length > 0
      ? baseQuery.where(and(...filters as any)).orderBy(desc(jobs.createdAt)).limit(query.limit).offset(offset)
      : baseQuery.orderBy(desc(jobs.createdAt)).limit(query.limit).offset(offset)
    );

    const enriched = await Promise.all(rows.map(enrichJob));
    res.json({
      data: enriched,
      meta: { page: query.page, limit: query.limit, hasMore: rows.length === query.limit },
      // legacy key for backward compat
      jobs: enriched,
    });
  } catch (err) { next(err); }
});

// ─── Create job ───────────────────────────────────────────────────────────────
router.post("/", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const data = z.object({
      title: z.string().min(3),
      description: z.string().min(10),
      jobType: z.enum(JOB_TYPES).default("gig"),
      category: z.enum(JOB_CATEGORIES),
      tags: z.array(z.string()).optional(),
      requirements: z.array(z.string()).optional(),
      price: z.number().int().min(MIN_BUDGET),
      location: z.object({ lat: z.number(), lng: z.number(), address: z.string() }),
      isRemote: z.boolean().default(false),
      urgency: z.enum(["flexible", "normal", "urgent"]).default("normal"),
      scheduledAt: z.string().optional(),
      durationDays: z.number().int().optional(),
      workerCount: z.number().int().min(1).default(1),
      aiGenerated: z.number().int().default(0),
      isPublic: z.boolean().default(true),
      externalRef: z.string().optional(),
    }).parse(req.body);

    // Enforce mass_hire quota if employer type requires it
    const employer = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    if (data.workerCount > 1 && employer?.employerType !== "mass_hire" && data.jobType !== "mass_hire") {
      data.jobType = "mass_hire";
    }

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
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined,
    }).returning();

    res.status(201).json({ data: await enrichJob(job), job: await enrichJob(job) });
  } catch (err) { next(err); }
});

// ─── Bulk create (mass hire) ───────────────────────────────────────────────
router.post("/bulk", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (!["employer", "agent"].includes(req.user.role)) {
      res.status(403).json({ error: "Only employers and agents can post bulk jobs" }); return;
    }

    const { jobs: postings } = z.object({
      jobs: z.array(z.object({
        title: z.string().min(3),
        description: z.string().min(10),
        jobType: z.enum(JOB_TYPES).default("mass_hire"),
        category: z.enum(JOB_CATEGORIES),
        price: z.number().int().min(MIN_BUDGET),
        location: z.object({ lat: z.number(), lng: z.number(), address: z.string() }),
        workerCount: z.number().int().min(1).default(1),
        urgency: z.enum(["flexible", "normal", "urgent"]).default("normal"),
        isRemote: z.boolean().default(false),
        externalRef: z.string().optional(),
      })).min(1).max(50),
    }).parse(req.body);

    const created = await db.insert(jobs).values(
      postings.map(p => ({
        ...p,
        employerId: req.user!.userId,
        jobType: p.jobType as typeof JOB_TYPES[number],
        workerAmount: Math.round(p.price * 0.87),
        platformFee: Math.round(p.price * 0.08),
        agentCommission: Math.round(p.price * 0.02),
        tax: Math.round(p.price * 0.03),
      }))
    ).returning();

    res.status(201).json({
      data: await Promise.all(created.map(enrichJob)),
      meta: { created: created.length },
    });
  } catch (err) { next(err); }
});

// ─── Get job by ID ────────────────────────────────────────────────────────────
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    res.json({ data: await enrichJob(job), job: await enrichJob(job) });
  } catch (err) { next(err); }
});

// ─── Accept job (worker) ──────────────────────────────────────────────────────
router.post("/:id/accept", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (req.user.role !== "worker") { res.status(403).json({ error: "Only workers can accept jobs" }); return; }

    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.status !== "requested") { res.status(409).json({ error: "Job is no longer available" }); return; }

    const newFilled = job.workersFilled + 1;
    const newStatus = newFilled >= job.workerCount ? "matched" : "requested";

    const [updated] = await db.update(jobs)
      .set({
        workerId: job.workerCount === 1 ? req.user.userId : job.workerId,
        workersFilled: newFilled,
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, req.params.id))
      .returning();

    // Create chat room for single-worker jobs
    if (job.workerCount === 1) {
      const existing = await db.query.chatRooms.findFirst({ where: eq(chatRooms.jobId, req.params.id) });
      if (!existing) {
        await db.insert(chatRooms).values({
          jobId: req.params.id,
          participants: [job.employerId, req.user.userId],
        });
      }
    }

    res.json({ data: await enrichJob(updated), job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// ─── Fund escrow ──────────────────────────────────────────────────────────────
router.post("/:id/fund-escrow", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    if (req.user.role !== "employer") { res.status(403).json({ error: "Only employers can fund escrow" }); return; }

    const { method } = z.object({ method: z.enum(["telebirr", "cbe", "bank_transfer", "cash"]).default("telebirr") }).parse(req.body);

    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.employerId !== req.user.userId) { res.status(403).json({ error: "Forbidden" }); return; }
    if (job.status !== "matched") { res.status(409).json({ error: "Job must be matched before funding" }); return; }

    const employer = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    if (!employer || employer.walletBalance < job.price) {
      res.status(402).json({ error: "Insufficient wallet balance", required: job.price, available: employer?.walletBalance ?? 0 });
      return;
    }

    await db.update(users).set({ walletBalance: employer.walletBalance - job.price, updatedAt: new Date() }).where(eq(users.id, req.user.userId));
    const [updated] = await db.update(jobs)
      .set({ status: "funded", escrowStatus: "locked", paymentMethod: method, updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id))
      .returning();

    const room = await db.query.chatRooms.findFirst({ where: eq(chatRooms.jobId, req.params.id) });
    if (room) {
      await db.insert(chatMessages).values({
        roomId: room.id, senderId: req.user.userId, type: "system",
        content: `${job.price.toLocaleString()} ETB secured in escrow via ${method.replace("_", " ")}.`,
      });
    }

    res.json({ data: await enrichJob(updated), job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// ─── Start job ────────────────────────────────────────────────────────────────
router.post("/:id/start", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.workerId !== req.user.userId && job.employerId !== req.user.userId) { res.status(403).json({ error: "Forbidden" }); return; }
    if (job.status !== "funded") { res.status(409).json({ error: "Job must be funded before starting" }); return; }

    const [updated] = await db.update(jobs)
      .set({ status: "active", startedAt: new Date(), updatedAt: new Date() })
      .where(eq(jobs.id, req.params.id)).returning();

    res.json({ data: await enrichJob(updated), job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// ─── Complete job ─────────────────────────────────────────────────────────────
router.post("/:id/complete", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.employerId !== req.user.userId) { res.status(403).json({ error: "Only employer can mark complete" }); return; }
    if (job.status !== "active") { res.status(409).json({ error: "Job must be active to complete" }); return; }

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
      .where(eq(jobs.id, req.params.id)).returning();

    res.json({ data: await enrichJob(updated), job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// ─── Rate job ─────────────────────────────────────────────────────────────────
router.post("/:id/rate", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const { score, feedback } = z.object({ score: z.number().int().min(1).max(5), feedback: z.string().optional() }).parse(req.body);

    const job = await db.query.jobs.findFirst({ where: eq(jobs.id, req.params.id) });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    if (job.status !== "completed") { res.status(409).json({ error: "Job must be completed to rate" }); return; }

    const ratedId = req.user.role === "employer" ? job.workerId : job.employerId;
    if (!ratedId) { res.status(400).json({ error: "No counterparty to rate" }); return; }

    await db.insert(ratings).values({ jobId: job.id, raterId: req.user.userId, ratedId, score, feedback });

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
      .where(eq(jobs.id, req.params.id)).returning();

    res.json({ data: await enrichJob(updated), job: await enrichJob(updated) });
  } catch (err) { next(err); }
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function enrichJob(job: typeof jobs.$inferSelect) {
  const [employer, worker] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, job.employerId) }),
    job.workerId ? db.query.users.findFirst({ where: eq(users.id, job.workerId) }) : null,
  ]);

  return {
    id: job.id,
    employerId: job.employerId,
    employerName: employer?.name ?? "Unknown",
    employerType: employer?.employerType ?? null,
    orgName: employer?.orgName ?? null,
    workerId: job.workerId,
    workerName: worker?.name ?? null,
    title: job.title,
    description: job.description,
    jobType: job.jobType,
    category: job.category,
    tags: job.tags ?? [],
    requirements: job.requirements ?? [],
    status: job.status,
    price: job.price,
    workerAmount: job.workerAmount,
    platformFee: job.platformFee,
    agentCommission: job.agentCommission,
    tax: job.tax,
    split: { worker: "87%", platform: "8%", agent: "2%", tax: "3%" },
    location: job.location,
    isRemote: job.isRemote,
    urgency: job.urgency,
    scheduledAt: job.scheduledAt,
    durationDays: job.durationDays,
    workerCount: job.workerCount,
    workersFilled: job.workersFilled,
    escrowStatus: job.escrowStatus,
    paymentMethod: job.paymentMethod,
    aiGenerated: !!job.aiGenerated,
    isPublic: job.isPublic,
    externalRef: job.externalRef,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export default router;
