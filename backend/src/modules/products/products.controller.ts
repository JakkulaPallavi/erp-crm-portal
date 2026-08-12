import { Request, Response } from "express";
import { Prisma, MovementType } from "@prisma/client";
import prisma from "../../config/prisma";
import { ApiError } from "../../utils/ApiError";
import { getPagination, paginatedResponse } from "../../utils/helpers";

// GET /products?search=&category=&lowStock=true&page=&limit=
export async function listProducts(req: Request, res: Response) {
  const { page, limit, skip } = getPagination(req);
  const { search, category, lowStock } = req.query;

  const where: Prisma.ProductWhereInput = { isActive: true };

  if (search) {
    const term = String(search);
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { sku: { contains: term, mode: "insensitive" } },
    ];
  }
  if (category) where.category = String(category);

  let data = await prisma.product.findMany({
    where,
    skip,
    take: limit,
    orderBy: { createdAt: "desc" },
  });
  const total = await prisma.product.count({ where });

  if (lowStock === "true") {
    data = data.filter((p) => p.currentStock <= p.minStockAlert);
  }

  res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
}

export async function getProduct(req: Request, res: Response) {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: {
      stockMovements: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!product) throw ApiError.notFound("Product not found");
  res.json({ success: true, data: product });
}

export async function createProduct(req: Request, res: Response) {
  const existingSku = await prisma.product.findUnique({
    where: { sku: req.body.sku },
  });
  if (existingSku) {
    throw ApiError.conflict(`SKU '${req.body.sku}' already exists`);
  }

  const product = await prisma.product.create({
    data: {
      ...req.body,
      currentStock: req.body.currentStock ?? 0,
      minStockAlert: req.body.minStockAlert ?? 0,
      createdById: req.user!.userId,
    },
  });

  // If created with initial stock, log it as an IN movement for traceability
  if (product.currentStock > 0) {
    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        quantity: product.currentStock,
        movementType: MovementType.IN,
        reason: "Initial stock on product creation",
        createdById: req.user!.userId,
      },
    });
  }

  res.status(201).json({ success: true, data: product });
}

export async function updateProduct(req: Request, res: Response) {
  const existing = await prisma.product.findUnique({
    where: { id: req.params.id },
  });
  if (!existing) throw ApiError.notFound("Product not found");

  // Stock is never edited directly through this endpoint - use /stock-movements
  const { currentStock, ...rest } = req.body;

  const product = await prisma.product.update({
    where: { id: req.params.id },
    data: rest,
  });
  res.json({ success: true, data: product });
}

// POST /products/:id/stock-movements
// Records an IN/OUT movement and atomically updates currentStock.
// Prevents stock from going negative.
export async function addStockMovement(req: Request, res: Response) {
  const { quantity, movementType, reason } = req.body;
  const productId = req.params.id;

  const result = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) throw ApiError.notFound("Product not found");

    let newStock = product.currentStock;
    if (movementType === MovementType.IN) {
      newStock += quantity;
    } else {
      newStock -= quantity;
      if (newStock < 0) {
        throw ApiError.badRequest(
          `Insufficient stock. Available: ${product.currentStock}, requested OUT: ${quantity}`
        );
      }
    }

    const updated = await tx.product.update({
      where: { id: productId },
      data: { currentStock: newStock },
    });

    const movement = await tx.stockMovement.create({
      data: {
        productId,
        quantity,
        movementType,
        reason,
        createdById: req.user!.userId,
      },
    });

    return { product: updated, movement };
  });

  res.status(201).json({ success: true, data: result });
}
