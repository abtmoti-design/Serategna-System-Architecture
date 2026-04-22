import { Router } from "express";
import { db } from "@workspace/db";
import { users } from "@workspace/db";
import { eq, ilike, and } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";

const router = Router();

// Update current user profile
router.patch("/me", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const updates = z.object({
      name: z.string().min(2).optional(),
      skills: z.array(z.string()).optional(),
      location: z.object({ lat: z.number(), lng: z.number(), address: z.string() }).optional(),
      birthDate: z.string().optional(),
    }).parse(req.body);

    const [updated] = await db.update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, req.user.userId))
      .returning();

    res.json({ user: serializeUser(updated) });
  } catch (err) { next(err); }
});

// Get available workers (for employers to browse)
router.get("/workers", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const { category, q } = z.object({
      category: z.string().optional(),
      q: z.string().optional(),
    }).parse(req.query);

    let workers = await db.select().from(users)
      .where(and(
        eq(users.role, "worker"),
        eq(users.isActive, true),
        eq(users.faydaVerified, true),
        q ? ilike(users.name, `%${q}%`) : undefined,
      ))
      .limit(20);

    // Filter by skill/category if provided
    if (category) {
      workers = workers.filter(w =>
        (w.skills ?? []).some(s => s.toLowerCase().includes(category.toLowerCase()))
      );
    }

    res.json({
      workers: workers.map(w => ({
        id: w.id,
        name: w.name,
        trustScore: w.trustScore,
        rating: w.ratingCount > 0 ? w.ratingSum / w.ratingCount : 0,
        completedJobs: w.completedJobs,
        skills: w.skills ?? [],
        location: w.location,
        isAvailable: w.isActive,
        hourlyRate: Math.round(w.trustScore * 0.15),
      })),
    });
  } catch (err) { next(err); }
});

// Get a user by ID
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const user = await db.query.users.findFirst({ where: eq(users.id, req.params.id) });
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    res.json({ user: serializeUser(user) });
  } catch (err) { next(err); }
});

function serializeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    phone: u.phone,
    role: u.role,
    name: u.name,
    faydaId: u.faydaId,
    faydaVerified: u.faydaVerified,
    trustScore: u.trustScore,
    walletBalance: u.walletBalance,
    rating: u.ratingCount > 0 ? u.ratingSum / u.ratingCount : 0,
    completedJobs: u.completedJobs,
    skills: u.skills,
    location: u.location,
    commissionRate: u.commissionRate,
  };
}

export default router;
