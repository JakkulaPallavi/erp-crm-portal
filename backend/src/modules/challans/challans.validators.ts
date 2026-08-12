import { z } from "zod";
import { ChallanStatus } from "@prisma/client";

export const createChallanSchema = z.object({
  customerId: z.string().uuid("Valid customerId is required"),
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Valid productId is required"),
        quantity: z.coerce.number().int().positive("Quantity must be > 0"),
      })
    )
    .min(1, "At least one product line is required"),
  status: z
    .enum([ChallanStatus.DRAFT, ChallanStatus.CONFIRMED])
    .optional()
    .default(ChallanStatus.DRAFT),
});

export const updateChallanStatusSchema = z.object({
  status: z.nativeEnum(ChallanStatus),
});
