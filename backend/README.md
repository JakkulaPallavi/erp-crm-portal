# ERP + CRM Backend API

Node.js + TypeScript + Express + PostgreSQL (via Prisma ORM) REST API for the Mini ERP + CRM Operations Portal.

## Tech Stack

- Node.js 20+, TypeScript
- Express.js
- PostgreSQL with Prisma ORM
- JWT authentication (jsonwebtoken + bcryptjs)
- Zod for request validation
- helmet, cors, morgan for security/logging

## Project Structure

```
backend/
  prisma/
    schema.prisma       # Database schema (models, enums)
    seed.ts              # Seeds demo users, products, customers
  src/
    config/prisma.ts     # Prisma client singleton
    middleware/          # auth, RBAC, validation, error handling
    modules/
      auth/               # login, register, me
      customers/          # Customer CRM module
      products/           # Product & inventory module
      challans/            # Sales challan module
    utils/                # ApiError, JWT/password helpers, pagination
    app.ts                # Express app (middleware + route wiring)
    server.ts             # Entry point
```

## 1. Local Setup

### Prerequisites
- Node.js 20+
- A PostgreSQL database (local install, Docker, or a free hosted instance such as Neon/Supabase/Render Postgres)

### Steps

```bash
cd backend
cp .env.example .env
# Edit .env and set DATABASE_URL, JWT_SECRET, CORS_ORIGIN

npm install
npx prisma migrate dev --name init   # creates tables
npm run prisma:seed                  # seeds demo users/products/customers
npm run dev                          # starts API on http://localhost:4000
```

> Note: `npx prisma generate` (run automatically by `migrate dev`) downloads a small
> query-engine binary from Prisma's CDN on first run. This requires normal internet
> access — it will work on your machine, most CI runners, and all suggested hosting
> platforms (Render, Railway, Fly.io) without extra configuration.

### Demo login credentials (after seeding)
All use password: `Password@123`

| Role      | Email                  |
|-----------|-------------------------|
| Admin     | admin@erpcrm.test       |
| Sales     | sales@erpcrm.test       |
| Warehouse | warehouse@erpcrm.test   |
| Accounts  | accounts@erpcrm.test    |

## 2. Environment Variables

See `.env.example`:

| Variable        | Description                                             |
|-----------------|-----------------------------------------------------------|
| `PORT`          | Port the API listens on (default 4000)                   |
| `NODE_ENV`      | `development` or `production`                             |
| `DATABASE_URL`  | PostgreSQL connection string                              |
| `JWT_SECRET`    | Secret used to sign JWTs — use a long random string        |
| `JWT_EXPIRES_IN`| Token lifetime, e.g. `8h`                                  |
| `CORS_ORIGIN`   | Comma-separated list of allowed frontend origins           |

Never commit `.env` — only `.env.example` is checked into git.

## 3. Database Schema (high level)

- **User** — auth + role (`ADMIN`, `SALES`, `WAREHOUSE`, `ACCOUNTS`)
- **Customer** — CRM record with type/status/follow-up date
- **FollowUp** — timestamped notes linked to a customer
- **Product** — catalog item with price, stock, min-alert threshold
- **StockMovement** — append-only ledger of IN/OUT stock changes
- **Challan** — sales challan header (number, customer, status, total qty)
- **ChallanItem** — line items with a **snapshot** of product name/SKU/price at
  the time of the challan (so later product edits don't rewrite history)

Run `npx prisma studio` for a visual data browser once the DB is connected.

## 4. Authentication & Roles

- `POST /auth/login` issues a JWT (role + userId embedded in the payload).
- All other routes require `Authorization: Bearer <token>`.
- Role permissions (Admin can do everything; others are restricted per module):
  - **Sales** — create/edit customers, add follow-ups, create/confirm/cancel challans
  - **Warehouse** — create/edit products, record stock movements, cancel challans
  - **Accounts** — read-only access across modules (for reporting/reconciliation)
  - **Admin** — full access, plus `POST /auth/register` to create new users

## 5. API Reference

Base URL: `http://localhost:4000`

### Auth
| Method | Route             | Access        | Description                  |
|--------|--------------------|----------------|-------------------------------|
| POST   | `/auth/login`      | Public         | Returns `{ token, user }`     |
| POST   | `/auth/register`   | Admin          | Create a new user for any role|
| GET    | `/auth/me`         | Authenticated  | Current user profile           |

### Customers
| Method | Route                          | Access             | Description                        |
|--------|----------------------------------|----------------------|--------------------------------------|
| GET    | `/customers`                     | Any role             | List + search/filter + paginate      |
| GET    | `/customers/:id`                  | Any role             | Detail incl. follow-ups & challans   |
| POST   | `/customers`                      | Sales, Admin          | Create customer                     |
| PUT    | `/customers/:id`                  | Sales, Admin          | Update customer                     |
| POST   | `/customers/:id/follow-ups`       | Sales, Admin          | Add a follow-up note                |

Query params on `GET /customers`: `search`, `status`, `customerType`, `page`, `limit`.

### Products & Inventory
| Method | Route                              | Access                | Description                          |
|--------|--------------------------------------|-------------------------|----------------------------------------|
| GET    | `/products`                          | Any role                | List + search/filter + paginate        |
| GET    | `/products/:id`                       | Any role                | Detail incl. stock movement history    |
| POST   | `/products`                           | Warehouse, Admin         | Create product                        |
| PUT    | `/products/:id`                       | Warehouse, Admin         | Update product (not stock directly)   |
| POST   | `/products/:id/stock-movements`       | Warehouse, Admin         | Record IN/OUT movement (atomic)       |

Query params on `GET /products`: `search`, `category`, `lowStock=true`, `page`, `limit`.
Stock can never go negative — an `OUT` movement exceeding current stock returns `400`.

### Sales Challans
| Method | Route                       | Access                        | Description                                  |
|--------|-------------------------------|----------------------------------|-------------------------------------------------|
| GET    | `/challans`                   | Any role                         | List + filter + paginate                        |
| GET    | `/challans/:id`                | Any role                         | Detail with line items & product snapshots       |
| POST   | `/challans`                    | Sales, Admin                      | Create as `DRAFT` or `CONFIRMED`                 |
| PATCH  | `/challans/:id/status`         | Sales, Warehouse, Admin            | Transition status (see rules below)              |

**Business rules enforced by the API:**
- Challan number is auto-generated (`CH-<year>-<sequence>`).
- Each line item stores a **snapshot** of product name/SKU/unit price at creation time.
- Creating or confirming a challan validates stock for every line **before** any
  writes happen; if any line is short, the whole request fails with `400` and no
  partial stock changes occur (wrapped in a Prisma transaction).
- `DRAFT → CONFIRMED` reduces stock and logs an `OUT` stock movement per line.
- `CONFIRMED → CANCELLED` restores stock and logs an `IN` movement per line.
- `DRAFT → CANCELLED` has no stock impact.
- Invalid transitions (e.g. `CANCELLED → CONFIRMED`) return `400`.

### Standard response shapes

Success:
```json
{ "success": true, "data": { ... } }
```
Paginated:
```json
{ "success": true, "data": [...], "pagination": { "total": 42, "page": 1, "limit": 20, "totalPages": 3 } }
```
Error:
```json
{ "success": false, "message": "Insufficient stock for 'Steel Pipe 1inch'...", "details": null }
```
Validation error:
```json
{ "success": false, "message": "Validation failed", "details": [{ "field": "mobile", "message": "..." }] }
```

## 6. Deployment (free hosting)

Recommended stack: **Render** (or Railway/Fly.io) for the API + **Neon/Supabase/Render Postgres** for the DB.

### Render (Web Service)
1. Push this repo to GitHub.
2. New → Web Service → connect the repo, root directory `backend`.
3. Build command: `npm install && npm run build`
4. Start command: `npm run prisma:deploy && npm start`
   (`prisma:deploy` applies migrations non-interactively; safe to run on every deploy.)
5. Add environment variables from `.env.example` (use your hosted Postgres URL).
6. Deploy — Render exposes a public HTTPS URL automatically.

### Neon / Supabase (Postgres)
1. Create a free project, copy the connection string into `DATABASE_URL`.
2. Ensure `?schema=public&sslmode=require` is appended if required by the provider.

## 7. Docker (bonus)

```bash
docker compose up --build
```
This starts Postgres, runs migrations + seed, and starts the API on port 4000
(see root `docker-compose.yml`, which also builds the frontend).

## 8. Known Limitations / Assumptions

- Invoice generation (PDF export) is not implemented in this submission — noted as a bonus item.
- Product image upload to S3 is not implemented — noted as a bonus item.
- GitHub Actions CI/CD is not included — noted as a bonus item.
- `Accounts` role currently has read-only access across all modules; no accounts-specific
  ledger/invoice features were in scope for the case study description.
- Rate limiting is not implemented (out of scope for this case study).
- Refresh tokens are not implemented — JWTs simply expire after `JWT_EXPIRES_IN` (8h default),
  which is sufficient for this assignment's stated scope ("simple JWT-based auth is acceptable").
