FROM python:3.12-slim
WORKDIR /app
COPY pyproject.toml alembic.ini ./
COPY migrations ./migrations
RUN pip install --no-cache-dir .
COPY apps ./apps
ENV PYTHONPATH=/app
CMD ["sh", "-c", "alembic upgrade head && uvicorn apps.api.app.main:app --host 0.0.0.0 --port 8000"]
