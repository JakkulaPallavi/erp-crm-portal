import { z } from "zod";
import { MovementType } from "@prisma/client";

export const createProductSchema = z.object({
  name: z.string().min(2, "Product name is required"),
  sku: z.string().min(1, "SKU/code is required"),
  category: z.string().optional(),
  unitPrice: z.coerce.number().nonnegative("Unit price must be >= 0"),
  currentStock: z.coerce.number().int().nonnegative().optional(),
  minStockAlert: z.coerce.number().int().nonnegative().optional(),
  location: z.string().optional(),
});

export const updateProductSchema = createProductSchema.partial();

export const stockMovementSchema = z.object({
  quantity: z.coerce.number().int().positive("Quantity must be positive"),
  movementType: z.nativeEnum(MovementType),
  reason: z.string().optional(),
});
