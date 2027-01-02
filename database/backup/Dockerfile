# Cópia diária do banco (backup.sh). É a imagem do PostgreSQL porque usa o pg_dump e
# confere cada cópia num banco descartável. A versão tem que ser a mesma do
# database/Dockerfile, ou mais nova: o pg_dump não lê um servidor mais novo que ele.
FROM postgres:17-alpine

COPY backup.sh /usr/local/bin/backup.sh
RUN chmod 755 /usr/local/bin/backup.sh

ENTRYPOINT ["backup.sh"]
CMD ["loop"]

# Com cópia de hoje ou de ontem está em dia. Sem ela, "docker ps" mostra (unhealthy).
HEALTHCHECK --interval=10s --timeout=5s --start-period=120s --retries=3 \
  CMD ["backup.sh", "check"]
