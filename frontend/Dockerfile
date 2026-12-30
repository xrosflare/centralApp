# Frontend da Central App (React + Vite), servido pelo nginx.
# Build:  docker build -t central-app-frontend ./frontend
# O nginx serve os arquivos estáticos e encaminha /api para o serviço "backend".

# ---- 1. Build do Vite ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# URL da API embutida no build. Vazio = mesma origem (/api via nginx), o recomendado.
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ---- 2. nginx com os arquivos estáticos ----
FROM nginx:1.29-alpine AS runtime
# openssl: cria o certificado da rede local quando há LAN_HOST.
RUN apk add --no-cache openssl
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 lan-https.sh /docker-entrypoint.d/40-lan-https.sh
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80 443

HEALTHCHECK --interval=10s --timeout=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
