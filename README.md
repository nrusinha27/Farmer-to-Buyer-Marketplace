# FarmDirect — Farmer-to-Buyer Marketplace

A college course project for **Agile Software Engineering** built with **React (Vite)**, **Node.js + Express**, and **MongoDB**.

- **Target market:** India (`₹` INR, 10-digit Indian mobile numbers starting with `6–9`, 6-digit PIN codes, dates `DD/MM/YYYY` in `Asia/Kolkata`, English only)
- **Payment:** Cash on Delivery (COD) only
- **Planning docs:** See the [`docs/`](docs/) folder for personas, backlog, sprint plan, database design, screens, and API design.

---

## Prerequisites

- **Node.js** (v20+ recommended; tested on v24)
- **npm**
- **MongoDB** running locally at `mongodb://127.0.0.1:27017` (tested on MongoDB v9.0.9)

---

## First-Time Setup

1. **Install backend dependencies and create `server/.env`:**
   ```bash
   cd server
   npm install
   cp .env.example .env
   ```
   *(On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.)*

   Open `server/.env` and replace `JWT_SECRET` with your own local random string.

2. **Install frontend dependencies and create `client/.env`:**
   ```bash
   cd ../client
   npm install
   cp .env.example .env
   ```

> **Note:** Never commit `.env` files. They are ignored by `.gitignore`.

---

## Databases

- **Development database:** `mongodb://127.0.0.1:27017/farmdirect` (`MONGO_URI`)
- **Automated test database (from EN-02 onwards):** `mongodb://127.0.0.1:27017/farmdirect_test` (`MONGO_URI_TEST`) — tests must never clear the development database.

---

## Running Locally

Open two terminals:

**Terminal 1 — Backend (`http://localhost:5000`):**
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
cd client
npm run dev
```

---

## Quick Verification (`EN-01`)

- Visit `http://localhost:5000/api/health` → expect `{"status":"ok","db":"connected"}`
- Visit `http://localhost:5173` → expect the starter page showing **Backend: ok** and **Database: connected**
