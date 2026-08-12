import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../../config/prisma";
import { ApiError } from "../../utils/ApiError";
import { getPagination, paginatedResponse } from "../../utils/helpers";

// GET /customers?search=&status=&type=&page=&limit=
export async function listCustomers(req: Request, res: Response) {
  const { page, limit, skip } = getPagination(req);
  const { search, status, customerType } = req.query;

  const where: Prisma.CustomerWhereInput = {};

  if (search) {
    const term = String(search);
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { mobile: { contains: term, mode: "insensitive" } },
      { businessName: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
    ];
  }
  if (status) where.status = status as any;
  if (customerType) where.customerType = customerType as any;

  const [data, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: { createdBy: { select: { id: true, name: true } } },
    }),
    prisma.customer.count({ where }),
  ]);

  res.json({ success: true, ...paginatedResponse(data, total, page, limit) });
}

export async function getCustomer(req: Request, res: Response) {
  const customer = await prisma.customer.findUnique({
    where: { id: req.params.id },
    include: {
      followUps: { orderBy: { createdAt: "desc" } },
      challans: { orderBy: { createdAt: "desc" }, take: 10 },
      createdBy: { select: { id: true, name: true } },
    },
  });
  if (!customer) throw ApiError.notFound("Customer not found");
  res.json({ success: true, data: customer });
}

export async function createCustomer(req: Request, res: Response) {
  const customer = await prisma.customer.create({
    data: {
      ...req.body,
      email: req.body.email || null,
      createdById: req.user!.userId,
    },
  });
  res.status(201).json({ success: true, data: customer });
}

export async function updateCustomer(req: Request, res: Response) {
  const existing = await prisma.customer.findUnique({
    where: { id: req.params.id },
  });
  if (!existing) throw ApiError.notFound("Customer not found");

  const customer = await prisma.customer.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json({ success: true, data: customer });
}

export async function addFollowUp(req: Request, res: Response) {
  const customer = await prisma.customer.findUnique({
    where: { id: req.params.id },
  });
  if (!customer) throw ApiError.notFound("Customer not found");

  const followUp = await prisma.followUp.create({
    data: {
      customerId: customer.id,
      note: req.body.note,
      followUpDate: req.body.followUpDate,
      createdById: req.user!.userId,
    },
  });

  // Keep the customer's headline follow-up date in sync if provided
  if (req.body.followUpDate) {
    await prisma.customer.update({
      where: { id: customer.id },
      data: { followUpDate: req.body.followUpDate },
    });
  }

  res.status(201).json({ success: true, data: followUp });
}
