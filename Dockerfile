# Root-level Dockerfile for Render.
#
# Render resolves the Dockerfile Path from the repo root, while the build
# context is backend/ (see render.yaml / the Render dashboard settings).
# Every COPY path below is relative to that context.

# Backend API image.
FROM python:3.13-slim

WORKDIR /app

# Hashing (Argon2) and TLS certificates; boto cache not required. Slimmer: no dev deps.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"

# Uvicorn proxy-header rewriting is disabled: wildcard --forwarded-allow-ips
# trusts the attacker-controlled leftmost X-Forwarded-For. Client IP trust is
# resolved in app.core.rate_limit using TRUSTED_PROXY_IPS instead.
# Apply Alembic migrations before serving. `migrate.py` serialises concurrent
# instances with a Postgres advisory lock and is a no-op when head is current.
# Without this, new code starts against the old schema and affected endpoints 500.
CMD ["sh", "-c", "python migrate.py && exec python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-proxy-headers"]
