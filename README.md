# Sweety – Blood Glucose Tracker

A full-stack web application where diabetes patients can record up to 4 blood glucose readings per day and view daily, month-to-date, and monthly reports.

## Tech Stack

- **Frontend:** Next.js (React, JavaScript)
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

### 2. Configure Environment Variables

Copy values from `.env.example` into `server/.env` and `client/.env.local`.

### 3. Backend Setup

```bash
cd server
npm install
npm run db:init
npm run dev
```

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

## Notes

- **Frontend choice:** Used Next.js (a React framework) for the React frontend, connecting to the standalone Node.js + Express API.
- Additional assumptions and future improvements will be documented here as features are completed.
