# syntax=docker/dockerfile:1.7

###############################################################################
# Multi-stage Dockerfile for the NestJS backend
# (Multi-Tenant School Management System).
#
# Stage 1 (build): installs ALL deps and compiles TypeScript -> dist/.
# Stage 2 (runtime): slim image with production deps only, non-root user.
# Base image versions are pinned (digest-free but version+variant pinned) per
# the tech-stack containerization standard.
###############################################################################

# ---- Build stage ------------------------------------------------------------
FROM node:22.12.0-bookworm-slim AS build
WORKDIR /app

# Install dependencies against the lockfile for reproducible builds.
COPY package.json package-lock.json* ./
RUN npm ci

# Compile the application.
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Prune to production dependencies for the runtime stage.
RUN npm prune --omit=dev

# ---- Runtime stage ----------------------------------------------------------
FROM node:22.12.0-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Pinned base image already provides a non-root `node` user (uid 1000).
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package.json ./package.json

USER node
EXPOSE 3000

# Container-level liveness probe hitting the unauthenticated /health route.
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
