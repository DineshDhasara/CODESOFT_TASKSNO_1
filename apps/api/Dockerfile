FROM node:22-alpine AS base
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN npm install --no-audit --no-fund --workspace=@dhasara/shared --workspace=@dhasara/api

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @dhasara/shared
RUN cd apps/api && npx prisma generate
RUN npm run build -w @dhasara/api

ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "-c", "cd apps/api && npx prisma migrate deploy && node dist/server.js"]

