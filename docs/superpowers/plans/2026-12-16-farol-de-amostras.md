# Farol de amostras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Farol das amostras de solda (0,20 cm e 1,50 cm) no topo da tela de Produção, contador ao vivo, registro da retirada e acompanhamento do laboratório no escritório.

**Architecture:** Regras puras em `lib/domain/farolAmostras.ts` (testadas). Serviço `lib/services/farolAmostras.ts` lê contador inicial + EstaleiroDia + amostras. Componente cliente `FarolAmostras` soma ao vivo as horas do formulário de Produção (mesmo padrão do `TrilhoAoVivo`). Tela do escritório na aba Estaleiro da Usina.

**Tech Stack:** Next.js App Router, Prisma, Neon Postgres, vitest (runner offline do projeto), SVG/CSS próprios.

**Spec:** `docs/superpowers/specs/2026-12-16-farol-de-amostras-design.md`

## Global Constraints
- Sem emojis na interface; ícones SVG de `components/icones/Icones.tsx` (CLAUDE.md).
- Contador = soldas + cortes. Ponto de partida 66.656 ao fim de 2026-12-14.
- Séries: `S020` (0,20 cm, grade ...707) e `S150` (1,50 cm, grade ...907). Próximo alvo = alvo anterior + 1000.
- Faixas: verde > 200; amarelo 51–200; vermelho 1–50; `agora` em 0; `atrasada` < 0 (mostra quantas além).
- Estimativa: média de soldas+cortes nos últimos 20 dias trabalhados (dias com soldas+cortes > 0).
- Nenhuma notificação.
- Produção só registra retirada; etapas de laboratório só no admin.
- Visual: "realmente bonito" — usar o skill frontend-design na Task 4 e conferir em tela de celular e desktop.
- Migrações aplicadas à mão no Neon (branch br-lucky-lake-b4b9e6sv) e registradas em `_prisma_migrations`, como nas anteriores; importação do histórico só após o usuário revisar.
- Nada sobe sem "pode subir".

## Review Focus
- Dia de hoje já salvo E aberto no formulário: não pode contar duas vezes (vale o formulário).
- Formulário com campos vazios/texto: conta como 0, nunca NaN.
- Duas retiradas da mesma série seguidas / retirada desfeita: alvo volta ao anterior.
- Sem nenhum dia trabalhado recente: estimativa omitida, não "Infinity dias".
- Retirada registrada com número de solda menor que o da anterior da série: recusada com mensagem.

---

### Task 1: Regras do farol (domínio)

**Files:**
- Create: `lib/domain/farolAmostras.ts`
- Test: `tests/unit/farolAmostras.test.ts`

**Interfaces:**
- Produces:
  - `type SerieAmostra = 'S020' | 'S150'`
  - `type FaixaFarol = 'verde' | 'amarelo' | 'vermelho' | 'agora' | 'atrasada'`
  - `ROTULO_SERIE: Record<SerieAmostra, string>` = `{ S020: '0,20 cm', S150: '1,50 cm' }`
  - `faixaDoFarol(faltam: number): FaixaFarol`
  - `proximoAlvo(ultimoAlvo: number): number` (= +1000)
  - `estadoSerie(p: { serie: SerieAmostra; alvo: number; contador: number; mediaDia: number | null }): { serie; alvo; faltam: number; faixa: FaixaFarol; progresso: number /*0..1, base alvo-1000*/; diasEstimados: number | null }`
  - `mediaDiaria(dias: { total: number }[], n = 20): number | null` (últimos n com total > 0)
  - `validarRetirada(p: { soldaRetirada: number; soldaAnterior: number | null }): string | null`

- [ ] **Step 1: testes**
```ts
expect(faixaDoFarol(201)).toBe('verde'); expect(faixaDoFarol(200)).toBe('amarelo');
expect(faixaDoFarol(51)).toBe('amarelo'); expect(faixaDoFarol(50)).toBe('vermelho');
expect(faixaDoFarol(1)).toBe('vermelho'); expect(faixaDoFarol(0)).toBe('agora'); expect(faixaDoFarol(-12)).toBe('atrasada');
expect(proximoAlvo(66707)).toBe(67707);
const e = estadoSerie({ serie: 'S020', alvo: 66707, contador: 66656, mediaDia: 51 });
expect(e.faltam).toBe(51); expect(e.faixa).toBe('amarelo'); expect(e.progresso).toBeCloseTo(0.949, 3); expect(e.diasEstimados).toBe(1);
expect(estadoSerie({ serie: 'S150', alvo: 66907, contador: 66656, mediaDia: null }).diasEstimados).toBeNull();
expect(estadoSerie({ serie: 'S020', alvo: 66707, contador: 66800, mediaDia: 50 }).progresso).toBe(1);
expect(mediaDiaria([{ total: 0 }, { total: 40 }, { total: 60 }])).toBe(50);
expect(mediaDiaria([{ total: 0 }])).toBeNull();
expect(validarRetirada({ soldaRetirada: 65000, soldaAnterior: 65825 })).toMatch(/menor/);
expect(validarRetirada({ soldaRetirada: 66710, soldaAnterior: 65825 })).toBeNull();
```
`diasEstimados` = `ceil(faltam / mediaDia)` quando faltam > 0, 0 quando ≤ 0.
- [ ] **Step 2:** rodar `node <runner> tests/unit/farolAmostras.test.ts` → falha (módulo não existe).
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** rodar → todos ok.
- [ ] **Step 5:** commit `Farol de amostras: regras`.

### Task 2: Banco e serviço

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261216150000_farol_amostras/migration.sql`
- Create: `lib/services/farolAmostras.ts`
- Test: `tests/unit/farolAmostrasServico.test.ts` (função pura de montagem)

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - Model `AmostraSolda { id, serie String /*S020|S150*/, alvo Int, retiradaEm DateTime? @db.Date, soldaRetirada Int?, perfil String?, baixoRelevo String?, soldaDoDia Int?, laboratorio String? /*MIB|IEME*/, enviadaEm DateTime? @db.Date, laudoEm DateTime? @db.Date, numeroLaudo String?, validadaEm DateTime? @db.Date, armazenadaEm DateTime? @db.Date, naoRetirada Boolean @default(false), criadoEm, atualizadoEm }` com `@@unique([serie, alvo])`.
  - Model `FarolConfig { id String @id @default("farol"), contadorInicial Int, dataReferencia DateTime @db.Date }` (linha única: 66656, 2026-12-14).
  - `montarFarol(p: { contadorInicial: number; somaDepois: number; alvosAbertos: Record<SerieAmostra, number>; diasRecentes: { total: number }[] }): FarolServidor` onde `FarolServidor = { contadorAteOntem: number; hojeSalvo: number; series: ReturnType<typeof estadoSerie>[]; mediaDia: number | null }`.
  - `carregarFarol(hojeIso: string): Promise<FarolServidor>` — soma EstaleiroDia (soldas+cortes) com `data > dataReferencia AND data < hoje` em `contadorAteOntem`; o salvo de hoje vai em `hojeSalvo` (separado, nunca somado ao contadorAteOntem). Alvo aberto da série = menor `alvo` sem `retiradaEm` e sem `naoRetirada`; se não houver, `proximoAlvo(maior alvo)`.
  - `registrarRetirada(p: { serie: SerieAmostra; data: string; soldaRetirada: number; perfil: string; baixoRelevo?: string; soldaDoDia?: number }): Promise<void>` — grava na amostra aberta e cria a próxima (`alvo + 1000`) se não existir; usa `validarRetirada`.
  - `desfazerRetirada(id: string): Promise<void>` — limpa campos de retirada; apaga a próxima da série se ela ainda não tiver retirada.
- [ ] Step 1: teste de `montarFarol`: contadorInicial 66656, somaDepois 0, alvos {S020: 66707, S150: 66907} → faltam 51 e 251.
- [ ] Step 2: falha. Step 3: schema + SQL + serviço. Step 4: passa; `tsc` sem erros novos nos arquivos tocados.
- [ ] Step 5: aplicar SQL no Neon + registrar migração; inserir `FarolConfig` (66656, 2026-12-14) e as duas amostras abertas (S020 66707, S150 66907). Conferir com SELECT.
- [ ] Step 6: commit.

### Task 3: Importação do histórico (revisada antes de gravar)

**Files:**
- Create: `scripts/importar-farol-amostras.py` (lê a planilha, gera `tmp/farol-import.json` + resumo)

- [ ] Step 1: gerar JSON das abas "Planilha1" (2020–2025) e "Farol" (2026): série pelo tamanho (0,20/1,50; antes de jun/2021 sem tamanho → por ordem MIB/IEME e grade), alvo = "Próxima Amostra", etapas status 3 = concluída (sem data → só marca concluída usando a data da retirada), laudo, perfil, baixo relevo. Amostra de 1,50 cm de jul/2026 sem retirada → `naoRetirada = true`.
- [ ] Step 2: mostrar ao usuário contagem por ano/série e as linhas duvidosas. **Parar até aprovação.**
- [ ] Step 3: após aprovação, inserir em transação (ignorar conflitos `serie+alvo` das abertas). Commit do script.

### Task 4: Farol na Produção (visual)

**Files:**
- Create: `components/producao/FarolAmostras.tsx` (cliente), `components/producao/RetiradaAmostra.tsx` (diálogo)
- Modify: `app/producao/page.tsx` (topo, antes do `TrilhoAoVivo`), `app/producao/actions.ts` (`registrarRetiradaAction`), `components/icones/Icones.tsx` (ícone de amostra/frasco se faltar), `app/globals.css`
- Test: `tests/unit/farolForm.test.ts`

**Interfaces:**
- Consumes: Task 2 `FarolServidor`, `registrarRetirada`.
- Produces: `somaHojeDoForm(form: HTMLFormElement): number` em `lib/farolForm.ts` (soma `soldas_*` + `cortes_*`, vazio/texto = 0).
- [ ] Step 1: teste de `somaHojeDoForm` com jsdom-like stub (`{ elements }`): `soldas_07:00='9'`, `cortes_07:00='1'`, `soldas_08:00=''`, `cortes_08:00='x'` → 10.
- [ ] Step 2/3/4: falha → implementar → passa.
- [ ] Step 5: componente. Contador ao vivo = `contadorAteOntem + (form existe ? somaHojeDoForm : hojeSalvo)`, atualizado como no `TrilhoAoVivo` (input/change/1,5 s). Usar o skill frontend-design: dois cartões grandes lado a lado (empilhados no celular), cor da faixa como luz do farol, número de soldas que faltam em destaque, anel ou barra de progresso, alvo, "≈ N dias no ritmo atual", contador geral discreto; `agora` e `atrasada` com destaque animado contido (respeitar `prefers-reduced-motion`); tema claro e escuro do sistema. Botão "Amostra retirada" abre o diálogo (data hoje, solda sugerida = contador, perfil do dia, baixo relevo, solda do dia).
- [ ] Step 6: conferir renderizado em 390 px e 1280 px, claro e escuro; mandar prévia ao usuário.
- [ ] Step 7: commit.

### Task 5: Acompanhamento no escritório

**Files:**
- Create: `components/usina/AmostrasLaboratorio.tsx`
- Modify: `app/admin/(protegido)/usina/page.tsx` (setor estaleiro: bloco "Amostras"), `app/admin/(protegido)/usina/actions.ts` (`atualizarEtapaAmostraAction`, `desfazerRetiradaAction`)

**Interfaces:**
- Consumes: Tasks 2–3.
- [ ] Step 1: o mesmo farol (só leitura) no topo do bloco + lista das amostras (mais recentes primeiro) com linha do tempo das 5 etapas (retirada → enviada ao laboratório MIB/IEME → laudo + número → validação da engenharia → armazenamento), cada etapa marcável com data; histórico paginado por ano.
- [ ] Step 2: teste de ação inválida: marcar "laudo" sem "enviada" → recusado.
- [ ] Step 3: conferir renderizado; commit.

### Task 6: Verificação final
- [ ] Rodar todos os testes do farol + `tsc` (sem erros novos).
- [ ] Prévias finais (Produção celular/desktop, escritório) ao usuário.
- [ ] Revisão do ramo inteiro. Subir só com "pode subir".
