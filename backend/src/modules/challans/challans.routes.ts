import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate, authorize } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import {
  createChallanSchema,
  updateChallanStatusSchema,
} from "./challans.validators";
import {
  listChallans,
  getChallan,
  createChallan,
  updateChallanStatus,
} from "./challans.controller";

const router = Router();

router.use(authenticate);

// All roles can view challans (accounts/warehouse need visibility too)
router.get("/", listChallans);
router.get("/:id", getChallan);

// Sales creates challans
router.post(
  "/",
  authorize(Role.SALES),
  validateBody(createChallanSchema),
  createChallan
);

// Sales confirms/cancels; Warehouse can also cancel if needed for stock issues
router.patch(
  "/:id/status",
  authorize(Role.SALES, Role.WAREHOUSE),
  validateBody(updateChallanStatusSchema),
  updateChallanStatus
);

export default router;
