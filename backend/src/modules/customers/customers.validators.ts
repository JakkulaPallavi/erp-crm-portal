import { z } from "zod";
import { CustomerType, CustomerStatus } from "@prisma/client";

export const createCustomerSchema = z.object({
  name: z.string().min(2, "Customer name is required"),
  mobile: z.string().min(7, "Valid mobile number is required"),
  email: z.string().email().optional().or(z.literal("")).optional(),
  businessName: z.string().optional(),
  gstNumber: z.string().optional(),
  customerType: z.nativeEnum(CustomerType),
  address: z.string().optional(),
  status: z.nativeEnum(CustomerStatus).optional(),
  followUpDate: z.coerce.date().optional(),
  notes: z.string().optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const addFollowUpSchema = z.object({
  note: z.string().min(1, "Note is required"),
  followUpDate: z.coerce.date().optional(),
});
