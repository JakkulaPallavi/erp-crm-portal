import { Router } from "express";
import { login, register, me } from "./auth.controller";
import { loginSchema, registerSchema } from "./auth.validators";
import { validateBody } from "../../middleware/validate";
import { authenticate, authorize } from "../../middleware/auth";
import { Role } from "@prisma/client";

const router = Router();

// POST /auth/login - public
router.post("/login", validateBody(loginSchema), login);

// POST /auth/register - Admin only, used to create Sales/Warehouse/Accounts/Admin users
router.post(
  "/register",
  authenticate,
  authorize(Role.ADMIN),
  validateBody(registerSchema),
  register
);

// GET /auth/me - current logged in user
router.get("/me", authenticate, me);

export default router;
