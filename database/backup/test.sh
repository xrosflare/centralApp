#!/usr/bin/env bash
# Testes da rotina de backup: bash database/backup/test.sh
# Não usam o banco, os containers nem as cópias do app. Precisam só do Docker. São três
# partes ao mesmo tempo, cada uma com um PostgreSQL só dela.
set -euo pipefail
# No Git Bash, os caminhos de dentro do container não viram caminhos do Windows.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"

image="backup-test-$$"
logs="$(mktemp -d)"
trap 'docker image rm "$image" > /dev/null 2>&1 || true; rm -rf "$logs"' EXIT

sql() { docker exec "$id-db" psql -XAtq -v ON_ERROR_STOP=1 -U app -d app -c "$1"; }
job() { docker exec "$id-job" "$@"; }
backup() { job backup.sh "$@" > /dev/null 2>&1; }
# O mesmo, num app que guarda arquivos fora do banco.
with_files() { docker exec --env 'BACKUP_FILES_SQL=SELECT id FROM recordings' "$id-job" backup.sh "$@" 2>&1; }
backup_files() { with_files "$@" > /dev/null; }
files() { job sh -c 'cd /backups && ls -A' | tr '\n' ' '; }
clean() { job sh -c 'rm -rf /backups/* /backups/.[!.]*'; }
check() {
  if [ "$2" = "$3" ]; then
    echo "ok     $1"
  else
    echo "FALHOU $1"
    echo "       esperava: $2"
    echo "       veio:     $3"
    failures=$((failures + 1))
  fi
}
result() { if "$@"; then echo passou; else echo recusou; fi; }

# Um banco e um container de cópias para cada parte. As cópias ficam dentro do container.
start() {
  id="$image-$1"
  failures=0
  trap stop EXIT
  docker network create "$id" > /dev/null
  docker run --detach --name "$id-db" --network "$id" --network-alias db --tmpfs /var/lib/postgresql/data \
    --env POSTGRES_USER=app --env POSTGRES_PASSWORD=app --env POSTGRES_DB=app postgres:17-alpine > /dev/null
  # O mesmo ambiente do Compose.
  settings=(--network "$id" --tmpfs /var/lib/postgresql/data --env PGHOST=db --env PGUSER=app
    --env PGPASSWORD=app --env PGDATABASE=app --env BACKUP_NAME=app --env BACKUP_KEEP=3
    --env "BACKUP_SKIP_DATA=sessions tokens" --env TZ=America/Sao_Paulo)
  docker run --detach --name "$id-job" "${settings[@]}" --entrypoint sh "$image" \
    -c 'mkdir -p /backups; trap "exit 0" TERM; sleep 3600 & wait' > /dev/null
  today="$(job date +%F)"
  for _ in $(seq 60); do
    # Pela rede: durante a criação, o servidor provisório só atende por dentro.
    docker exec "$id-db" pg_isready -q -h 127.0.0.1 -U app -d app && break
    sleep 0.5
  done
}

stop() {
  docker rm --force --volumes "$id-db" "$id-job" "$id-loop" > /dev/null 2>&1 || true
  docker network rm "$id" > /dev/null 2>&1 || true
}

create_tables() {
  sql "CREATE TABLE habits (id int PRIMARY KEY, name text NOT NULL);
       INSERT INTO habits VALUES (1, 'Leitura'), (2, 'Muay thai');
       CREATE TABLE sessions (id text); INSERT INTO sessions VALUES ('segredo-da-sessao');
       CREATE TABLE tokens (id text); INSERT INTO tokens VALUES ('segredo-do-token')"
}

test_copies() {
  start copies
  check 'banco ainda sem tabelas não vira cópia' recusou "$(result backup daily)"
  check 'uma cópia recusada não deixa nada para trás' '' "$(files)"

  create_tables
  check 'faz a cópia de hoje' passou "$(result backup daily)"
  check 'o nome traz o dia' "app-$today.dump " "$(files)"
  check 'só o dono lê o arquivo' 600 "$(job stat -c %a "/backups/app-$today.dump")"
  content="$(job pg_restore -f - "/backups/app-$today.dump")"
  check 'leva os dados do app' 2 "$(grep -c 'Leitura\|Muay thai' <<< "$content")"
  check 'não leva sessões nem tokens, só as tabelas vazias' '0 2' \
    "$(grep -c 'segredo' <<< "$content" || true) $(grep -c 'CREATE TABLE public.\(sessions\|tokens\)' <<< "$content")"

  before="$(job stat -c '%i %Y' "/backups/app-$today.dump")"
  backup daily
  check 'no mesmo dia, não faz outra' "$before" "$(job stat -c '%i %Y' "/backups/app-$today.dump")"

  backup now
  check 'a cópia pedida na hora fica ao lado da diária' 1 "$(files | grep -c "app-$today-[0-9]\{6\}-manual.dump app-$today.dump")"
  check 'a lista mostra as duas' 2 "$(job backup.sh list | grep -c bytes)"

  # Ficam as 3 últimas e a primeira de cada mês; o que não é cópia diária não se toca.
  clean
  job sh -c 'cd /backups && touch app-2025-11-20.dump app-2025-11-21.dump app-2025-12-01.dump app-2025-12-02.dump \
    app-2025-12-30.dump app-2025-12-31.dump app-2025-12-02-101010-manual.dump outro-2025-12-02.dump foto.jpg'
  backup daily
  check 'apaga só as diárias antigas, e guarda a primeira de cada mês' \
    "app-2025-11-20.dump app-2025-12-01.dump app-2025-12-02-101010-manual.dump app-2025-12-30.dump app-2025-12-31.dump app-$today.dump foto.jpg outro-2025-12-02.dump " "$(files)"

  clean
  job touch /backups/app-2025-12-31.dump
  check 'cópia velha: fora do dia' recusou "$(result backup check)"
  job sh -c 'touch "/backups/app-$(date -d "@$(($(date +%s) - 86400))" +%F).dump"'
  check 'cópia de ontem: em dia' passou "$(result backup check)"

  clean
  check 'BACKUP_KEEP inválido é recusado, e nada é feito' 'recusou ' "$(result job env BACKUP_KEEP=0 backup.sh daily 2> /dev/null) $(files)"

  # Como no Compose: sozinho, faz a cópia, fica saudável e para logo.
  docker run --detach --name "$id-loop" "${settings[@]}" --volume /backups "$image" > /dev/null
  for _ in $(seq 60); do
    state="$(docker inspect --format '{{.State.Health.Status}}' "$id-loop")"
    [ "$state" != healthy ] || break
    sleep 0.5
  done
  check 'sozinho, faz a cópia do dia e fica saudável' "healthy app-$today.dump" "$state $(docker exec "$id-loop" ls /backups)"
  start="$(date +%s)"
  docker stop "$id-loop" > /dev/null
  check 'para sem esperar o intervalo' sim "$([ $(($(date +%s) - start)) -lt 6 ] && echo sim || echo não)"

  # Banco fora do ar: falha, sem apagar nem sujar o que já havia.
  clean
  job touch /backups/app-2025-12-31.dump
  docker stop "$id-db" > /dev/null
  check 'com o banco fora do ar, avisa que falhou' recusou "$(result backup daily)"
  check 'e as cópias de antes ficam' 'app-2025-12-31.dump ' "$(files)"
  return "$failures"
}

test_restore() {
  start restore
  create_tables

  # Restaurar: o banco volta ao da cópia, e o de antes também fica guardado.
  clean
  backup daily
  sql "DELETE FROM habits; INSERT INTO habits VALUES (3, 'Depois'); CREATE TABLE later (id int)"
  check 'restaurar devolve o que foi apagado' passou "$(result backup restore "app-$today.dump")"
  check 'os dados voltam iguais, sem o que veio depois' 'Leitura,Muay thai' "$(sql "SELECT string_agg(name, ',' ORDER BY id) FROM habits")"
  check 'tabela criada depois da cópia some' 'habits,sessions,tokens' \
    "$(sql "SELECT string_agg(tablename, ',' ORDER BY tablename) FROM pg_tables WHERE schemaname = 'public'")"
  check 'não sobra banco provisório' 'app,postgres' "$(sql "SELECT string_agg(datname, ',' ORDER BY datname) FROM pg_database WHERE NOT datistemplate")"
  undo="$(job sh -c 'cd /backups && ls *-antes-de-restaurar.dump')"
  check 'dá para desfazer com a cópia de antes' passou "$(result backup restore "$undo")"
  check 'desfeito' Depois "$(sql 'SELECT name FROM habits')"

  # O que não pode mudar o banco.
  job sh -c "head -c 900 /backups/app-$today.dump > /backups/app-2020-01-01.dump"
  check 'cópia estragada é recusada' recusou "$(result backup restore app-2020-01-01.dump)"
  check 'arquivo que não existe é recusado' recusou "$(result backup restore app-1999-01-01.dump)"
  check 'caminho no lugar do nome é recusado' recusou "$(result backup restore ../etc/passwd)"
  docker exec --detach "$id-db" psql -U app -d app -c 'SELECT pg_sleep(60)'
  for _ in $(seq 20); do
    [ "$(sql "SELECT count(*) FROM pg_stat_activity WHERE query LIKE 'SELECT pg_sleep%'")" = 0 ] || break
    sleep 0.2
  done
  check 'com a API ligada ao banco, não restaura' recusou "$(result backup restore "app-$today.dump")"
  sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query LIKE 'SELECT pg_sleep%'" > /dev/null
  check 'depois das recusas, o banco está como estava' Depois "$(sql 'SELECT name FROM habits')"
  return "$failures"
}

test_files() {
  start files
  create_tables

  # Arquivos fora do banco: vão os que ele cita, uma vez cada, enquanto alguma cópia precisar.
  clean
  sql "CREATE TABLE recordings (id text); INSERT INTO recordings VALUES ('audio-1'), ('video-1')"
  check 'sem a pasta dos arquivos, não há cópia' 'recusou ' "$(result backup_files daily) $(files)"
  job sh -c 'mkdir /files && cd /files && echo som > audio-1 && echo imagem > video-1 && echo resto > sem-registro && chown -R 1000:1000 .'
  pool() { job sh -c 'cd /backups/app-arquivos && ls -A' | tr '\n' ' '; }
  check 'com arquivos, faz a cópia de hoje' passou "$(result backup_files daily)"
  check 'leva só os arquivos que o banco cita' 'audio-1 video-1 ' "$(pool)"
  check 'o arquivo vai inteiro' imagem "$(job cat /backups/app-arquivos/video-1)"
  check 'a cópia diz de que arquivos precisa' 'audio-1 video-1 ' "$(job sort "/backups/app-$today.arquivos" | tr '\n' ' ')"

  before="$(job stat -c '%i %Y' /backups/app-arquivos/video-1)"
  sql "DELETE FROM recordings WHERE id = 'audio-1'; INSERT INTO recordings VALUES ('audio-2')"
  job sh -c 'cd /files && rm audio-1 && echo novo > audio-2'
  backup_files now
  check 'arquivo já guardado não é copiado de novo' "$before" "$(job stat -c '%i %Y' /backups/app-arquivos/video-1)"
  check 'o apagado no app fica enquanto uma cópia precisar' 'audio-1 audio-2 video-1 ' "$(pool)"

  check 'restaurar com arquivos' passou "$(result backup_files restore "app-$today.dump")"
  check 'o arquivo apagado volta, e é do dono da pasta' 'som 1000:1000' "$(job sh -c 'cat /files/audio-1; stat -c %u:%g /files/audio-1' | tr '\n' ' ' | sed 's/ $//')"
  check 'não sobra arquivo pela metade' 'audio-1 audio-2 sem-registro video-1 ' "$(job ls -A /files | tr '\n' ' ')"
  check 'e o banco cita os mesmos da cópia' 'audio-1,video-1' "$(sql "SELECT string_agg(id, ',' ORDER BY id) FROM recordings")"

  # A de hoje vira antiga, de um mês que já tem a primeira cópia: sai, e o que só ela citava também.
  job sh -c "cd /backups && rm *-manual.* *-antes-de-restaurar.* && mv app-$today.dump app-2025-12-02.dump && mv app-$today.arquivos app-2025-12-02.arquivos"
  job sh -c 'cd /backups && for day in 01 30 31; do touch app-2025-12-$day.dump app-2025-12-$day.arquivos; done'
  sql "UPDATE recordings SET id = 'audio-2' WHERE id = 'audio-1'"
  backup_files daily
  check 'com a última cópia que o citava, o arquivo apagado também sai' 'audio-2 video-1 ' "$(pool)"
  check 'e a lista dela' 0 "$(files | grep -c 2025-12-02 || true)"

  job sh -c "rm /backups/app-$today.* /backups/app-2025-12-30.arquivos && touch /backups/app-arquivos/de-quem"
  backup_files daily
  check 'faltando a lista de uma cópia, nenhum arquivo é apagado' 'audio-2 de-quem video-1 ' "$(pool)"

  job rm /backups/app-arquivos/audio-2
  check 'sem um dos arquivos, não restaura' recusou "$(result backup_files restore "app-$today.dump")"
  job sh -c "cp /files/audio-2 /backups/app-arquivos/ && mv /backups/app-$today.arquivos /backups/guardada"
  check 'sem a lista de arquivos, não restaura' recusou "$(result backup_files restore "app-$today.dump")"
  check 'e diz o que falta' 1 "$(with_files restore "app-$today.dump" | grep -c "app-$today.arquivos" || true)"

  clean
  job rm /files/video-1
  check 'arquivo que já sumiu do app não impede a cópia, e é avisado' 1 "$(with_files daily | grep -c 'AVISO.*video-1' || true)"
  check 'ele fica fora da lista' 'audio-2' "$(job cat "/backups/app-$today.arquivos")"
  clean
  sql "UPDATE recordings SET id = '../fora' WHERE id = 'video-1'"
  check 'nome com caminho é recusado' 'recusou app-arquivos ' "$(result backup_files daily) $(files)"
  return "$failures"
}

docker build --quiet --tag "$image" . > /dev/null
parts=(copies restore files)
pids=()
for part in "${parts[@]}"; do
  ("test_$part") > "$logs/$part" 2>&1 &
  pids+=("$!")
done
broken=0
for index in "${!parts[@]}"; do
  wait "${pids[$index]}" || broken=1
  cat "$logs/${parts[$index]}"
done
[ "$broken" = 0 ] || { echo 'Algum teste falhou'; exit 1; }
echo 'Todos passaram'
