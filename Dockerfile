# App-Image für den lokalen Schnellstart (docker compose up, siehe docs/quickstart.md).
# Für Produktion gibt es scripts/prod/install-prod.sh (systemd + Docker-Stack).
FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false

WORKDIR /app

COPY package.json package-lock.json ./
# Dev-Abhängigkeiten werden gebraucht: tsx startet server.ts, next build läuft im Image.
RUN npm ci --no-audit

COPY . .
RUN NODE_OPTIONS=--max-old-space-size=6144 npm run build \
    && mkdir -p /app/data

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

EXPOSE 3000
CMD ["npm", "run", "start"]
