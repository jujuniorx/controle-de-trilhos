# Estações da Rumo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sugerir a estação (sigla, nome, km) nos campos Local da usina e registrar sub/km/estação no recebimento do Pátio.

**Architecture:** Lista estática de estações extraída do mapa da Rumo num módulo TS; funções puras de busca (texto e km); um campo cliente `CampoEstacao` reutilizado; quatro colunas novas em `Movimentacao`.

**Tech Stack:** Next.js App Router, React client components, Prisma + Neon (migração manual), vitest via runner local.

**Spec:** docs/superpowers/specs/2026-12-17-estacoes-rumo-design.md

## Global Constraints
- Sem emojis na interface; ícones só de `components/icones/Icones.tsx`.
- Nada obrigatório; texto livre continua aceito no Local.
- Migração aplicada à mão no Neon (projeto wild-sound-02476565, branch br-lucky-lake-b4b9e6sv) e registrada em `_prisma_migrations` com sha256 do migration.sql.
- Nada de push/deploy sem "pode subir".
- Testes: `node <runner>/run.js tests/unit/X.test.ts`; tsc: contagem de erros não pode subir (base 132).

## Review Focus
- Km digitado como "243+900", "243,9", "243.900" ou "243900": todos viram 243,9.
- Local com várias siglas "ZEV, ZEM": nome embaixo mostra as duas; sugestão só para a última.
- Sigla desconhecida (ex.: "EFH") ou texto livre: nada quebra, nenhum nome aparece.
- Estação de junção (ZEV km 64,9 e 158,904): achada por qualquer um dos kms.
- Recebimento offline (rascunho antigo sem os campos novos): salva sem erro.

---

### Task 1: Dados e busca de estações

**Files:**
- Create: `lib/dados/estacoesRumo.ts` (gerado a partir de /tmp/est/bruto.json)
- Create: `lib/domain/estacoes.ts`
- Test: `tests/unit/estacoes.test.ts`

**Interfaces:**
- Produces:
  - `type Estacao = { sigla: string; nome: string; kms: number[] }`; `ESTACOES: readonly Estacao[]`
  - `estacaoPorSigla(sigla: string): Estacao | null`
  - `buscarEstacoes(texto: string, max?: number): Estacao[]` — sigla exata primeiro, depois começo do nome, depois contém; sem acento/maiúscula (usar `chaveBusca`).
  - `lerKm(texto: string): number | null` — "243+900"→243.9, "243,9"→243.9, "243.900"→243.9, "243900"→243.9, ""→null.
  - `estacoesPertoDoKm(kmIni: number, kmFim?: number | null, opcoes?: { sp?: boolean; preferidas?: string[]; max?: number }): { estacao: Estacao; km: number; distancia: number }[]` — distância 0 dentro do trecho; preferidas primeiro, depois (se sp) siglas Z, depois distância; janela de 15 km.
  - `siglasDoTexto(texto: string): string[]` e `nomesDoLocal(texto: string): string` ("ZEV, ZEM" → "Ev. de Souza · Embu-Guaçu").

- [ ] Step 1: testes: ZPT→PARATINGA; buscar "rio claro" traz ZRX e ZRO; "matao" traz ZMA; "zma" traz ZMA primeiro; lerKm nos 4 formatos; perto de 243,9–244,6 com sp traz ZOI primeiro; ZEV achada no km 158,9; siglasDoTexto("ZEV, ZEM")=["ZEV","ZEM"]; nomesDoLocal("EFH")="".
- [ ] Step 2: rodar, ver falhar. Step 3: gerar dados + implementar. Step 4: rodar, passar. Step 5: commit.

### Task 2: CampoEstacao nos Locais da usina

**Files:**
- Create: `components/ui/CampoEstacao.tsx` (padrão do `CampoLocal`, classes `.local-campo/.local-opcoes/.local-aviso`)
- Modify: `components/usina/GeracaoSemana.tsx` (campo ger-local), `app/admin/(protegido)/usina/page.tsx` (local dos caminhões e trilheiros), `components/usina/PainelTrilheiros.tsx`

**Interfaces:**
- Consumes: Task 1.
- Produces: `CampoEstacao({ id, rotulo?, name?, value?, defaultValue?, onChange?, className?, placeholder?, ariaLabel? })` — grava a sigla; opção mostra "SIGLA  Nome  km"; escolher substitui só o termo após a última vírgula; embaixo `nomesDoLocal`.

- [ ] Step 1: trocar os inputs, manter `name` para os forms server action. Step 2: tsc sem novos erros. Step 3: render no harness (esbuild + playwright) para conferir a lista. Step 4: commit.

### Task 3: Sub, km e estação no recebimento do Pátio

**Files:**
- Create: `prisma/migrations/20261217140000_recebimento_estacao/migration.sql`
- Modify: `prisma/schema.prisma` (Movimentacao: `subTrecho String?`, `kmInicial String?`, `kmFinal String?`, `estacao String?`), `lib/validation/recebimento.ts` (campos opcionais, trim, máx 20), `lib/services/movimentacao.ts` (gravar), `app/patio/(protegido)/recebimentos/novo/RecebimentoWizard.tsx` (campos + sugestão + resumo), `app/patio/(protegido)/recebimentos/novo/page.tsx` (passar `paresSubEstacao`), `app/admin/(protegido)/recebimentos/[id]/page.tsx` (mostrar)
- Create: `lib/services/estacoes.ts` — `paresSubEstacao(): Promise<Record<string, string[]>>` (sub→siglas já usadas em Movimentacao e GeracaoDia, mais usadas primeiro).
- Test: `tests/unit/estacoes.test.ts` (sugestão com preferidas)

- [ ] Step 1: teste: `estacoesPertoDoKm(91.4, 92.4, { sp: true, preferidas: ['ZDC'] })[0].estacao.sigla === 'ZDC'`. Step 2: falhar/passar. Step 3: schema + migração aplicada no Neon e registrada. Step 4: wizard e admin. Step 5: tsc. Step 6: commit.
