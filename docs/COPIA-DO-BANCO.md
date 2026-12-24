# Cópia do banco

Todo dia às 02:17 o GitHub copia o banco, confere se a cópia restaura e guarda o arquivo cifrado por 14 dias.
Se falhar, o GitHub manda e-mail.

## Ligar (uma vez)

No GitHub: repositório › Settings › Secrets and variables › Actions › New repository secret.

- `COPIA_DATABASE_URL`: no Neon, botão Connect, branch de produção, com "Connection pooling" desligado.
- `COPIA_SENHA`: uma senha longa (16 caracteres ou mais). Guarde fora do GitHub. Sem ela a cópia não abre.

Depois: aba Actions › copia-do-banco › Run workflow, e confira se ficou verde.

## Restaurar

1. Actions › copia-do-banco › abra a execução do dia desejado › baixe o arquivo `copia-do-banco`.
2. Abra o zip e decifre: `gpg --output banco.dump --decrypt banco-AAAA-MM-DD.dump.gpg`
3. No Neon, crie um branch novo e vazio (ou um banco novo nele).
4. `pg_restore --clean --if-exists --no-owner --no-acl --dbname="CONEXAO_DO_BANCO_NOVO" banco.dump` (PostgreSQL 18).
5. Confira os dados e só então aponte a Vercel para o banco novo.

Nunca restaure direto por cima da produção.
