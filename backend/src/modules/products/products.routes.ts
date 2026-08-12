import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate, authorize } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import {
  createProductSchema,
  updateProductSchema,
  stockMovementSchema,
} from "./products.validators";
import {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  addStockMovement,
} from "./products.controller";

const router = Router();

router.use(authenticate);

// All roles can view products/stock
router.get("/", listProducts);
router.get("/:id", getProduct);

// Warehouse and Admin manage the product catalog and stock
router.post(
  "/",
  authorize(Role.WAREHOUSE),
  validateBody(createProductSchema),
  createProduct
);
router.put(
  "/:id",
  authorize(Role.WAREHOUSE),
  validateBody(updateProductSchema),
  updateProduct
);
router.post(
  "/:id/stock-movements",
  authorize(Role.WAREHOUSE),
  validateBody(stockMovementSchema),
  addStockMovement
);

export default router;
