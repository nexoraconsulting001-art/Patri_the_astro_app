# Patri calculation engine API (FastAPI). Built by docker-compose.yml as the
# "engine" service; reachable only inside the compose network, behind nginx at /api/.
FROM python:3.13-slim
WORKDIR /srv/engine
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY pyproject.toml README.md ./
COPY patri_engine ./patri_engine
RUN pip install --no-cache-dir ".[server]"
# NASA JPL DE440 (short), checked for size and date coverage by the script.
ENV PATRI_EPHEMERIS=/srv/engine/data/de440s.bsp
COPY scripts/fetch_ephemeris.sh ./scripts/
RUN ./scripts/fetch_ephemeris.sh
RUN useradd --system --no-create-home patri
USER patri
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8000/api/health || exit 1
CMD ["uvicorn", "patri_engine.api:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
