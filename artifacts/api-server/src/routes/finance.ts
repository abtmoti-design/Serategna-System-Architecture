import { Router } from "express";
import { db } from "@workspace/db";
import { users } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";

const router = Router();

const PRODUCTS = [
  { id: "cbe1", bank: "Commercial Bank of Ethiopia", bankShort: "CBE", type: "bank", product: "Salary-Linked Micro Loan", maxAmount: 50000, ratePercent: 12.5, termMonths: 12, minScore: 700, color: "#1976D2", features: ["No collateral required", "Same-day approval", "Auto-repay from wallet"] },
  { id: "weg1", bank: "Wegagen Bank", bankShort: "WB", type: "bank", product: "Skill Worker Credit Line", maxAmount: 30000, ratePercent: 14, termMonths: 6, minScore: 650, color: "#E91E63", features: ["Revolving credit line", "Trust Score as guarantee", "Mobile repayment"] },
  { id: "das1", bank: "Dashen Bank", bankShort: "DB", type: "bank", product: "Trade Finance Advance", maxAmount: 100000, ratePercent: 13, termMonths: 24, minScore: 800, color: "#FF6F00", features: ["For certified tradespeople", "Fayda-verified only", "Grace period available"] },
  { id: "awash1", bank: "Awash Bank", bankShort: "AB", type: "bank", product: "Worker Savings Loan", maxAmount: 20000, ratePercent: 11, termMonths: 6, minScore: 600, color: "#2E7D32", features: ["Savings-backed", "Build credit history", "Lowest rate tier"] },
  { id: "abyssinia1", bank: "Abyssinia Bank", bankShort: "BofA", type: "bank", product: "Gig Worker Advance", maxAmount: 15000, ratePercent: 15, termMonths: 3, minScore: 600, color: "#6A1B9A", features: ["Instant approval", "Advance on confirmed jobs"] },
  { id: "acsi1", bank: "ACSI Micro Finance", bankShort: "ACSI", type: "mfi", product: "Productive Sector Loan", maxAmount: 10000, ratePercent: 18, termMonths: 12, minScore: 500, color: "#00796B", features: ["Rural & urban workers", "Group guarantee option"] },
  { id: "ocssco1", bank: "Oromia Credit & Savings", bankShort: "OCSSCO", type: "mfi", product: "Self-Employment Loan", maxAmount: 8000, ratePercent: 16, termMonths: 12, minScore: 500, color: "#F57C00", features: ["Cooperative model", "Flexible repayment"] },
  { id: "ins1", bank: "Nyala Insurance", bankShort: "NIC", type: "insurance", product: "Worker Accident Cover", maxAmount: 200000, ratePercent: 2.5, termMonths: 12, minScore: 600, color: "#D32F2F", features: ["On-the-job accident cover", "Medical expense cover", "Fayda-linked policy"] },
  { id: "sav1", bank: "Lion International Bank", bankShort: "LIB", type: "savings", product: "Goal-Based Savings Account", maxAmount: 0, ratePercent: 7, termMonths: 0, minScore: 550, color: "#1565C0", features: ["Auto-save from wages", "No minimum balance"] },
];

// List financial products for the current user
router.get("/products", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const products = PRODUCTS.map(p => ({
      ...p,
      eligible: user.trustScore >= p.minScore,
    }));

    res.json({
      trustScore: user.trustScore,
      products,
      eligibleCount: products.filter(p => p.eligible).length,
    });
  } catch (err) { next(err); }
});

// Submit a loan application
router.post("/apply", requireAuth, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) { res.status(401).json({ error: "Unauthorized" }); return; }

    const { productId, requestedAmount } = z.object({
      productId: z.string(),
      requestedAmount: z.number().int().min(1000),
    }).parse(req.body);

    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) { res.status(404).json({ error: "Product not found" }); return; }

    const user = await db.query.users.findFirst({ where: eq(users.id, req.user.userId) });
    if (!user || user.trustScore < product.minScore) {
      res.status(403).json({ error: `Trust Score ${product.minScore} required (yours: ${user?.trustScore ?? 0})` });
      return;
    }

    // In production: call bank API. For demo: return approval reference.
    const referenceId = `LOAN-${Date.now().toString().slice(-8)}`;
    res.json({
      success: true,
      referenceId,
      message: `Application submitted to ${product.bank}. Expect contact within 24 hours.`,
      product: product.product,
      requestedAmount,
    });
  } catch (err) { next(err); }
});

export default router;
