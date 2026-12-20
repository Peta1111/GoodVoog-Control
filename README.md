# GoodVoog Control

GoodVoog Control — dashboard foundation for seller workflows, with a Telegram Mini App authentication path.

## Implemented

- Responsive React + TypeScript dashboard.
- FastAPI backend with health/readiness endpoints.
- Telegram Mini App initData signature verification and seller session tokens.
- PostgreSQL persistence for seller profiles, automation settings, activity events and a local product catalog.
- Product create/update/delete, stock tracking and low-stock notification feed.
- Seller-scoped queries: product, activity and automation data are filtered by the authenticated seller.
- Explicit integration status endpoint. Playerok remains disconnected.
- Docker Compose, Alembic migrations and GitHub Actions checks.

## Not implemented yet

- Playerok synchronization or live marketplace metrics.
- Order import, listing publishing/editing, message sending or automatic repricing.
- Execution workers for automation settings. Saving a switch does not start background work.
- Telegram bot notifications and bot onboarding. These require the final bot token and deployment configuration.
- Payments, subscriptions, referrals, admin panel and multi-user staff roles.

The interface must not present placeholder numbers as real marketplace data. Unavailable Playerok metrics are returned as null and shown as unavailable.

## Local development

1. Copy .env.example to .env.
2. Set SECRET_KEY to a long random value (at least 32 characters).
3. Run docker compose up --build.
4. Open http://localhost:5173. API health: http://localhost:8000/health.

The API runs Alembic migrations on container startup. To run the bot later, set TELEGRAM_BOT_TOKEN and start the bot profile:

```bash
docker compose --profile bot up --build
```

## Telegram setup

The web app reads Telegram initData and sends it to the API for server-side HMAC verification. The API requires the bot token to verify Telegram signatures. Keep the token in Render environment variables or local .env; never commit it or paste it into source files.

## Playerok integration policy

Playerok is deliberately disconnected until an official documented or explicitly authorized interface is confirmed. Do not collect Playerok passwords, session cookies or bypass platform protections. Only implement operations that the platform permits.

## Deployment

The Render Blueprint currently provisions the API, static frontend and PostgreSQL database on free plans. Bot deployment is intentionally deferred until the owner adds the Telegram token. Check GitHub Actions and Render deploy status before treating a commit as live.

Never commit secrets.