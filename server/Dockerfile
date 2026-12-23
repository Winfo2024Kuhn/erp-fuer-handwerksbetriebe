# Website (Astro auf Node.js). Bauen über server/docker-compose.yml.
FROM node:24-bookworm-slim AS bau
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Öffentliche Adresse, steht in Canonical, Sitemap und in der Host-Prüfung.
ARG SITE_URL
ENV SITE_URL=$SITE_URL
# check bricht ab, wenn SITE_URL oder Pflichtangaben im Impressum/Datenschutz fehlen.
RUN npm run build && npm run check && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=bau /app/node_modules ./node_modules
COPY --from=bau /app/package.json ./
COPY --from=bau /app/dist ./dist
USER node
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=5s --retries=3 --start-period=15s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4321/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "./dist/server/entry.mjs"]
