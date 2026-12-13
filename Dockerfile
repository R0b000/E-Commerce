# ----------------------------------------------------
# Prod Dependencies Stage: Install production node_modules
# ----------------------------------------------------
FROM node:20-bookworm-slim AS prod-deps

WORKDIR /app

# Copy lockfile and manifest to maximize Docker layer caching
COPY package.json package-lock.json ./

# Install exact production dependencies reproducibly
RUN npm ci --omit=dev --no-audit --no-fund

# ----------------------------------------------------
# Builder Stage: Install all dependencies & build SPA
# ----------------------------------------------------
FROM node:20-bookworm-slim AS builder

WORKDIR /app

# Copy lockfile and manifest
COPY package.json package-lock.json ./

# Install all dependencies (including devDependencies for TypeScript & Vite build)
RUN npm ci --no-audit --no-fund

# Copy application source code
COPY . .

# Build the client SPA into /app/dist
RUN npm run build

# ----------------------------------------------------
# Production Runner Stage: Node + Python Piper TTS
# ----------------------------------------------------
FROM node:20-bookworm-slim AS runner

WORKDIR /app

# Install Python 3 + venv for Piper TTS (FastAPI / Uvicorn / onnxruntime)
RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 python3-venv python3-pip && \
    rm -rf /var/lib/apt/lists/*

# Production environment variables
ENV NODE_ENV=production \
    PORT=5001 \
    TTS_PORT=8091

# Copy production node_modules from prod-deps stage
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules

# Copy built React client assets (includes /public images & fonts)
COPY --from=builder --chown=node:node /app/dist ./dist

# Copy package manifest and backend server source
COPY --chown=node:node package.json index.js ./
COPY --chown=node:node Shared ./Shared
COPY --chown=node:node Auth.Server ./Auth.Server
COPY --chown=node:node ecommerce.server ./ecommerce.server

# Copy TTS server & voices and install Python dependencies into venv
COPY --chown=node:node tts ./tts
RUN python3 -m venv /app/tts/api/venv && \
    /app/tts/api/venv/bin/pip install --no-cache-dir -r /app/tts/api/requirements.txt && \
    chown -R node:node /app/tts

# Run as non-root user for security
USER node

# Expose monolithic application port (5001) and Piper TTS port (8091)
EXPOSE 5001 8091

# Container healthcheck against Express /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5001) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Start Piper TTS in background and Express server as primary process
CMD ["sh", "-c", "/app/tts/api/venv/bin/uvicorn main:app --app-dir /app/tts/api --host 0.0.0.0 --port ${TTS_PORT:-8091} & exec node index.js"]
