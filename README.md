# GoodVoog Control

Seller operations dashboard and Telegram companion. Stack: Python 3.12, FastAPI, aiogram 3, React, TypeScript, PostgreSQL and Redis.

## Current foundation

- Responsive dark dashboard with navigation, demo metrics and automation controls.
- FastAPI health, dashboard, automation and Telegram Mini App signature-verification endpoints.
- aiogram onboarding bot with an optional HTTPS Mini App button.
- Docker Compose for PostgreSQL, Redis, API, web and optional bot.

## Run locally

1. Copy .env.example to .env.
2. Set a long random SECRET_KEY. Add TELEGRAM_BOT_TOKEN only when you want to run the bot.
3. Run docker compose up --build.
4. Open http://localhost:5173 and API health at http://localhost:8000/health.

Start the bot with docker compose --profile bot up --build after configuring its token.

## Playerok integration

Playerok is deliberately not connected yet. Implement only an officially documented or explicitly authorized interface behind a dedicated adapter. Do not collect passwords or browser cookies and do not bypass platform protections. Real messaging, listing edits, repricing and account actions must have ownership checks, rate limits, audit logs and explicit confirmation where appropriate.

## Development status

This is an early development foundation, not a production-ready seller automation platform. The current automation switches are demo-only and are not persisted. Next milestones: database migrations, authenticated seller sessions, encrypted credential vault, persistent automation settings, tests, audit logs, payment adapters and deployment configuration.

Never commit secrets.
