import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate, authorize } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import {
  createCustomerSchema,
  updateCustomerSchema,
  addFollowUpSchema,
} from "./customers.validators";
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  addFollowUp,
} from "./customers.controller";

const router = Router();

router.use(authenticate);

// All authenticated roles can view customers (Sales/Admin/Accounts/Warehouse read access)
router.get("/", listCustomers);
router.get("/:id", getCustomer);

// Only Sales and Admin can create/edit customers and follow-ups
router.post(
  "/",
  authorize(Role.SALES),
  validateBody(createCustomerSchema),
  createCustomer
);
router.put(
  "/:id",
  authorize(Role.SALES),
  validateBody(updateCustomerSchema),
  updateCustomer
);
router.post(
  "/:id/follow-ups",
  authorize(Role.SALES),
  validateBody(addFollowUpSchema),
  addFollowUp
);

export default router;
