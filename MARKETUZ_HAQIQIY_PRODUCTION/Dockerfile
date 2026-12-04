# Build the Vite client with Bun.
FROM oven/bun:1.4-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

# Runtime: Bun API + static React client.
FROM oven/bun:1.4-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8788
RUN addgroup -S app && adduser -S app -G app \
  && mkdir -p /app/data/uploads \
  && chown -R app:app /app/data
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production \
  && rm -rf /root/.bun/install/cache
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
USER app
EXPOSE 8788
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8788/api/health || exit 1
CMD ["bun", "server/index.ts"]
