FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY apps/api/package*.json apps/api/
COPY apps/web/package*.json apps/web/
COPY packages/db/package*.json packages/db/
COPY packages/security/package*.json packages/security/
RUN npm ci
COPY . .
RUN npm run build -w @hammock/security && npm run build -w @hammock/db && npm run build -w @hammock/api \
  && mkdir -p /app/var/uploads && chown -R node:node /app/var
USER node
EXPOSE 4001
CMD ["node", "apps/api/dist/main.js"]
