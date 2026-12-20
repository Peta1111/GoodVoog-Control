# GoodVoog Control API

Python 3.12 + FastAPI service.

## Development status

This directory is the API application entry point for the GoodVoog Control monorepo. The API will provide authenticated seller workspaces, Telegram Mini App initData verification, automation settings, notifications, and integration boundaries.

## Planned foundation

- FastAPI application and health endpoint
- Pydantic settings loaded from environment variables
- SQLAlchemy 2 + Alembic for PostgreSQL
- Redis-backed rate limiting and background jobs
- Pytest coverage for authentication and core API behavior

## Playerok integration

Playerok connectivity must remain behind an isolated client interface. Until an authorized, documented integration is verified, use mock mode; do not assume private endpoints or bypass platform protections.

## Configuration

See the repository-level `.env.example` for environment variable names. Never commit credentials, session cookies, API tokens, or production secrets.
