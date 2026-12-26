# AeroDBMS — Drone Management System (Frontend + Supabase DBMS)

A modular, enterprise-grade Drone Management System built with **React, TypeScript, Vite, Tailwind CSS, GSAP (Cairn template), TanStack Query, React Hook Form, Zod**, and **Supabase PostgreSQL** — with zero custom backend servers.

## Project Layout

- `frontend/` — Complete React + TypeScript + Vite frontend application (Cairn Landing Page at `/` + 12-module Fleet Console at `/dashboard`).
- `supabase/schema_and_seed.sql` — Single complete, idempotent SQL file containing schema, constraints, indexes, RLS policies, and predefined demo seed data.

---

## 1. Dependency Installation

```bash
cd frontend
npm install
```

## 2. Environment Variable Configuration

```bash
cd frontend
cp .env.example .env
```

Add your Supabase project URL and anonymous public key:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

## 3. Manual SQL Execution (Single File)

1. Open the **SQL Editor** in your Supabase Dashboard.
2. Paste and execute **`supabase/schema_and_seed.sql`**.
3. This single idempotent script creates all 10 tables, adds `UNIQUE`/`CHECK` constraints and B-Tree indexes, enables Row Level Security (RLS), and inserts realistic demo records (`ON CONFLICT DO NOTHING`).

## 4. Run the Frontend

```bash
cd frontend
npm run dev
```

Production build:

```bash
cd frontend
npm run build
```
