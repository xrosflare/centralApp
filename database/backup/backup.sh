#!/bin/sh
# Cópia de segurança do banco: uma por dia, conferida antes de valer.
#
#   loop             fica no ar e faz a cópia do dia que faltar (padrão do container)
#   daily            faz a cópia de hoje, se ainda não houver, e apaga as antigas
#   now              faz uma cópia agora, que nunca é apagada sozinha
#   list             mostra as cópias
#   restore ARQUIVO  troca o banco pelo da cópia (pare a API antes)
#   check            a cópia está em dia? (healthcheck)
#
# Este arquivo é igual em todos os apps: o que muda entre eles vem das variáveis.
#   PGHOST, PGUSER, PGPASSWORD, PGDATABASE   o banco
#   BACKUP_NAME       começo do nome dos arquivos
#   BACKUP_KEEP       quantas cópias diárias ficam; a primeira de cada mês fica sempre
#   BACKUP_SKIP_DATA  tabelas que vão vazias (sessões, tokens), separadas por espaço
#   BACKUP_FILES_SQL  para o app que guarda arquivos fora do banco, na pasta /files: a
#                     consulta que dá o nome dos que ele cita
#   TZ                fuso que diz quando o dia vira
set -eu
umask 077

dir=/backups
name="${BACKUP_NAME:?falta BACKUP_NAME}"
keep="${BACKUP_KEEP:-14}"
day='[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
scratch=''
files=/files
files_sql="${BACKUP_FILES_SQL:-}"
# Os arquivos do app, um de cada, para todas as cópias. De quais uma cópia precisa está na
# lista ao lado dela: o .arquivos de mesmo nome.
pool="$dir/$name-arquivos"

log() { echo "$(date '+%d/%m/%Y %H:%M:%S') $*"; }
fail() {
  log "ERRO: $*" >&2
  exit 1
}

case "$keep" in
  '' | 0 | *[!0-9]*) fail "BACKUP_KEEP deve ser um número a partir de 1, e veio \"$keep\"" ;;
esac

# Uma operação por vez: a limpeza dos arquivos não pode cruzar com uma cópia pela metade.
one_at_a_time() {
  exec 9> "/tmp/$name-backup.lock"
  flock 9
}

# O banco de conferência some sempre, também quando algo falha no meio.
cleanup() {
  [ -n "$scratch" ] || return 0
  [ ! -f "$scratch/data/postmaster.pid" ] ||
    gosu postgres pg_ctl -D "$scratch/data" -m immediate stop > /dev/null 2>&1 || true
  rm -rf "$scratch"
  scratch=''
}
trap cleanup EXIT

# As cópias diárias, da mais antiga à mais nova. As outras têm mais alguma coisa no nome.
daily_copies() {
  for file in "$dir/$name"-$day.dump; do
    [ ! -f "$file" ] || basename "$file"
  done
}

count_tables() {
  psql -XAtq -v ON_ERROR_STOP=1 "$@" \
    -c "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')"
}

# Abre a cópia num PostgreSQL descartável, só deste container: o banco em uso não é tocado.
# Com um segundo nome, escreve nele os arquivos que o banco da cópia cita.
verify() {
  scratch="$(mktemp -d)"
  chown postgres "$scratch"
  if ! gosu postgres initdb -D "$scratch/data" -U postgres --auth=trust --no-sync \
    > "$scratch/log" 2>&1 ||
    ! gosu postgres pg_ctl -D "$scratch/data" -w -l "$scratch/server.log" \
      -o "-c listen_addresses='' -c unix_socket_directories='$scratch' -c fsync=off" \
      start >> "$scratch/log" 2>&1 9>&-; then
    cat "$scratch/log" >&2
    cleanup
    return 1
  fi
  result=0
  if ! pg_restore --exit-on-error --no-owner --no-privileges \
    -h "$scratch" -U postgres -d postgres "$1"; then
    log "ERRO: a cópia não abre" >&2
    result=1
  elif [ "$(count_tables -h "$scratch" -U postgres -d postgres)" = 0 ]; then
    log "ERRO: a cópia não tem nenhuma tabela" >&2
    result=1
  elif [ -n "${2:-}" ] && ! psql -XAtq -v ON_ERROR_STOP=1 -h "$scratch" -U postgres -d postgres \
    -c "$files_sql" > "$2"; then
    log "ERRO: a consulta BACKUP_FILES_SQL falhou" >&2
    result=1
  fi
  cleanup
  return "$result"
}

same_size() { [ -f "$2" ] && [ "$(stat -c %s "$1")" = "$(stat -c %s "$2")" ]; }

# Como a cópia do banco, o arquivo só recebe o nome definitivo depois de conferido.
copy_file() {
  incoming="$(dirname "$2")/.$(basename "$2").parcial"
  if cp "$1" "$incoming" && cmp -s "$1" "$incoming" &&
    { [ -z "${3:-}" ] || chown "$3" "$incoming"; } && mv "$incoming" "$2"; then
    return 0
  fi
  rm -f "$incoming"
  log "ERRO: não consegui copiar $(basename "$1")" >&2
  return 1
}

# Guarda os arquivos citados ($1) e escreve a lista dos que ficaram ($2). Cada um é copiado
# uma vez só, porque o app não muda um arquivo: cria outro, com outro nome.
save_files() {
  if [ ! -d "$files" ]; then
    log "ERRO: falta a pasta $files, com os arquivos do app" >&2
    return 1
  fi
  mkdir -p "$pool" && true > "$2" || return 1
  while IFS= read -r file; do
    case "$file" in
      '' | .* | */*)
        log "ERRO: nome de arquivo recusado: \"$file\"" >&2
        return 1
        ;;
    esac
    if [ -f "$files/$file" ]; then
      same_size "$files/$file" "$pool/$file" || copy_file "$files/$file" "$pool/$file" || return 1
    elif [ ! -f "$pool/$file" ]; then
      log "AVISO: o banco cita o arquivo $file, que não está no app" >&2
      continue
    fi
    echo "$file" >> "$2" || return 1
  done < "$1"
}

# Apaga os arquivos que nenhuma cópia cita mais. Na falta de uma lista, não apaga nenhum.
purge_files() {
  [ -n "$files_sql" ] || return 0
  needed="$(mktemp)"
  for copy in "$dir/$name"-*.dump; do
    if ! cat "${copy%.dump}.arquivos" >> "$needed" 2> /dev/null; then
      log "AVISO: falta a lista de arquivos de $(basename "$copy"), e nenhum arquivo foi apagado" >&2
      rm -f "$needed"
      return 0
    fi
  done
  for file in "$pool"/*; do
    [ -f "$file" ] || continue
    grep -Fxq -e "$(basename "$file")" "$needed" || rm -f "$file"
  done
  rm -f "$needed"
}

# Copia, confere e só então dá o nome definitivo: um arquivo com nome de cópia está inteiro.
take() {
  target="$dir/$1"
  partial="$dir/.$1.$$.parcial"
  cited="${files_sql:+$dir/.$1.$$.citados.parcial}"
  listed="$dir/.$1.$$.arquivos.parcial"
  set --
  for table in ${BACKUP_SKIP_DATA:-}; do set -- "$@" "--exclude-table-data=$table"; done
  if pg_dump --format=custom "$@" --file="$partial" && verify "$partial" "$cited" &&
    { [ -z "$cited" ] ||
      { save_files "$cited" "$listed" && mv "$listed" "${target%.dump}.arquivos"; }; } &&
    mv "$partial" "$target"; then
    rm -f "$cited"
    log "Cópia feita e conferida: $(basename "$target") ($(wc -c < "$target") bytes)"
  else
    rm -f "$partial" "$cited" "$listed"
    return 1
  fi
}

# Ficam as últimas BACKUP_KEEP e a primeira de cada mês. Conta cópias, não dias: com o
# computador desligado por semanas, nenhuma é apagada por ter ficado velha.
rotate() {
  left="$(daily_copies | wc -l)"
  last_month=''
  for file in $(daily_copies); do
    month="${file%-??.dump}"
    if [ "$left" -gt "$keep" ] && [ "$month" = "$last_month" ]; then
      rm -f "$dir/$file" "$dir/${file%.dump}.arquivos"
      log "Cópia antiga apagada: $file"
    fi
    last_month="$month"
    left=$((left - 1))
  done
}

daily() {
  today="$name-$(date +%F).dump"
  [ ! -f "$dir/$today" ] || return 0
  take "$today" || return 1
  rotate
  purge_files
}

# A cópia tem todos os arquivos de que precisa? Recebe a lista dela.
check_files() {
  [ -f "$1" ] || fail "falta $(basename "$1"), a lista de arquivos desta cópia. O banco ficou como estava"
  while IFS= read -r file; do
    [ -f "$pool/$file" ] || fail "falta o arquivo $file em $(basename "$pool"). O banco ficou como estava"
  done < "$1"
}

# Devolve ao app os arquivos da lista, com o dono da pasta. Não apaga os que já estão lá.
return_files() {
  owner="$(stat -c %u:%g "$files")"
  while IFS= read -r file; do
    same_size "$pool/$file" "$files/$file" || copy_file "$pool/$file" "$files/$file" "$owner" || return 1
  done < "$1"
}

restore() {
  case "$1" in
    '' | */*) fail "diga só o nome do arquivo, como aparece em: backup.sh list" ;;
  esac
  [ -f "$dir/$1" ] || fail "não achei $1 entre as cópias"
  verify "$dir/$1" || fail "a cópia está estragada, e o banco ficou como estava"
  list="$dir/${1%.dump}.arquivos"
  [ -z "$files_sql" ] || check_files "$list"

  others="$(psql -XAtq -v ON_ERROR_STOP=1 -d postgres -v db="$PGDATABASE" << 'SQL'
SELECT count(*) FROM pg_stat_activity WHERE datname = :'db';
SQL
  )"
  [ "$others" = 0 ] || fail "o banco está em uso (conexões: $others). Pare a API antes: docker compose stop backend"

  # O que está no banco agora também vira cópia. Um banco vazio não tem o que guardar.
  if [ "$(count_tables)" != 0 ]; then
    take "$name-$(date +%F-%H%M%S)-antes-de-restaurar.dump" ||
      fail "não consegui guardar o banco atual, que ficou como estava"
  fi

  # Restaura ao lado e troca os nomes no fim: se algo falhar antes, nada mudou.
  new="${PGDATABASE}_restaurando"
  old="${PGDATABASE}_anterior"
  dropdb --if-exists "$new" 2> /dev/null
  dropdb --if-exists "$old" 2> /dev/null
  createdb "$new"
  pg_restore --exit-on-error --no-owner --no-privileges -d "$new" "$dir/$1" ||
    fail "a restauração falhou, e o banco ficou como estava"
  [ -z "$files_sql" ] || return_files "$list" ||
    fail "não consegui devolver os arquivos, e o banco ficou como estava"
  psql -Xq -1 -v ON_ERROR_STOP=1 -d postgres \
    -v db="$PGDATABASE" -v new="$new" -v old="$old" << 'SQL' || fail "a troca falhou, e o banco ficou como estava"
ALTER DATABASE :"db" RENAME TO :"old";
ALTER DATABASE :"new" RENAME TO :"db";
SQL
  dropdb "$old"
  log "Banco restaurado de $1. Ligue a API: docker compose start backend"
}

list() {
  for file in "$dir/$name"-*.dump; do
    [ ! -f "$file" ] || printf '%s\t%s bytes\n' "$(basename "$file")" "$(wc -c < "$file")"
  done
}

# Em dia: há cópia de hoje ou de ontem.
check() {
  for date in "$(date +%F)" "$(date -d "@$(($(date +%s) - 86400))" +%F)"; do
    [ ! -f "$dir/$name-$date.dump" ] || return 0
  done
  echo "Sem cópia de hoje nem de ontem"
  return 1
}

loop() {
  # O sleep fica em segundo plano para o "docker stop" não esperar por ele.
  trap 'exit 0' TERM INT
  rm -f "$dir/.$name"-*.parcial "$pool"/.*.parcial
  log "Backup no ar: uma cópia por dia, ficam as últimas $keep e a primeira de cada mês"
  # Ao criar o banco, o servidor ainda reinicia uma vez depois de parecer pronto.
  tries=30
  until pg_isready -q || [ "$tries" = 0 ]; do
    sleep 1
    tries=$((tries - 1))
  done
  while :; do
    pause=600
    # Num processo à parte: o "set -e" não vale dentro de um "if", e um erro passaria.
    "$0" daily || {
      pause=60
      log "A cópia de hoje não saiu. Tento de novo em 1 minuto" >&2
    }
    sleep "$pause" &
    wait $!
  done
}

case "${1:-loop}" in
  loop) loop ;;
  daily) one_at_a_time; daily ;;
  now) one_at_a_time; take "$name-$(date +%F-%H%M%S)-manual.dump" ;;
  list) list ;;
  restore) one_at_a_time; restore "${2:-}" ;;
  check) check ;;
  *) fail "não conheço \"$1\". Use: loop, daily, now, list, restore ARQUIVO ou check" ;;
esac
