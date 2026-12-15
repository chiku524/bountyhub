# Self-hosted BountyHub API (Node + SQLite). Built by selfhost/docker-compose.yml
# with the repo root as the build context.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN node server/build.mjs

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/data \
    MIGRATIONS_DIR=/app/migrations \
    PORT=8787
# better-sqlite3 is a native module, so it is installed here (prebuilt binary)
# instead of bundled. Keep the version in step with package.json.
RUN npm install --no-save --no-audit --no-fund better-sqlite3@13.2.0 \
 && npm cache clean --force \
 && mkdir -p /data && chown node:node /data
COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/drizzle/migrations ./migrations
COPY selfhost/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:8787/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "--enable-source-maps", "dist-server/server.mjs"]
