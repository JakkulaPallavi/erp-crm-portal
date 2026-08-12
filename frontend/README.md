# ERP + CRM Frontend

React + TypeScript + Vite admin portal for the Mini ERP + CRM Operations Portal.

## Tech Stack
- React 19 + TypeScript
- Vite
- React Router v7
- Tailwind CSS v4
- Axios

## Local Setup

```bash
cd frontend
cp .env.example .env
# Edit .env if your backend API is not on http://localhost:4000

npm install
npm run dev   # http://localhost:5173
```

Make sure the backend is running first (see `../backend/README.md`) and that
`CORS_ORIGIN` in the backend `.env` includes `http://localhost:5173`.

## Build for production

```bash
npm run build     # outputs to dist/
npm run preview   # preview the production build locally
```

## Pages

| Route              | Description                                          |
|---------------------|--------------------------------------------------------|
| `/login`            | Login form                                              |
| `/`                 | Dashboard with summary stats                             |
| `/customers`        | Customer list, search, filter, add/edit                  |
| `/customers/:id`    | Customer detail, follow-up notes, challan history          |
| `/products`         | Product list, search, low-stock filter, add/edit, stock movements |
| `/challans`         | Sales challan list, filter by status                       |
| `/challans/new`     | Create a challan (multi-product line items, draft or confirm) |
| `/challans/:id`     | Challan detail with confirm/cancel actions                  |

## Role-based UI

The UI reads the logged-in user's role from the JWT payload returned at login and
conditionally shows create/edit actions:
- **Sales**: manage customers & challans
- **Warehouse**: manage products & stock movements, can cancel challans
- **Accounts**: read-only across all modules
- **Admin**: everything

The backend re-validates every permission independently — the frontend hiding a
button is a UX convenience only, not the source of truth for access control.

## Deployment (free hosting)

### Vercel / Netlify
1. Push this repo to GitHub.
2. Import the project, set root directory to `frontend`.
3. Build command: `npm run build`, output directory: `dist`.
4. Add environment variable `VITE_API_BASE_URL` pointing to your deployed backend URL.
5. Deploy.

### Docker (bonus)
See root `docker-compose.yml` — builds an Nginx image serving the production build.
