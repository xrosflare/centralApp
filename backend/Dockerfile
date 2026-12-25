# API da Central App (NestJS).
# Build:  docker build -t central-app-backend ./backend
# Rodar:  use o docker-compose.yml da raiz (ele passa as variáveis de ambiente).

# ---- 1. Dependências completas (inclui as de desenvolvimento, para compilar) ----
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- 2. Compilação TypeScript -> dist/ ----
FROM deps AS build
COPY . .
RUN npm run build

# ---- 3. Imagem final: só dependências de produção e o código compilado ----
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY --from=build /app/dist ./dist

# Não roda como root.
USER node

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health" || exit 1

# As migrations pendentes são aplicadas ao iniciar (migrationsRun no TypeORM).
CMD ["node", "dist/main.js"]
