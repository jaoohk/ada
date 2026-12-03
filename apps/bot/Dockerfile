FROM node:22-alpine

RUN apk add --no-cache git

WORKDIR /app

# instala dependências de todos os workspaces (bot + db compartilhado)
COPY package.json package-lock.json ./
COPY apps/bot/package.json apps/bot/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/db/package.json packages/db/package.json
RUN npm ci --no-audit --no-fund

COPY packages/db packages/db
COPY apps/bot apps/bot

ENV NODE_ENV=production
CMD ["npm", "run", "start", "-w", "bot"]
