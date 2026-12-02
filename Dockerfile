# ----------------------------------------------------
# Prod Dependencies Stage: Install production node_modules
# ----------------------------------------------------
FROM node:20-alpine AS prod-deps

WORKDIR /app

# Copy lockfile and manifest to maximize Docker layer caching
COPY package.json package-lock.json ./

# Install exact production dependencies reproducibly
RUN npm ci --omit=dev --no-audit --no-fund

# ----------------------------------------------------
# Builder Stage: Install all dependencies & build SPA
# ----------------------------------------------------
FROM node:20-alpine AS builder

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
# Production Runner Stage: Minimal, lean runtime image
# ----------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

# Production environment variables
ENV NODE_ENV=production \
    PORT=5001

# Copy production node_modules from prod-deps stage
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules

# Copy built React client assets (includes /public images & fonts)
COPY --from=builder --chown=node:node /app/dist ./dist

# Copy package manifest and backend server source
COPY --chown=node:node package.json index.js ./
COPY --chown=node:node Shared ./Shared
COPY --chown=node:node auth.server ./auth.server
COPY --chown=node:node ecommerce.server ./ecommerce.server

# Run as non-root user for security
USER node

# Expose monolithic application port
EXPOSE 5001

# Container healthcheck against Express /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5001) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Start the server
CMD ["node", "index.js"]
