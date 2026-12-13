# Kreisliga-Tippspiel für TSV Cloud: ein Node-Server liefert die PWA (site/) und die API (server/).
# Bauen immer für linux/amd64:  docker build --platform linux/amd64 -t registry.tsv.gigges.de/kreisliga-tippspiel/web:<tag> .
FROM node:22.24.0-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:22.24.0-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070
ENV NODE_ENV=production HOME=/tmp PORT=8080
WORKDIR /app
COPY --from=deps /app/server/node_modules server/node_modules/
COPY server/ server/
COPY site/ site/
USER 10001:10001
EXPOSE 8080
CMD ["node", "server/server.js"]
