import { Router } from "express";
import { db } from "@workspace/db";
import { otpSessions, users } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import { z } from "zod";
import { signToken } from "../lib/jwt.js";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";

const router = Router();

// Send OTP (mock — always sends 123456 in demo)
router.post("/otp/send", async (req, res, next) => {
  try {
    const { phone } = z.object({ phone: z.string().min(10) }).parse(req.body);

    // Store OTP in DB (expires in 5 minutes)
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const code = process.env.NODE_ENV === "production" ? String(Math.floor(100000 + Math.random() * 900000)) : "123456";

    await db.insert(otpSessions).values({ phone, code, expiresAt });

    // In production send via Telebirr/SMS. For demo we return the code.
    res.json({ success: true, ...(process.env.NODE_ENV !== "production" ? { code } : {}) });
  } catch (err) { next(err); }
});

// Verify OTP & return JWT
router.post("/otp/verify", async (req, res, next) => {
  try {
    const { phone, code, role, name } = z.object({
      phone: z.string().min(10),
      code: z.string().length(6),
      role: z.enum(["worker", "employer", "agent"]),
      name: z.string().optional(),
    }).parse(req.body);

    // Validate OTP
    const session = await db.query.otpSessions.findFirst({
      where: and(
        eq(otpSessions.phone, phone),
        eq(otpSessions.code, code),
        eq(otpSessions.used, false),
        gt(otpSessions.expiresAt, new Date()),
      ),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });

    if (!session) {
      res.status(401).json({ error: "Invalid or expired OTP" });
      return;
    }

    // Mark OTP as used
    await db.update(otpSessions).set({ used: true }).where(eq(otpSessions.id, session.id));

    // Upsert user
    let user = await db.query.users.findFirst({ where: eq(users.phone, phone) });
    if (!user) {
      const [created] = await db.insert(users).values({
        phone,
        role,
        name: name ?? "",
        trustScore: 400,
        walletBalance: 0,
      }).returning();
      user = created;
    }

    const token = signToken({ userId: user.id, role: user.role });
    res.json({ token, user: serializeUser(user) });
  } catch (err) { next(err); }
});

// Verify Fayda ID (mock)
router.post("/fayda/verify", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const { faydaId } = z.object({ faydaId: z.string().min(6) }).parse(req.body);

    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const isValid = faydaId.length >= 6;
    if (!isValid) { res.status(400).json({ error: "Invalid Fayda ID" }); return; }

    // Check if first-time verification
    const existing = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    const scoreBoost = existing && !existing.faydaVerified ? 50 : 0;

    await db.update(users)
      .set({
        faydaId,
        faydaVerified: true,
        trustScore: Math.min(1000, (existing?.trustScore ?? 400) + scoreBoost),
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.user.userId));

    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    res.json({ success: true, user: serializeUser(user!) });
  } catch (err) { next(err); }
});

// Get current user
router.get("/me", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }
    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    res.json({ user: serializeUser(user) });
  } catch (err) { next(err); }
});

// Logout (client drops the token; server just ACKs)
router.post("/logout", (_req, res) => {
  res.json({ success: true });
});

function serializeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    phone: u.phone,
    role: u.role,
    name: u.name,
    faydaId: u.faydaId,
    faydaVerified: u.faydaVerified,
    birthDate: u.birthDate,
    trustScore: u.trustScore,
    walletBalance: u.walletBalance,
    rating: u.ratingCount > 0 ? Math.round((u.ratingSum / u.ratingCount) * 10) / 10 : 0,
    completedJobs: u.completedJobs,
    skills: u.skills ?? [],
    location: u.location,
    commissionRate: u.commissionRate,
    // Employer fields
    employerType: u.employerType,
    orgName: u.orgName,
    orgLicense: u.orgLicense,
    massHireQuota: u.massHireQuota,
    isVip: u.isVip,
    ministryCode: u.ministryCode,
    hasApiKey: !!u.apiKey,
  };
}

export default router;
