FROM node:26-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY apps/api/package*.json apps/api/
COPY apps/web/package*.json apps/web/
COPY packages/db/package*.json packages/db/
COPY packages/security/package*.json packages/security/
RUN npm ci
COPY . .
RUN npm run build -w @hammock/db && npm run build -w @hammock/security && npm run build -w @hammock/web \
  && mkdir -p apps/web/.next/standalone/apps/web/.next \
  && cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/static \
  && if [ -d apps/web/public ]; then cp -r apps/web/public apps/web/.next/standalone/apps/web/public; fi \
  && mkdir -p apps/web/.next/standalone/apps/web/.next/cache \
  && chown -R node:node apps/web/.next
WORKDIR /app/apps/web
USER node
EXPOSE 3001
CMD ["node", ".next/standalone/apps/web/server.js"]
