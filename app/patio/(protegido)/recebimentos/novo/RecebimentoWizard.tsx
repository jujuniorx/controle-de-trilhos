'use client';

import { CampoLocal } from '@/components/ui/CampoLocal';
import { nomesDoLocal } from '@/lib/domain/estacoes';
import { OrigemDoPapel } from '@/components/patio/OrigemDoPapel';
import { ProgressoEtapas } from '@/components/ui/ProgressoEtapas';
import { IconeAlerta } from '@/components/icones/Icones';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  PERFIS_ESCOLHA_PATIO,
  pedeUicGb,
  perfilDoGrupo,
  rotuloPerfil,
  CLASSIFICACOES_REEMPREGO,
  CLASSIFICACOES_SC_MEDIDAS,
  PLACA_REGEX,
  NF_REGEX,
  MSG_NF_INVALIDA,
  MARCAS,
  MARCA_LABEL,
  FAIXA_SC,
  recebimentoCaminhaoSchema,
} from '@/lib/validation/recebimento';
import { validarReemprego, classificarSC, pecasDoGrupo, formatarComprimentoDigitado } from '@/lib/domain/regras';
import { dataBr, metros as fmtMetros, toneladas as fmtToneladas } from '@/lib/domain/numero';
import { useVoltarEtapa } from '@/components/patio/useVoltarEtapa';
import { AvisoRascunho } from '@/components/patio/AvisoRascunho';
import { ICONE_LIXEIRA_PATIO } from '@/components/patio/icones';
import { EscolhaUicGb } from '@/components/patio/EscolhaUicGb';
import {
  salvarRecebimentoLocal,
  salvarRascunhoRecebimento,
  lerRascunhoRecebimento,
  limparRascunhoRecebimento,
} from '@/lib/offline/db';
import { sincronizarPendentes } from '@/lib/offline/sync';
import { ConfirmacaoRecebimento } from '@/components/patio/ConfirmacaoRecebimento';

type TipoMaterial = 'NOVO' | 'REEMPREGO' | 'SUCATA';
type ModoMedicao = 'INDIVIDUAL' | 'QTD_COMPRIMENTO';
type ClassificacaoSC = 'SC1' | 'SC2' | 'SC3' | 'DIVERSOS' | 'JACARE';

interface MedicaoLocal {
  clientId: string;
  modo: ModoMedicao;
  quantidade: number;
  comprimento: number;
  classificacaoSC?: ClassificacaoSC;
}

type Marca = (typeof MARCAS)[number];

interface GrupoLocal {
  clientId: string;
  perfil: string;
  tipoMaterial: TipoMaterial;
  classificacao?: 'G1' | 'G2' | 'G3';
  marca?: Marca;
  fabricanteOutro?: string;
  medicoes: MedicaoLocal[];
}

interface Dados {
  /** Data de chegada aqui. */
  data: string;
  /** Data em que a carga saiu da origem. Rascunhos antigos não têm o campo. */
  dataCarregamento: string;
  numeroDocumento: string;
  origem: string;
  placaCavalo: string;
  placaCarreta: string;
  placaCarreta2: string;
  transportadora: string;
  responsavelPatio: string;
  /** Observação livre do Pátio. Rascunhos antigos não têm o campo. */
  observacao?: string;
  /** Do papel da carga: sub, km dos trilhos carregados e estação confirmada. Rascunhos antigos não têm. */
  subTrecho?: string;
  kmInicial?: string;
  kmFinal?: string;
  estacao?: string;
}

interface RascunhoWizard {
  clientId: string;
  /** Chegada da Portaria de onde este recebimento partiu (se houver). */
  chegadaId?: string;
  step: number;
  dadosBrutos: Dados;
  dataTocada: boolean;
  grupos: GrupoLocal[];
  activeGrupoId: string | null;
}

function ehRascunhoValido(v: unknown): v is RascunhoWizard {
  return (
    typeof v === 'object' &&
    v !== null &&
    Array.isArray((v as { grupos?: unknown }).grupos) &&
    typeof (v as { dadosBrutos?: unknown }).dadosBrutos === 'object'
  );
}

function novoUuid(): string {
  return crypto.randomUUID();
}

/** A data de hoje não muda sozinha enquanto a tela está aberta: nada a assinar. */
function semInscricao(): () => void {
  return () => {};
}

/**
 * Data de hoje no fuso do próprio tablet, em YYYY-MM-DD.
 *
 * Não usar `toISOString()`: ele converte para UTC, então num fuso negativo
 * (BRT = UTC-3/-4) toda captura feita à noite já sairia com a data do dia
 * seguinte — o recebimento seria registrado no dia errado.
 */
function dataDeHojeLocal(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/**
 * Formata a Nota Fiscal enquanto o Pátio digita: a base da NF sempre tem 6
 * dígitos, então o traço do sufixo (ex.: "087781-1") é inserido sozinho
 * assim que o 7º dígito é digitado — ninguém precisa procurar a tecla "-".
 */
function formatarNF(texto: string): string {
  const digitos = texto.replace(/\D/g, '').slice(0, 10); // 6 da base + até 4 do sufixo
  return digitos.length > 6 ? `${digitos.slice(0, 6)}-${digitos.slice(6)}` : digitos;
}

/**
 * Formata o comprimento enquanto o Pátio digita, no estilo de máscara de
 * valor: só os dígitos entram e os dois últimos são sempre centavos, então a
 * vírgula aparece sozinha. Ex.: "980" -> "9,80", "1200" -> "12,00".
 */
function formatarComprimento(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 5);
  if (!digitos) return '';
  const inteiro = digitos.length > 2 ? digitos.slice(0, -2) : '0';
  const centavos = digitos.padStart(3, '0').slice(-2);
  return `${inteiro},${centavos}`;
}

function parseComprimento(texto: string): { valor?: number; erro?: string } {
  // Normaliza espaços "invisíveis" (NBSP etc. — comuns em teclados de
  // tablet/Android). Aceita tanto vírgula (formato BR, com ponto como
  // separador de milhar: "1.234,56") quanto ponto como decimal ("11.95").
  let t = texto.replace(/\s/g, '').trim();
  if (!t) return { erro: 'Digite o comprimento, por exemplo 8,10.' };
  if (t.includes(',')) {
    t = t.replace(/\./g, '').replace(',', '.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { erro: 'Use números com até 2 casas decimais.' };
  const valor = Math.round(parseFloat(t) * 100) / 100;
  if (valor <= 0) return { erro: 'O comprimento precisa ser maior que zero.' };
  return { valor };
}

function metrosDaMedicao(m: MedicaoLocal): number {
  return Math.round(m.quantidade * m.comprimento * 100) / 100;
}

function metrosDoGrupo(g: GrupoLocal): number {
  return g.medicoes.reduce((acc, m) => acc + metrosDaMedicao(m), 0);
}

const MSG_PLACA_INVALIDA = 'Placa inválida. Ex.: ABC1D23 (Mercosul) ou CMG1234 (padrão antigo).';
const MSG_PELO_MENOS_UMA_PLACA =
  'Informe ao menos uma placa: a do cavalo ou a de uma das carretas.';

function validarDados(d: Dados) {
  const erros: Partial<Record<keyof Dados, string>> = {};
  if (!d.data) erros.data = 'Informe a data de chegada.';
  if (!d.dataCarregamento) erros.dataCarregamento = 'Informe a data de carregamento.';
  else if (d.data && d.dataCarregamento > d.data) erros.dataCarregamento = 'A data de carregamento não pode ser depois da chegada.';
  if (!d.numeroDocumento.trim()) erros.numeroDocumento = 'Informe a nota fiscal.';
  else if (!NF_REGEX.test(d.numeroDocumento.trim())) erros.numeroDocumento = MSG_NF_INVALIDA;
  if (!d.origem.trim()) erros.origem = 'Informe a origem do material.';
  // Nenhuma placa é individualmente obrigatória — a regra é "pelo menos uma das três".
  if (!d.placaCavalo && !d.placaCarreta && !d.placaCarreta2) {
    erros.placaCavalo = MSG_PELO_MENOS_UMA_PLACA;
  } else {
    if (d.placaCavalo && !PLACA_REGEX.test(d.placaCavalo)) erros.placaCavalo = MSG_PLACA_INVALIDA;
    if (d.placaCarreta && !PLACA_REGEX.test(d.placaCarreta)) erros.placaCarreta = MSG_PLACA_INVALIDA;
    if (d.placaCarreta2 && !PLACA_REGEX.test(d.placaCarreta2)) erros.placaCarreta2 = MSG_PLACA_INVALIDA;
  }
  if (d.responsavelPatio.trim().length < 3) erros.responsavelPatio = 'Informe quem está preenchendo.';
  return erros;
}

export interface ChegadaPrefill {
  id: string;
  origem: string;
  placaCavalo: string;
  placaCarreta: string;
  transportadora: string;
  /** Recado da Portaria (mostrado pela página, não entra no formulário). */
  observacao?: string;
}

/** Traduz o primeiro erro do Zod em frase para o Pátio, dizendo qual grupo corrigir. */
function descreverErroValidacao(
  issue: { message: string; path: PropertyKey[] } | undefined,
  totalGrupos: number,
): string {
  if (!issue) return 'Dados inválidos. Revise os campos e tente novamente.';
  const [raiz, indiceGrupo] = issue.path;
  if (raiz === 'grupos' && typeof indiceGrupo === 'number') {
    const sufixo = totalGrupos > 1 ? ` (grupo ${indiceGrupo + 1})` : '';
    return `${issue.message}${sufixo}`;
  }
  return issue.message;
}

const NOME_ETAPA = ['Caminhão', 'Materiais', 'Medidas', 'Conferir'];

export function RecebimentoWizard({
  fatoresCadastrados,
  chegada = null,
  locais = [],
  paresSubEstacao = {},
}: {
  fatoresCadastrados: Partial<Record<string, number>>;
  chegada?: ChegadaPrefill | null;
  /** Cidades do cadastro de locais, para a origem. */
  locais?: string[];
  /** Sub → estações já usadas com ela, para sugerir a estação pelo km do papel. */
  paresSubEstacao?: Record<string, string[]>;
}) {
  const [clientId, setClientId] = useState(novoUuid);
  const [confirmadoId, setConfirmadoId] = useState<string | null>(null);
  // true até a leitura do rascunho no Dexie terminar — enquanto isso, o efeito
  // que GRAVA o rascunho fica pausado, para não sobrescrever um rascunho salvo
  // com o estado em branco do primeiro render.
  const [restaurando, setRestaurando] = useState(true);
  const [step, setStep] = useState(1);
  const [attemptStep1, setAttemptStep1] = useState(false);
  const [dataTocada, setDataTocada] = useState(false);
  // Data de hoje como valor exclusivamente do cliente: o snapshot de servidor é ''
  // e o do cliente é o dia no fuso do tablet. Calcular a data durante a renderização
  // faria servidor e cliente produzirem strings diferentes no MESMO input, e o React
  // descarta a árvore SSR inteira num mismatch de hidratação — apagando, junto, tudo
  // que o operador já tivesse digitado antes de a hidratação terminar.
  const hoje = useSyncExternalStore(semInscricao, dataDeHojeLocal, () => '');
  // `data` vazio na raiz significa "ainda não escolhida"; nesse caso o wizard exibe e
  // usa `hoje`. Depois que o operador mexe no campo, o valor dele manda — inclusive
  // se ele limpar o campo (a validação então cobra a data, como antes).
  const [dadosBrutos, setDados] = useState<Dados>({
    data: '',
    dataCarregamento: '',
    numeroDocumento: '',
    origem: '',
    placaCavalo: '',
    placaCarreta: '',
    placaCarreta2: '',
    transportadora: '',
    responsavelPatio: '',
    observacao: '',
  });
  const [mostrarCarreta2, setMostrarCarreta2] = useState(false);
  const [grupos, setGrupos] = useState<GrupoLocal[]>([]);
  const [activeGrupoId, setActiveGrupoId] = useState<string | null>(null);
  // Jacaré: 4 medidas (m) formam uma peça. Sempre SC3 de peso; conta 1 unidade.
  const [medidasJacare, setMedidasJacare] = useState<string[]>(['', '', '', '']);
  const [draft, setDraft] = useState({
    quantidade: '1',
    comprimento: '',
    sc: '' as ClassificacaoSC | '',
    scManual: false,
    erro: '',
  });
  const [modoDraft, setModoDraft] = useState<ModoMedicao>('INDIVIDUAL');
  const [enviando, setEnviando] = useState(false);
  const [erroFinal, setErroFinal] = useState('');
  // Faixa de "lançamento retomado": só aparece quando o rascunho trouxe trabalho já feito.
  const [retomado, setRetomado] = useState('');
  const campoComprimento = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ativo = true;
    lerRascunhoRecebimento().then((registro) => {
      if (!ativo) return;
      // Um rascunho só vale para a mesma chegada (ou para nenhuma): outro caminhão começa limpo.
      const mesmaOrigem = registro && ehRascunhoValido(registro.rascunho) && (registro.rascunho.chegadaId ?? null) === (chegada?.id ?? null);
      if (registro && ehRascunhoValido(registro.rascunho) && mesmaOrigem) {
        const r = registro.rascunho;
        setClientId(registro.clientId);
        setStep(r.step);
        setDados({ ...r.dadosBrutos, dataCarregamento: r.dadosBrutos.dataCarregamento ?? '' });
        setDataTocada(r.dataTocada);
        setGrupos(r.grupos);
        setActiveGrupoId(r.activeGrupoId);
        const medidas = r.grupos.reduce((acc, g) => acc + g.medicoes.length, 0);
        if (medidas > 0 || r.grupos.length > 0) {
          setRetomado(
            `Você estava na etapa ${r.step} com ${r.grupos.length} ${r.grupos.length === 1 ? 'grupo' : 'grupos'} e ${medidas} ${medidas === 1 ? 'medida' : 'medidas'}.`,
          );
        }
      } else if (chegada) {
        // Dados que a Portaria já preencheu: entram nos campos, o Pátio só confere e completa.
        setDados((d) => ({
          ...d,
          origem: chegada.origem,
          placaCavalo: chegada.placaCavalo,
          placaCarreta: chegada.placaCarreta,
          transportadora: chegada.transportadora,
        }));
      }
      setRestaurando(false);
    });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (restaurando) return;
    void salvarRascunhoRecebimento(clientId, {
      clientId,
      chegadaId: chegada?.id,
      step,
      dadosBrutos,
      dataTocada,
      grupos,
      activeGrupoId,
    });
  }, [restaurando, clientId, chegada?.id, step, dadosBrutos, dataTocada, grupos, activeGrupoId]);

  const voltarEtapa = useCallback((n: number) => setStep(n), []);
  useVoltarEtapa(step, voltarEtapa);

  const dados = useMemo<Dados>(
    () => (dataTocada ? dadosBrutos : { ...dadosBrutos, data: dadosBrutos.data || hoje }),
    [dadosBrutos, dataTocada, hoje],
  );

  const errosDados = attemptStep1 ? validarDados(dados) : {};
  const grupoAtivo = grupos.find((g) => g.clientId === activeGrupoId) ?? null;

  const temSucataPendente = grupos.some((g) => g.tipoMaterial === 'SUCATA');
  const pesoNovoReemprego = useMemo(() => {
    return grupos
      .filter((g) => g.tipoMaterial !== 'SUCATA')
      .reduce((acc, g) => {
        const fator = fatoresCadastrados[g.perfil];
        if (fator == null) return acc;
        return acc + Math.round(metrosDoGrupo(g) * fator * 1000) / 1000;
      }, 0);
  }, [grupos, fatoresCadastrados]);
  const pesoSucataEstimado = useMemo(() => {
    return grupos
      .filter((g) => g.tipoMaterial === 'SUCATA')
      .reduce((acc, g) => {
        const fator = fatoresCadastrados[g.perfil];
        if (fator == null) return acc;
        return acc + Math.round(metrosDoGrupo(g) * fator * 1000) / 1000;
      }, 0);
  }, [grupos, fatoresCadastrados]);

  function irPara(n: number) {
    setStep(n);
  }

  /** Descarta o lançamento retomado e começa um novo, em branco. */
  function descartarRascunho() {
    void limparRascunhoRecebimento();
    setRetomado('');
    setGrupos([]);
    setActiveGrupoId(null);
    setStep(1);
    setDados({ data: '', dataCarregamento: '', numeroDocumento: '', origem: chegada?.origem ?? '', placaCavalo: chegada?.placaCavalo ?? '', placaCarreta: chegada?.placaCarreta ?? '', placaCarreta2: '', transportadora: chegada?.transportadora ?? '', responsavelPatio: '', observacao: '' });
    setDataTocada(false);
  }

  function proximoDeDados() {
    setAttemptStep1(true);
    const erros = validarDados(dados);
    const campos = Object.keys(erros);
    if (campos.length > 0) {
      // Num formulário longo o botão fica no rodapé e os erros acima, fora da tela:
      // leva a pessoa até o primeiro campo com problema em vez de só pintar o texto.
      const id = { dataCarregamento: 'f-data-carregamento', data: 'f-data', numeroDocumento: 'f-nf', origem: 'f-origem', placaCavalo: 'f-cavalo', placaCarreta: 'f-carreta', placaCarreta2: 'f-carreta2', responsavelPatio: 'f-resp' }[campos[0]];
      const alvo = id ? document.getElementById(id) : null;
      alvo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      (alvo as HTMLInputElement | null)?.focus({ preventScroll: true });
      return;
    }
    setStep(2);
  }

  function adicionarGrupo(perfil: string, tipoMaterial: TipoMaterial) {
    const g: GrupoLocal = { clientId: novoUuid(), perfil, tipoMaterial, medicoes: [] };
    setGrupos((prev) => [...prev, g]);
    setActiveGrupoId(g.clientId);
  }

  function atualizarGrupo(id: string, patch: Partial<GrupoLocal>) {
    setGrupos((prev) => prev.map((g) => (g.clientId === id ? { ...g, ...patch } : g)));
  }

  function removerGrupo(id: string) {
    setGrupos((prev) => prev.filter((g) => g.clientId !== id));
    if (activeGrupoId === id) setActiveGrupoId(null);
  }

  function abrirMedicoes(id: string) {
    setActiveGrupoId(id);
    setDraft({ quantidade: '1', comprimento: '', sc: '', scManual: false, erro: '' });
    setStep(3);
  }

  function adicionarJacare() {
    if (!grupoAtivo) return;
    const valores: number[] = [];
    for (const texto of medidasJacare) {
      const r = parseComprimento(texto);
      if (r.erro || r.valor == null) {
        setDraft((d) => ({ ...d, erro: 'Preencha as 4 medidas do jacaré, por exemplo 9,80.' }));
        return;
      }
      valores.push(r.valor);
    }
    const total = Math.round(valores.reduce((a, b) => a + b, 0) * 100) / 100;
    const medicao: MedicaoLocal = {
      clientId: novoUuid(),
      modo: 'INDIVIDUAL',
      quantidade: 1,
      comprimento: total,
      classificacaoSC: 'JACARE',
    };
    atualizarGrupo(grupoAtivo.clientId, { medicoes: [...grupoAtivo.medicoes, medicao] });
    setMedidasJacare(['', '', '', '']);
    setDraft({ quantidade: '1', comprimento: '', sc: '', scManual: false, erro: '' });
  }

  function adicionarMedicao() {
    if (!grupoAtivo) return;
    if (grupoAtivo.tipoMaterial === 'SUCATA' && draft.sc === 'JACARE') return adicionarJacare();
    const r = parseComprimento(draft.comprimento);
    if (r.erro || r.valor == null) {
      setDraft((d) => ({ ...d, erro: r.erro ?? '' }));
      return;
    }
    if (grupoAtivo.tipoMaterial === 'REEMPREGO' && !validarReemprego(r.valor)) {
      setDraft((d) => ({ ...d, erro: 'Informe um comprimento maior que zero.' }));
      return;
    }
    if (grupoAtivo.tipoMaterial === 'SUCATA' && !draft.sc) {
      setDraft((d) => ({ ...d, erro: 'Selecione a classificação SC1, SC2, SC3 ou Jacaré.' }));
      return;
    }
    const quantidade = modoDraft === 'QTD_COMPRIMENTO' ? Math.max(1, Number(draft.quantidade) || 1) : 1;
    const medicao: MedicaoLocal = {
      clientId: novoUuid(),
      modo: modoDraft,
      quantidade,
      comprimento: r.valor,
      classificacaoSC: grupoAtivo.tipoMaterial === 'SUCATA' ? (draft.sc as ClassificacaoSC) : undefined,
    };
    atualizarGrupo(grupoAtivo.clientId, { medicoes: [...grupoAtivo.medicoes, medicao] });
    setDraft({ quantidade: '1', comprimento: '', sc: '', scManual: false, erro: '' });
    // Medição em série: o foco volta sozinho para o comprimento, sem um toque a mais por barra.
    campoComprimento.current?.focus();
  }

  function removerMedicao(grupoId: string, medicaoClientId: string) {
    setGrupos((prev) =>
      prev.map((g) =>
        g.clientId === grupoId ? { ...g, medicoes: g.medicoes.filter((m) => m.clientId !== medicaoClientId) } : g,
      ),
    );
  }

  const grupoIncompleto = (g: GrupoLocal) =>
    g.medicoes.length === 0 ||
    (g.tipoMaterial === 'REEMPREGO' && !g.classificacao) ||
    (pedeUicGb(g.perfil, g.tipoMaterial, g.classificacao) && g.perfil === 'TR60') ||
    (g.tipoMaterial === 'NOVO' && !g.marca) ||
    (g.tipoMaterial === 'NOVO' && g.marca === 'OUTROS' && !g.fabricanteOutro?.trim());

  async function finalizar() {
    setErroFinal('');
    setEnviando(true);
    const payload = {
      clientId,
      chegadaId: chegada?.id,
      dados: {
        ...dados,
        placaCavalo: dados.placaCavalo || undefined,
        placaCarreta: dados.placaCarreta || undefined,
        placaCarreta2: dados.placaCarreta2 || undefined,
        transportadora: dados.transportadora || undefined,
        observacao: dados.observacao || undefined,
        subTrecho: dados.subTrecho?.trim() || undefined,
        kmInicial: dados.kmInicial?.trim() || undefined,
        kmFinal: dados.kmFinal?.trim() || undefined,
        estacao: dados.estacao?.trim() || undefined,
      },
      grupos: grupos.map((g) => ({
        clientId: g.clientId,
        perfil: perfilDoGrupo(g.perfil, g.tipoMaterial, g.classificacao),
        tipoMaterial: g.tipoMaterial,
        ...(g.tipoMaterial === 'REEMPREGO' ? { classificacao: g.classificacao } : {}),
        ...(g.tipoMaterial === 'NOVO'
          ? {
              ...(g.marca ? { marca: g.marca } : {}),
              ...(g.marca === 'OUTROS' ? { fabricanteOutro: g.fabricanteOutro || undefined } : {}),
            }
          : {}),
        medicoes: g.medicoes.map((m) => ({
          clientId: m.clientId,
          modo: m.modo,
          quantidade: m.quantidade,
          comprimento: m.comprimento,
          ...(g.tipoMaterial === 'SUCATA' ? { classificacaoSC: m.classificacaoSC } : {}),
        })),
      })),
    };

    // Portão de validação local, ANTES de qualquer escrita no Dexie — roda mesmo
    // offline (é só Zod, sem rede). Sem isso, um payload malformado seria salvo,
    // navegado como se fosse sucesso, e só apareceria depois como ERRO não recuperável
    // (reenviar o mesmo payload inválido para /api/sync falharia do mesmo jeito).
    const parsed = recebimentoCaminhaoSchema.safeParse(payload);
    if (!parsed.success) {
      setEnviando(false);
      setErroFinal(descreverErroValidacao(parsed.error.issues[0], payload.grupos.length));
      return;
    }

    try {
      // Gravação local (IndexedDB via Dexie) — sempre sucede, mesmo offline. É o
      // único caminho de escrita: não há mais uma Server Action síncrona separada.
      await salvarRecebimentoLocal(parsed.data);
    } catch {
      setEnviando(false);
      setErroFinal('Não foi possível salvar a descarga neste dispositivo. Tente novamente.');
      return;
    }

    // Rascunho cumpriu seu papel — o recebimento já está na tabela definitiva
    // (`recebimentos`). Limpar agora evita que o PRÓXIMO caminhão abra o wizard
    // e encontre, por engano, os dados do caminhão que acabou de ser salvo.
    // Best-effort: o recebimento já foi salvo com sucesso acima — uma falha ao
    // limpar o rascunho não pode impedir a navegação para a confirmação.
    try {
      await limparRascunhoRecebimento();
    } catch {
      // Ignorado de propósito — o recebimento já está salvo localmente. Uma falha
      // ao limpar o rascunho (e.g., Dexie error) é apenas um problema cosmético.
    }

    // Tentativa de sincronização best-effort: não bloqueia a navegação esperando a
    // rede. Se falhar (ou estiver offline), o registro já está salvo localmente e a
    // página de confirmação mostra o status; uma nova tentativa acontece depois
    // (retry manual na página, ou o indicador de sincronização de vida longa da Task 7).
    void sincronizarPendentes().catch(() => {});

    setEnviando(false);
    // Confirmação na própria tela (sem trocar de rota): assim funciona sem internet.
    setConfirmadoId(parsed.data.clientId);
    window.scrollTo(0, 0);
  }

  if (confirmadoId) return <ConfirmacaoRecebimento clientId={confirmadoId} />;

  return (
    <main className="patio-tela mx-auto max-w-xl lg:max-w-none p-6">
      <h1 className="font-condensed text-xl font-bold uppercase tracking-wide text-ink">Nova descarga — Caminhão</h1>
      {chegada && (
        <p className="mt-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-ink">
          Dados vindos da Portaria{chegada.placaCarreta || chegada.placaCavalo ? ` (placa ${chegada.placaCarreta || chegada.placaCavalo})` : ''}. Confira e corrija se precisar.
        </p>
      )}
      <div className="mb-6 mt-3">
        <ProgressoEtapas etapa={step} total={4} rotulo={NOME_ETAPA[step - 1]} />
      </div>
      {retomado && <AvisoRascunho resumo={retomado} aoDescartar={descartarRascunho} />}

      {step === 1 && (
        <section className="space-y-4">
          <div className="field">
            <label htmlFor="f-data-carregamento">Data de carregamento *</label>
            <input
              id="f-data-carregamento"
              aria-invalid={Boolean(errosDados.dataCarregamento)}
              type="date"
              className="h-11"
              value={dados.dataCarregamento}
              onChange={(e) => setDados({ ...dados, dataCarregamento: e.target.value })}
            />
            {errosDados.dataCarregamento && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.dataCarregamento}</p>}
          </div>
          <div className="field">
            <label htmlFor="f-data">Data de chegada *</label>
            <input
              id="f-data"
              aria-invalid={Boolean(errosDados.data)}
              type="date"
              className="h-11"
              value={dados.data}
              onChange={(e) => {
                setDataTocada(true);
                setDados({ ...dados, data: e.target.value });
              }}
            />
            {errosDados.data && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.data}</p>}
          </div>
          <div className="field">
            <label htmlFor="f-nf">Nota fiscal *</label>
            <input
              id="f-nf"
              aria-invalid={Boolean(errosDados.numeroDocumento)}
              inputMode="numeric"
              placeholder="Ex.: 123456 ou 087781-1"
              className="h-11"
              value={dados.numeroDocumento}
              onChange={(e) => setDados({ ...dados, numeroDocumento: formatarNF(e.target.value) })}
            />
            {errosDados.numeroDocumento && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.numeroDocumento}</p>}
          </div>
          <div className="field">
            <CampoLocal id="f-origem" rotulo="Origem" required locais={locais} value={dados.origem} onChange={(x) => setDados({ ...dados, origem: x.toLocaleUpperCase('pt-BR') })} />
            {errosDados.origem && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.origem}</p>}
          </div>
          <OrigemDoPapel
            valor={{ subTrecho: dados.subTrecho ?? '', kmInicial: dados.kmInicial ?? '', kmFinal: dados.kmFinal ?? '', estacao: dados.estacao ?? '' }}
            origem={dados.origem}
            pares={paresSubEstacao}
            onChange={(p) => setDados({ ...dados, ...p })}
          />
          <p className="text-sm text-ink-dim">Transporte: Caminhão (único suportado nesta etapa)</p>

          <div className="rounded-lg border-2 p-3" style={{ borderColor: 'var(--b1)', background: 'color-mix(in srgb, var(--b0) 40%, transparent)' }}>
            <p className="text-sm font-semibold text-primary">Placas * — informe ao menos uma</p>
            <p className="text-sm text-ink-dim">A placa da carreta é a informação mais usada na operação.</p>
            {errosDados.placaCavalo === MSG_PELO_MENOS_UMA_PLACA && (
              <p className="mt-1 text-sm text-bad">{errosDados.placaCavalo}</p>
            )}

            <div className="field mt-2">
              <label htmlFor="f-carreta">1ª carreta</label>
              <input
                id="f-carreta"
                aria-invalid={Boolean(errosDados.placaCarreta)}
                maxLength={7}
                className="h-12 text-lg font-semibold uppercase"
                placeholder="ABC1D23 ou ABC1234"
                autoCapitalize="characters"
                value={dados.placaCarreta}
                onChange={(e) => setDados({ ...dados, placaCarreta: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) })}
              />
              {errosDados.placaCarreta && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.placaCarreta}</p>}
            </div>

            {mostrarCarreta2 ? (
              <div className="field mt-2">
                <label htmlFor="f-carreta2">2ª carreta (opcional)</label>
                <input
                  id="f-carreta2"
                aria-invalid={Boolean(errosDados.placaCarreta2)}
                  maxLength={7}
                  className="h-12 text-lg font-semibold uppercase"
                  placeholder="ABC1D23 ou ABC1234"
                  autoCapitalize="characters"
                  value={dados.placaCarreta2}
                  onChange={(e) => setDados({ ...dados, placaCarreta2: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) })}
                />
                {errosDados.placaCarreta2 && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.placaCarreta2}</p>}
              </div>
            ) : (
              <button type="button" className="btn btn-ghost mt-2 h-11" onClick={() => setMostrarCarreta2(true)}>
                + Adicionar segunda carreta
              </button>
            )}

            <div className="field mt-3">
              <label htmlFor="f-cavalo">Placa do cavalo</label>
              <input
                id="f-cavalo"
                aria-invalid={Boolean(errosDados.placaCavalo)}
                maxLength={7}
                className="h-12 uppercase"
                placeholder="ABC1D23 ou ABC1234"
                autoCapitalize="characters"
                value={dados.placaCavalo}
                onChange={(e) => setDados({ ...dados, placaCavalo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) })}
              />
              {errosDados.placaCavalo && errosDados.placaCavalo !== MSG_PELO_MENOS_UMA_PLACA && (
                <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.placaCavalo}</p>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="f-transportadora">Transportadora (opcional)</label>
            <input
              id="f-transportadora"
              className="h-12 uppercase"
              placeholder="Nome da empresa, não o veículo"
              autoComplete="off"
              value={dados.transportadora}
              onChange={(e) => setDados({ ...dados, transportadora: e.target.value.toLocaleUpperCase('pt-BR') })}
            />
          </div>
          <div className="field">
            <label htmlFor="f-resp">Responsável pelo preenchimento *</label>
            <input id="f-resp"
              aria-invalid={Boolean(errosDados.responsavelPatio)} className="h-11" value={dados.responsavelPatio} onChange={(e) => setDados({ ...dados, responsavelPatio: e.target.value })} />
            {errosDados.responsavelPatio && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{errosDados.responsavelPatio}</p>}
          </div>
          <div className="field">
          <label htmlFor="f-obs">Observação (opcional)</label>
          <textarea id="f-obs" rows={3} maxLength={500} className="min-h-[5rem] w-full" placeholder="Algo que o Administrativo precisa saber (avaria, falta de material, aviso...)" value={dados.observacao ?? ''} onChange={(e) => setDados({ ...dados, observacao: e.target.value })} />
        </div>
          <button className="btn btn-primary btn-lg h-12" onClick={proximoDeDados}>
            Próximo
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-4 etapa-sem-abas">
          <h2 className="card-title !mb-0">Grupos</h2>
          {grupos.map((g, i) => (
            <div key={g.clientId} className="grupo-card !mb-0 p-3">
              <div className="flex items-center justify-between">
                <span className="grupo-title">
                  Grupo {i + 1} — {rotuloPerfil(g.perfil)} — {g.tipoMaterial}
                </span>
                <button type="button" className="btn btn-ghost h-11 px-4 text-bad" onClick={() => removerGrupo(g.clientId)}>
                  Excluir
                </button>
              </div>
              {g.tipoMaterial === 'REEMPREGO' && (
                <div className="field mt-2">
                  <label>Classificação</label>
                  <select
                    aria-label={`Classificação do Grupo ${grupos.indexOf(g) + 1}`}
                    className="h-10"
                    value={g.classificacao ?? ''}
                    onChange={(e) => {
                      const classificacao = e.target.value as 'G1' | 'G2' | 'G3';
                      atualizarGrupo(g.clientId, { classificacao, perfil: perfilDoGrupo(g.perfil, g.tipoMaterial, classificacao) });
                    }}
                  >
                    <option value="" disabled>
                      Escolha
                    </option>
                    {CLASSIFICACOES_REEMPREGO.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}
              {pedeUicGb(g.perfil, g.tipoMaterial, g.classificacao) && (
                <EscolhaUicGb perfil={g.perfil} onEscolher={(perfil) => atualizarGrupo(g.clientId, { perfil })} />
              )}
              {g.tipoMaterial === 'NOVO' && (
                <div className="mt-2 space-y-2">
                  <div className="field">
                    <label>Marca *</label>
                    <select
                      aria-label={`Marca do Grupo ${grupos.indexOf(g) + 1}`}
                      className="h-10"
                      value={g.marca ?? ''}
                      onChange={(e) => {
                        const marca = (e.target.value || undefined) as Marca | undefined;
                        atualizarGrupo(g.clientId, {
                          marca,
                          fabricanteOutro: marca === 'OUTROS' ? g.fabricanteOutro : undefined,
                        });
                      }}
                    >
                      <option value="" disabled>
                        Selecione
                      </option>
                      {MARCAS.map((m) => (
                        <option key={m} value={m}>
                          {m === 'OUTROS' ? 'Outros' : MARCA_LABEL[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  {g.marca === 'OUTROS' && (
                    <div className="field">
                      <label>Qual fabricante?</label>
                      <input
                        aria-label={`Fabricante (outros) do Grupo ${grupos.indexOf(g) + 1}`}
                        className="h-10"
                        value={g.fabricanteOutro ?? ''}
                        onChange={(e) => atualizarGrupo(g.clientId, { fabricanteOutro: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              )}
              <p className="mt-2 text-sm text-ink-muted">
                {g.medicoes.length === 0
                  ? 'Nenhuma medição adicionada'
                  : `${pecasDoGrupo(g.medicoes)} ${pecasDoGrupo(g.medicoes) === 1 ? 'barra' : 'barras'} · ${fmtMetros(metrosDoGrupo(g))}`}
              </p>
              <button className="btn btn-secondary btn-sm mt-2" onClick={() => abrirMedicoes(g.clientId)}>
                {g.medicoes.length ? 'Medir' : 'Lançar medidas'}
              </button>
            </div>
          ))}

          <div className="card">
            <NovoGrupoForm onAdd={adicionarGrupo} />
          </div>

          {grupos.length === 0 && <p className="text-sm text-ink-muted">Escolha o perfil e o tipo de material para adicionar o primeiro grupo.</p>}
          {grupos.length > 0 && grupos.some((g) => g.medicoes.length === 0) && (
            <p className="text-sm text-warn">Todo grupo precisa de pelo menos uma medida antes de conferir.</p>
          )}
          <div className="flex gap-3">
            <button className="btn btn-secondary h-12 flex-1" onClick={() => irPara(1)}>
              Voltar
            </button>
            <button
              className="btn btn-primary h-12 flex-1"
              disabled={grupos.length === 0 || grupos.some((g) => g.medicoes.length === 0)}
              onClick={() => irPara(4)}
            >
              Ver resumo
            </button>
          </div>
        </section>
      )}

      {step === 3 && grupoAtivo && (
        <section className="space-y-4 etapa-sem-abas">
          <button className="back-link" onClick={() => irPara(2)}>
            ← Voltar aos grupos
          </button>
          <h2 className="card-title !mb-0">
            {rotuloPerfil(grupoAtivo.perfil)} — {grupoAtivo.tipoMaterial}
          </h2>

          <div className="flex gap-2">
            <button className={`btn h-10 flex-1 ${modoDraft === 'INDIVIDUAL' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setModoDraft('INDIVIDUAL')}>
              Individual
            </button>
            <button
              className={`btn h-10 flex-1 ${modoDraft === 'QTD_COMPRIMENTO' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setModoDraft('QTD_COMPRIMENTO')}
            >
              Quantidade × comprimento
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {modoDraft === 'QTD_COMPRIMENTO' && (
              <div className="field w-28 shrink-0">
                <label htmlFor="f-qtd">Barras</label>
              <input
                id="f-qtd"
                className="h-11 w-full"
                inputMode="numeric"
                value={draft.quantidade}
                onChange={(e) => setDraft({ ...draft, quantidade: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    adicionarMedicao();
                  }
                }}
              />
              </div>
            )}
            {!(grupoAtivo.tipoMaterial === 'SUCATA' && draft.sc === 'JACARE') && (
            <div className="field flex-1 min-w-[180px]">
              <label htmlFor="f-comprimento">Comprimento (m)</label>
            <input
              id="f-comprimento"
              ref={campoComprimento}
              className="h-11 w-full"
              placeholder="ex.: 9,80"
              inputMode="numeric"
              value={draft.comprimento}
              onChange={(e) => {
                const texto = formatarComprimento(e.target.value);
                // Sugere a classificação SC pelo comprimento (Bloco 2.1) — só enquanto o
                // Pátio não tiver trocado manualmente o select para este lançamento.
                const r = parseComprimento(texto);
                const sugestao = !draft.scManual && r.valor != null ? classificarSC(r.valor) : draft.sc;
                setDraft({ ...draft, comprimento: texto, sc: sugestao, erro: '' });
              }}
              onKeyDown={(e) => {
                // Enter envia a medida direto — evita ter que tirar a mão do
                // teclado numérico (celular ou PC) para tocar em "Adicionar".
                if (e.key === 'Enter') {
                  e.preventDefault();
                  adicionarMedicao();
                }
              }}
            />
            {grupoAtivo.tipoMaterial === 'REEMPREGO' && (
              <p className="hint">Reemprego aceita qualquer comprimento.</p>
            )}
            </div>
            )}
            {grupoAtivo.tipoMaterial === 'SUCATA' && draft.sc === 'JACARE' && (
              <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
                {medidasJacare.map((valor, i) => (
                  <input
                    key={i}
                    aria-label={`Medida ${i + 1} do jacaré`}
                    className="h-11"
                    placeholder={`Medida ${i + 1} (m)`}
                    inputMode="numeric"
                    value={valor}
                    onChange={(e) => {
                      const texto = formatarComprimento(e.target.value);
                      setMedidasJacare((atual) => atual.map((x, j) => (j === i ? texto : x)));
                      setDraft((d) => ({ ...d, erro: '' }));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        adicionarMedicao();
                      }
                    }}
                  />
                ))}
              </div>
            )}
            {grupoAtivo.tipoMaterial === 'SUCATA' && (
              <div className="field min-w-[200px] flex-1">
                <label htmlFor="f-sc">Classificação</label>
                <select
                  id="f-sc"
                  className="h-11 w-full"
                  value={draft.sc}
                  onChange={(e) => setDraft({ ...draft, sc: e.target.value as ClassificacaoSC, scManual: true })}
                >
                  <option value="" disabled>
                    Selecione a classificação
                  </option>
                  {CLASSIFICACOES_SC_MEDIDAS.map((sc) => (
                    <option key={sc} value={sc}>{FAIXA_SC[sc] ?? sc}</option>
                  ))}
                </select>
                <p className="hint">{draft.scManual ? 'Escolhida por você.' : 'Sugerida pelo comprimento; dá para trocar.'}</p>
              </div>
            )}
          </div>
          <button className="btn btn-primary h-11 w-full" onClick={adicionarMedicao}>
            Adicionar
          </button>
          {draft.erro && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{draft.erro}</p>}

          <div className="grupo-card !mb-0">
            {grupoAtivo.medicoes.map((m, i) => (
              <div key={m.clientId} className="medicao-row px-3">
                <span>
                  {m.classificacaoSC === 'JACARE'
                    ? `Jacaré (4 medidas) · ${fmtMetros(m.comprimento)} · 1 unidade`
                    : `${m.quantidade} ${m.quantidade === 1 ? 'barra' : 'barras'} de ${fmtMetros(m.comprimento)}`}
                  {m.classificacaoSC && m.classificacaoSC !== 'JACARE' ? ` — ${m.classificacaoSC}` : ''}
                </span>
                <button className="text-bad" aria-label={`Remover a medida ${i + 1}`} onClick={() => removerMedicao(grupoAtivo.clientId, m.clientId)}>
                  {ICONE_LIXEIRA_PATIO(18)}
                  Remover
                </button>
              </div>
            ))}
            {grupoAtivo.medicoes.length === 0 && <p className="px-3 py-4 text-sm text-ink-dim">Nenhuma medida ainda.</p>}
          </div>

          <div className="card flex items-center justify-between !mb-0">
            <span className="text-ink-muted">Total do grupo</span>
            <b className="text-xl text-ink">{fmtMetros(metrosDoGrupo(grupoAtivo))}</b>
          </div>
          <button className="btn btn-primary btn-lg h-12 w-full" onClick={() => irPara(2)}>
            Concluir grupo
          </button>
        </section>
      )}

      {step === 4 && (
        <section className="space-y-4">
          <h2 className="card-title !mb-0">Resumo</h2>
          <div className="card text-sm">
            <p>Data: {dataBr(dados.data)}</p>
            <p>NF: {dados.numeroDocumento || '—'}</p>
            <p>Origem: {dados.origem || '—'}</p>
            {(dados.subTrecho || dados.kmInicial || dados.estacao) && (
              <p>
                Papel da carga: {[dados.subTrecho && `Sub ${dados.subTrecho}`, dados.kmInicial && `km ${[dados.kmInicial, dados.kmFinal].filter(Boolean).join(' a ')}`, dados.estacao && [dados.estacao, nomesDoLocal(dados.estacao)].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}
              </p>
            )}
            <p>
              Carreta(s): {[dados.placaCarreta, dados.placaCarreta2].filter(Boolean).join(' / ') || '—'}
            </p>
            <p>Cavalo: {dados.placaCavalo || '—'}</p>
            <p>Transportadora: {dados.transportadora || '—'}</p>
            <p>Responsável: {dados.responsavelPatio}</p>
            {dados.observacao && <p>Observação: {dados.observacao}</p>}
          </div>

          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Tipo</th>
                  <th className="text-right">Metros</th>
                  <th className="text-right">Peso</th>
                </tr>
              </thead>
              <tbody>
                {grupos.map((g, i) => {
                  const fator = fatoresCadastrados[g.perfil];
                  const metros = metrosDoGrupo(g);
                  const peso = fator != null ? Math.round(metros * fator * 1000) / 1000 : null;
                  return (
                    <tr key={g.clientId}>
                      <td>
                        Grupo {i + 1} ({rotuloPerfil(g.perfil)})
                      </td>
                      <td>{g.tipoMaterial}</td>
                      <td className="text-right font-mono">{fmtMetros(metros)}</td>
                      <td className="text-right font-mono">
                        {peso == null ? (
                          'Fator não cadastrado'
                        ) : g.tipoMaterial === 'SUCATA' ? (
                          <>
                            {fmtToneladas(peso)} <span className="text-xs text-warn">(estimado)</span>
                          </>
                        ) : (
                          fmtToneladas(peso)
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="resumo-bar !justify-end text-right">
            <div>
              <p className="stat-label">Peso total</p>
              <p className="stat-value">{fmtToneladas(pesoNovoReemprego + pesoSucataEstimado)}</p>
              {temSucataPendente && (
                <p className="mt-1 text-sm text-warn">
                  Inclui {fmtToneladas(pesoSucataEstimado)} de sucata, estimado pelo comprimento. O Administrativo confirma na pesagem.
                </p>
              )}
            </div>
          </div>

          {erroFinal && <p className="erro-campo" role="alert"><IconeAlerta size={18} aria-hidden="true" />{erroFinal}</p>}

          <div className="flex gap-3">
            <button className="btn btn-secondary h-12 flex-1" onClick={() => irPara(2)}>
              Voltar
            </button>
            <button
              className="btn btn-primary h-12 flex-1"
              disabled={enviando || grupos.length === 0 || grupos.some(grupoIncompleto)}
              onClick={finalizar}
            >
              {enviando ? 'Salvando...' : 'Finalizar e salvar'}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

function NovoGrupoForm({ onAdd }: { onAdd: (perfil: string, tipoMaterial: TipoMaterial) => void }) {
  const [perfil, setPerfil] = useState('');
  const [tipoMaterial, setTipoMaterial] = useState<TipoMaterial>('NOVO');

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="field">
        <label>Perfil</label>
        <select aria-label="Perfil do novo grupo" className="h-10" value={perfil} onChange={(e) => setPerfil(e.target.value)}>
          <option value="" disabled>
            Selecione o perfil
          </option>
          {PERFIS_ESCOLHA_PATIO.map((p) => (
            <option key={p} value={p}>
              {rotuloPerfil(p)}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Tipo de material</label>
        <select
          aria-label="Tipo de material do novo grupo"
          className="h-10"
          value={tipoMaterial}
          onChange={(e) => setTipoMaterial(e.target.value as TipoMaterial)}
        >
          <option value="NOVO">NOVO</option>
          <option value="REEMPREGO">REEMPREGO</option>
          <option value="SUCATA">SUCATA</option>
        </select>
      </div>
      <button
        className="btn btn-primary h-10"
        disabled={!perfil}
        onClick={() => {
          if (!perfil) return;
          onAdd(perfil, tipoMaterial);
          setPerfil('');
        }}
      >
        Adicionar grupo
      </button>
      {!perfil && <p className="hint w-full">Escolha o perfil para liberar o botão.</p>}
    </div>
  );
}
