# Mini ERP + CRM Operations Portal

## Live Deployment

| Service | URL |
|---|---|
| Frontend (Live App) | https://frontend-six-beryl-16.vercel.app |
| Backend API | https://erp-crm-backend-v65n.onrender.com |
| API Health Check | https://erp-crm-backend-v65n.onrender.com/health |
| GitHub Repository | https://github.com/JakkulaPallavi/erp-crm-portal |
| Database | Neon PostgreSQL (project: erp-crm) |

### Demo Login Credentials

All accounts use password: `Password@123`

| Role | Email |
|---|---|
| Admin | admin@erpcrm.test |
| Sales | sales@erpcrm.test |
| Warehouse | warehouse@erpcrm.test |
| Accounts | accounts@erpcrm.test |


A full-stack ERP/CRM system for a wholesale/distribution company, built as a
Full Stack Developer case study. Covers customers, products/inventory, and
sales challans with role-based access for Admin, Sales, Warehouse, and
Accounts teams.

## Architecture

```
┌─────────────────┐        REST/JSON + JWT        ┌──────────────────────┐        ┌──────────────┐
│  React Frontend  │ ─────────────────────────────▶ │  Express API (TS)     │ ─────▶ │  PostgreSQL   │
│  (Vite, Tailwind) │ ◀───────────────────────────── │  Prisma ORM            │ ◀───── │               │
└─────────────────┘                                  └──────────────────────┘        └──────────────┘
```

- **Frontend**: React + TypeScript SPA (Vite), Tailwind for styling, React
  Router for navigation, Axios for API calls. Auth token stored in
  `localStorage`; role read from the JWT payload to conditionally show
  create/edit actions.
- **Backend**: Express + TypeScript, organized by feature module
  (`auth`, `customers`, `products`, `challans`). Each module has its own
  routes, controller, and Zod validators. A global error handler converts
  thrown `ApiError`s and Prisma errors into consistent JSON responses.
- **Database**: PostgreSQL via Prisma ORM. Schema in `backend/prisma/schema.prisma`.
  Key design choice: `ChallanItem` stores a **snapshot** of product
  name/SKU/price at the time of sale, so later catalog edits never rewrite
  historical challans.
- **Stock integrity**: all stock-changing operations (`stock-movements`,
  challan create/confirm/cancel) run inside a Prisma `$transaction`, validate
  availability before writing, and reject with `400` if a movement would take
  stock negative — no partial writes on failure.

## Repository Structure

```
/
├── backend/            Express + TypeScript API (see backend/README.md)
├── frontend/           React + TypeScript SPA (see frontend/README.md)
├── docker-compose.yml  Optional one-command local stack (Postgres + API + frontend)
├── postman_collection.json   Import into Postman to exercise every endpoint
└── README.md           This file
```

## Quick Start (local, no Docker)

1. **Database**: create a free Postgres instance (Neon, Supabase, or Render
   Postgres) or run Postgres locally.
2. **Backend**:
   ```bash
   cd backend
   cp .env.example .env   # fill in DATABASE_URL, JWT_SECRET
   npm install
   npx prisma migrate dev --name init
   npm run prisma:seed
   npm run dev             # http://localhost:4000
   ```
3. **Frontend** (new terminal):
   ```bash
   cd frontend
   cp .env.example .env    # VITE_API_BASE_URL=http://localhost:4000
   npm install
   npm run dev              # http://localhost:5173
   ```
4. Log in with any of the seeded demo accounts (password `Password@123`):
   `admin@erpcrm.test`, `sales@erpcrm.test`, `warehouse@erpcrm.test`,
   `accounts@erpcrm.test`.

## Quick Start (Docker, bonus)

```bash
docker compose up --build
```
Starts Postgres, runs migrations + seed, and serves the API on `:4000` and the
frontend on `:5173`.

## Roles & Permissions Summary

| Action                          | Admin | Sales | Warehouse | Accounts |
|----------------------------------|:-----:|:-----:|:---------:|:--------:|
| View customers/products/challans  |  ✅   |  ✅   |    ✅     |    ✅    |
| Create/edit customers, follow-ups |  ✅   |  ✅   |    ❌     |    ❌    |
| Create/edit products, stock moves |  ✅   |  ❌   |    ✅     |    ❌    |
| Create challans                   |  ✅   |  ✅   |    ❌     |    ❌    |
| Confirm/cancel challans            |  ✅   |  ✅   |    ✅*    |    ❌    |
| Create new users                   |  ✅   |  ❌   |    ❌     |    ❌    |

\* Warehouse can cancel challans (e.g. to correct a stock discrepancy) but not create them.

## API Documentation

Full endpoint reference with request/response shapes: `backend/README.md`.
A ready-to-import Postman collection is at `postman_collection.json` — it
auto-captures the JWT on login and chains IDs (`customerId`, `productId`,
`challanId`) between requests via test scripts.

## Known Limitations / Not Implemented

These were listed as optional/bonus in the case study and were deprioritized
to focus on the required core modules and business logic:
- PDF invoice export
- Product image upload to AWS S3
- GitHub Actions CI/CD pipeline
- AWS-specific deployment (Docker + docs are provided instead; AWS deploy
  steps are outlined in `backend/README.md` if needed)

See each module's README for that layer's specific assumptions.
