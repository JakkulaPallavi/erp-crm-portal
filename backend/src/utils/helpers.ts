import { Request } from "express";

// Parses page/limit query params with sane defaults and bounds.
export function getPagination(req: Request) {
  const page = Math.max(parseInt(String(req.query.page ?? "1"), 10) || 1, 1);
  const limitRaw = parseInt(String(req.query.limit ?? "20"), 10) || 20;
  const limit = Math.min(Math.max(limitRaw, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function paginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
) {
  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

// Generates a challan number like CH-2026-000123 using current year + sequence.
export function buildChallanNumber(sequence: number) {
  const year = new Date().getFullYear();
  const padded = String(sequence).padStart(6, "0");
  return `CH-${year}-${padded}`;
}
