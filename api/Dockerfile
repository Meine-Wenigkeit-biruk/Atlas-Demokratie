FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv

COPY api/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY api/pyproject.toml ./
COPY api/app ./app
COPY api/migrations ./migrations
COPY api/tests ./tests
COPY db/seed ./seed

ENV SEED_DIR=/srv/seed \
    MIGRATIONS_DIR=/srv/migrations

EXPOSE 8000

# Migrationen + Seed laufen automatisch, dann startet die API.
CMD ["sh", "-c", "python -m app.migrate && python -m app.seed && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
