import { Request, Response } from "express";
import { Prisma, ChallanStatus, MovementType } from "@prisma/client";
import prisma from "../../config/prisma";
import { ApiError } from "../../utils/ApiError";
import { getPagination, paginatedResponse, buildChallanNumber } from "../../utils/helpers";

// GET /challans?status=&customerId=&page=&limit=
export async function listChallans(req: Request, res: Response) {
  const { page, limit, skip } = getPagination(req);
  const { status, customerId } = req.query;

  const where: Prisma.ChallanWhereInput = {};
  if (status) where.status = status as any;
  if (customerId) where.customerId = String(customerId);

  const [data, total] = await Promise.all([
    prisma.challan.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true, businessName: true } },
        createdBy: { select: { id: true, name: true } },
        items: true,
      },
    }),
    prisma.challan.count({ where }),
  ]);

  res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
}

export async function getChallan(req: Request, res: Response) {
  const challan = await prisma.challan.findUnique({
    where: { id: req.params.id },
    include: {
      customer: true,
      createdBy: { select: { id: true, name: true } },
      items: { include: { product: { select: { id: true, sku: true, name: true } } } },
    },
  });
  if (!challan) throw ApiError.notFound("Challan not found");
  res.json({ success: true, data: challan });
}

// Creates a challan with product snapshots. If status=CONFIRMED, stock is
// reduced atomically and validated against availability; if any line has
// insufficient stock the whole transaction is rolled back with a clear error.
export async function createChallan(req: Request, res: Response) {
  const { customerId, items, status } = req.body as {
    customerId: string;
    items: { productId: string; quantity: number }[];
    status: ChallanStatus;
  };

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw ApiError.notFound("Customer not found");

  const result = await prisma.$transaction(async (tx) => {
    // Fetch all products referenced in the challan
    const productIds = items.map((i) => i.productId);
    const products = await tx.product.findMany({ where: { id: { in: productIds } } });

    const productMap = new Map(products.map((p) => [p.id, p]));
    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw ApiError.notFound(`Product not found: ${item.productId}`);
      }
    }

    // If confirming immediately, validate and reduce stock for every line first
    if (status === ChallanStatus.CONFIRMED) {
      for (const item of items) {
        const product = productMap.get(item.productId)!;
        if (product.currentStock < item.quantity) {
          throw ApiError.badRequest(
            `Insufficient stock for '${product.name}' (SKU: ${product.sku}). Available: ${product.currentStock}, requested: ${item.quantity}`
          );
        }
      }
    }

    // Generate sequential challan number
    const count = await tx.challan.count();
    const challanNumber = buildChallanNumber(count + 1);

    const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);

    const challan = await tx.challan.create({
      data: {
        challanNumber,
        customerId,
        status,
        totalQuantity,
        createdById: req.user!.userId,
        items: {
          create: items.map((item) => {
            const product = productMap.get(item.productId)!;
            const unitPrice = product.unitPrice;
            return {
              productId: item.productId,
              productNameSnap: product.name,
              productSkuSnap: product.sku,
              unitPriceSnap: unitPrice,
              quantity: item.quantity,
              lineTotal: new Prisma.Decimal(unitPrice).mul(item.quantity),
            };
          }),
        },
      },
      include: { items: true },
    });

    // Reduce stock + log movements if confirmed
    if (status === ChallanStatus.CONFIRMED) {
      for (const item of items) {
        const product = productMap.get(item.productId)!;
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: product.currentStock - item.quantity },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            quantity: item.quantity,
            movementType: MovementType.OUT,
            reason: `Sales challan ${challanNumber}`,
            createdById: req.user!.userId,
          },
        });
      }
    }

    return challan;
  });

  res.status(201).json({ success: true, data: result });
}

// PATCH /challans/:id/status
// Draft -> Confirmed: validates & reduces stock (same guarantees as create).
// Confirmed -> Cancelled: restores stock.
// Draft -> Cancelled: no stock impact.
export async function updateChallanStatus(req: Request, res: Response) {
  const { status: newStatus } = req.body as { status: ChallanStatus };
  const challanId = req.params.id;

  const result = await prisma.$transaction(async (tx) => {
    const challan = await tx.challan.findUnique({
      where: { id: challanId },
      include: { items: true },
    });
    if (!challan) throw ApiError.notFound("Challan not found");

    if (challan.status === newStatus) {
      return challan;
    }

    const validTransitions: Record<ChallanStatus, ChallanStatus[]> = {
      DRAFT: [ChallanStatus.CONFIRMED, ChallanStatus.CANCELLED],
      CONFIRMED: [ChallanStatus.CANCELLED],
      CANCELLED: [],
    };
    if (!validTransitions[challan.status].includes(newStatus)) {
      throw ApiError.badRequest(
        `Cannot change status from ${challan.status} to ${newStatus}`
      );
    }

    // DRAFT -> CONFIRMED: validate stock, then reduce
    if (challan.status === "DRAFT" && newStatus === "CONFIRMED") {
      for (const item of challan.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw ApiError.notFound(`Product not found: ${item.productId}`);
        if (product.currentStock < item.quantity) {
          throw ApiError.badRequest(
            `Insufficient stock for '${product.name}'. Available: ${product.currentStock}, requested: ${item.quantity}`
          );
        }
      }
      for (const item of challan.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: product!.currentStock - item.quantity },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            quantity: item.quantity,
            movementType: MovementType.OUT,
            reason: `Sales challan ${challan.challanNumber} confirmed`,
            createdById: req.user!.userId,
          },
        });
      }
    }

    // CONFIRMED -> CANCELLED: restore stock
    if (challan.status === "CONFIRMED" && newStatus === "CANCELLED") {
      for (const item of challan.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: product!.currentStock + item.quantity },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            quantity: item.quantity,
            movementType: MovementType.IN,
            reason: `Sales challan ${challan.challanNumber} cancelled - stock restored`,
            createdById: req.user!.userId,
          },
        });
      }
    }

    return tx.challan.update({
      where: { id: challanId },
      data: { status: newStatus },
      include: { items: true },
    });
  });

  res.json({ success: true, data: result });
}
