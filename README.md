# Sweety – Blood Glucose Tracker

A full-stack web application where diabetes patients can record up to 4 blood glucose readings per day and view daily, month-to-date, and monthly reports.

## Tech Stack

- **Frontend:** Next.js (React, JavaScript) + Tailwind CSS & shadcn/ui
- **Backend:** Node.js + Express (JavaScript)
- **Database:** PostgreSQL (`pg` driver + SQL schema)
- **Infrastructure:** Docker Compose (for local PostgreSQL)

## Project Structure

```text
.
├── client/              # Next.js (React) frontend
├── server/              # Node.js + Express API & SQL schema
├── docker-compose.yml   # Local PostgreSQL service
├── .env.example         # Environment variable template
└── README.md
```

## Getting Started

### 1. Start PostgreSQL with Docker

```bash
docker compose up -d
```

> PostgreSQL is mapped to host port `5433` (`5433:5432`) to avoid conflicts with any local PostgreSQL service on `5432`.

### 2. Configure Environment Variables

Copy values from `.env.example` into `server/.env` and `client/.env.local`.

### 3. Backend Setup

```bash
cd server
npm install
npm run db:init
npm run db:seed
npm run dev
```

Demo accounts created by `npm run db:seed` (all with password `password123`):
- **Assigned Patients (linked to `doctor@sweety.app`):** `demo@sweety.app` (`Demo Patient`), `maya@sweety.app` (`Maya Patel`), `liam@sweety.app` (`Liam Brooks`)
- **Unassigned Patient:** `jane@sweety.app` (`Jane Doe`)
- **Doctor:** `doctor@sweety.app` (`Dr. Sam Carter`)

### 4. Frontend Setup

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:3000`.

### 5. Running Tests

```bash
cd server
npm test
```

## Implemented Bonus Features

- **Pagination:** `GET /api/readings?page=1&limit=20` with pagination controls in the **All** readings view.
- **Monthly Trend Chart:** Interactive monthly blood glucose line chart with **This Month** / **Previous Month** toggle.
- **Docker:** `docker-compose.yml` running PostgreSQL 16 and initializing `server/src/db/schema.sql`.
- **Doctor Role:** Doctor account (`/doctor`) to view assigned patients' details and read-only reports.

## Notes

- **Frontend choice:** Used Next.js (a React framework) with shadcn/ui components for the React frontend, connecting to the standalone Node.js + Express API.
- **Doctor–patient assignment assumption:** Because patients sign up independently, the UI/workflow for assigning a doctor to a specific patient is intentionally left out. Doctor–patient assignments are managed/seeded directly in the `doctor_patients` table so that when a doctor logs in, they immediately see their assigned patients' details and reports (read-only).
- **Date handling:** Readings store pure calendar dates (`DATE` in PostgreSQL) and compare against the server/client local `YYYY-MM-DD` date to prevent timezone off-by-one shifts.
- **What I'd improve with more time:**
  - Add an admin/clinic workflow to assign or unassign patients to doctors from the UI.
  - Add React Testing Library component tests for the reading form and validation messages.
  - Add Redis caching for report queries (invalidated on reading create/update/delete) and CSV/PDF report export.
