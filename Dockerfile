# syntax=docker/dockerfile:1
# Multi-stage reproducible build for Aprende Bases de Datos:
#   1. web-builder : Typecheck, unit tests, and Bun static bundle into dist/ (zero npm)
#   2. runtime     : Minimal nginx:1.27-alpine static server with strict security headers

FROM oven/bun:1-alpine AS web-builder

WORKDIR /app
COPY package.json bun.lock ./
COPY web/package.json ./web/
RUN bun install --frozen-lockfile

COPY LICENSE THIRD_PARTY_LICENSES.md Dockerfile docker-compose.yml ./
COPY scripts ./scripts
COPY shared ./shared
COPY docs ./docs
COPY web ./web
COPY tests ./tests

RUN bun run typecheck \
    && bun test \
    && bun run build:web

FROM nginx:1.27-alpine AS runtime

COPY docker/snippets/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-builder /app/dist/ /usr/share/nginx/html/

EXPOSE 80
