#!/bin/sh
# HTTPS na rede local, para abrir o app em outro aparelho pelo IP deste computador.
# Roda antes do nginx. Sem LAN_HOST, não faz nada.
#
# O certificado raiz é um só para todos os apps desta máquina (pasta LOCAL_HTTPS_DIR):
# cada aparelho o instala uma vez. Ele só vale para localhost e endereços de rede
# doméstica: mesmo que a chave vaze, não serve para se passar por um site da internet.
# Este arquivo é igual na Central, no Hábitos e no Filmes Assistidos.
set -eu

mkdir -p /etc/nginx/lan
rm -f /etc/nginx/conf.d/lan.conf /etc/nginx/lan/*
[ -n "${LAN_HOST:-}" ] || exit 0

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
umask 077
# Um dia atrás: um aparelho com o relógio atrasado não recusa o certificado.
since="$(date -u -d "@$(($(date +%s) - 86400))" +%Y%m%d%H%M%SZ)"

cat > "$work/openssl.cnf" <<CNF
[req]
distinguished_name = name
[name]
[root]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
nameConstraints = permitted;DNS:localhost, permitted;IP:127.0.0.0/255.0.0.0, permitted;IP:10.0.0.0/255.0.0.0, permitted;IP:172.16.0.0/255.240.0.0, permitted;IP:192.168.0.0/255.255.0.0
[site]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature
extendedKeyUsage = serverAuth
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid
subjectAltName = IP:$LAN_HOST, IP:127.0.0.1, DNS:localhost
CNF
new_certificate() {
  openssl req -x509 -config "$work/openssl.cnf" -utf8 -newkey ec \
    -pkeyopt ec_paramgen_curve:prime256v1 -noenc -not_before "$since" "$@" 2> "$work/log" ||
    { cat "$work/log" >&2; exit 1; }
}

# O raiz nasce numa pasta à parte e entra no lugar de uma vez: se dois apps subirem
# juntos na primeira vez, vale o do que chegar antes.
if [ ! -f /https/private/ca.crt ]; then
  fresh="$(mktemp -d /https/.new.XXXXXX)"
  new_certificate -extensions root -days 3650 -subj "/CN=Apps locais (certificado raiz)" \
    -keyout "$fresh/ca.key" -out "$fresh/ca.crt"
  mv -T "$fresh" /https/private 2> /dev/null || rm -rf "$fresh"
fi
# Só a parte pública sai da pasta: é o que os aparelhos instalam.
mkdir -p /https/public
cp /https/private/ca.crt "/https/public/.ca.$$"
chmod 755 /https/public && chmod 644 "/https/public/.ca.$$"
mv -f "/https/public/.ca.$$" /https/public/ca.crt

# O do app é novo a cada início: acompanha o IP, e a chave nunca sai do container.
new_certificate -extensions site -days 397 -subj "/CN=$LAN_HOST" \
  -CA /https/private/ca.crt -CAkey /https/private/ca.key \
  -keyout /etc/nginx/lan/site.key -out /etc/nginx/lan/site.crt

cat > /etc/nginx/lan/https.conf <<CONF
listen 443 ssl;
ssl_certificate /etc/nginx/lan/site.crt;
ssl_certificate_key /etc/nginx/lan/site.key;
CONF
# Por http no IP, o navegador não guarda a sessão nem libera a câmera: leva ao https.
cat > /etc/nginx/conf.d/lan.conf <<CONF
server {
    listen 80;
    server_name $LAN_HOST;
    server_tokens off;
    location = /certificado.crt {
        alias /https/public/ca.crt;
        types { }
        default_type application/x-x509-ca-cert;
    }
    location / {
        return 302 https://$LAN_HOST:${HTTPS_PORT:?}\$request_uri;
    }
}
CONF
echo "lan-https: https://$LAN_HOST:$HTTPS_PORT (certificado para instalar: http, mesmo IP, /certificado.crt)"
