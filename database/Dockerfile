# Banco de dados da Central App (PostgreSQL).
# As tabelas NÃO são criadas aqui: o backend aplica as migrations ao iniciar.
# Usuário, senha e nome do banco vêm das variáveis POSTGRES_* (docker-compose.yml).
FROM postgres:17-alpine

# Datas e horas sempre em UTC; a conversão para o fuso do usuário fica no frontend.
ENV TZ=UTC \
    PGTZ=UTC

# Scripts executados apenas na primeira inicialização (volume de dados vazio).
COPY init/ /docker-entrypoint-initdb.d/

HEALTHCHECK --interval=5s --timeout=5s --start-period=10s --retries=10 \
  CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" || exit 1
