import { z } from "zod";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.");

export const obligationInputSchema = z.object({
  name: z.string().trim().min(2).max(180),
  kind: z.enum(["statutory_deadline", "document_expiry", "tender_requirement", "internal_control"]),
  category: z.string().trim().min(2).max(80),
  issuingAuthority: z.string().trim().max(180).optional(),
  referenceNumber: z.string().trim().max(100).optional(),
  issueDate: dateOnly.optional(),
  dueDate: dateOnly.optional(),
  expiryDate: dateOnly.optional(),
  renewalWindowDays: z.number().int().min(0).max(365).default(30),
  sourceUrl: z.string().url().max(2048).optional(),
  sourcePublishedAt: dateOnly.optional(),
  sourceEffectiveAt: dateOnly.optional(),
  sourceVerifiedAt: dateOnly.optional(),
  notes: z.string().max(4000).optional(),
}).refine(
  (value) => value.kind === "internal_control" || Boolean(value.dueDate || value.expiryDate),
  { message: "A deadline or expiry date is required for this obligation.", path: ["dueDate"] },
);

export type ObligationInput = z.infer<typeof obligationInputSchema>;
