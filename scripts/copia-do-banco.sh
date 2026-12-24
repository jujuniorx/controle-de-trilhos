#!/bin/bash
# Faz uma cópia do banco, confere se ela restaura e guarda cifrada.
# Uso: COPIA_DATABASE_URL=... COPIA_SENHA=... CONFERENCIA_URL=... bash scripts/copia-do-banco.sh destino.dump.gpg
# CONFERENCIA_URL aponta para um banco vazio e descartável: o conteúdo dele é apagado.
set -euo pipefail

destino="${1:?informe o arquivo de destino}"
: "${COPIA_DATABASE_URL:?falta o segredo COPIA_DATABASE_URL}"
: "${COPIA_SENHA:?falta o segredo COPIA_SENHA}"
: "${CONFERENCIA_URL:?falta o banco de conferência}"
[ "${#COPIA_SENHA}" -ge 16 ] || { echo "COPIA_SENHA precisa de pelo menos 16 caracteres." >&2; exit 1; }

pasta="$(mktemp -d)"
trap 'rm -rf "$pasta"' EXIT

pg_dump --format=custom --schema=public --no-owner --no-acl --file="$pasta/banco.dump" "$COPIA_DATABASE_URL"
pg_restore --clean --if-exists --no-owner --no-acl --exit-on-error --dbname="$CONFERENCIA_URL" "$pasta/banco.dump"

contar() { psql "$1" -Atc "$2"; }
tabelas="select count(*) from information_schema.tables where table_schema='public'"
[ "$(contar "$COPIA_DATABASE_URL" "$tabelas")" = "$(contar "$CONFERENCIA_URL" "$tabelas")" ] \
  || { echo "A cópia restaurada não tem as mesmas tabelas do original." >&2; exit 1; }
usuarios="$(contar "$CONFERENCIA_URL" 'select count(*) from "User"')"
[ "$usuarios" -gt 0 ] || { echo "A cópia restaurada veio sem usuários." >&2; exit 1; }

gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 \
  --output "$destino" "$pasta/banco.dump" 3<<<"$COPIA_SENHA"
echo "Cópia conferida e cifrada: $(du -h "$destino" | cut -f1)"
