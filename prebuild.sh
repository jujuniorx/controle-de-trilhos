#!/bin/bash
# Roda antes da montagem na Vercel. Não apaga .next: o que já foi montado antes é reaproveitado e a publicação fica mais rápida.
# Aplica as migrações pendentes (só adicionam coisas). NUNCA derruba a publicação: se o banco não responder, segue sem
# aplicar (rode "npx prisma migrate deploy" com a DIRECT_DATABASE_URL de produção).
# Só a publicação de produção mexe no banco: prévia e desenvolvimento não aplicam migração.
if [ "$VERCEL_ENV" != "production" ]; then
  echo "Fora de produção: migrações não aplicadas."
  exit 0
fi
timeout 120 npx prisma migrate deploy || echo "Migrações não aplicadas no build, continuando mesmo assim..."
exit 0
