/**
 * Versão gerencial de uma observação de campo (padrão aprovado em 23/12/2026): frase completa com o motivo concreto,
 * sem resumir demais, sem nome de quem fez e sem obviedades ("com segurança", "máquina ok"). Só regras de palavras, sem
 * IA externa: diz apenas o que está no texto. O trecho não reconhecido fica como foi escrito e a observação é marcada
 * para conferir. Quem corrige a frase à mão ensina o sistema (ver lib/services/aprendizado.ts).
 */
export interface FraseGerencial {
  /** null = nada no texto precisa aparecer no relatório. */
  frase: string | null;
  /** false = algum trecho ficou como foi escrito. */
  reconhecido: boolean;
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Mesma observação escrita com outra caixa, acento ou pontuação final conta como uma só. */
export function chaveObservacao(texto: string): string {
  return semAcento(texto).replace(/\s+/g, ' ').replace(/^[\s.;,*-]+|[\s.;,*-]+$/g, '').slice(0, 500);
}

type Parte =
  | { tipo: 'frase'; texto: string }
  /** Causa que completa "Atividades impactadas por ...". */
  | { tipo: 'causa'; texto: string }
  /** Falha que se junta com outra falha na mesma frase. */
  | { tipo: 'falha'; texto: string }
  | { tipo: 'tempo'; texto: string }
  /** O tempo já entrou numa frase. */
  | { tipo: 'tempoUsado'; texto: string }
  | { tipo: 'cru'; texto: string };

const frase = (texto: string): Parte => ({ tipo: 'frase', texto });
const causa = (texto: string): Parte => ({ tipo: 'causa', texto });
const falha = (texto: string): Parte => ({ tipo: 'falha', texto });

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lista = (l: string[]) => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);

/** Acertos de escrita que valem para qualquer trecho. */
function normalizar(t: string): string {
  return t
    .replace(/[*_✅❌⚠️🚨]/gu, ' ')
    .replace(/,?\s*(?:e\s+)?com\s+(?:toda\s+)?seguran[çc]a\b/gi, '')
    .replace(/\bem D\b(?!\s*\+)/g, '')
    .replace(/(^|\s)q(?=\s)/gi, '$1que')
    .replace(/\bpra\b/gi, 'para')
    .replace(/(\d)\s*(?:mts|mtrs|metros)\b/gi, '$1 m')
    .replace(/\bTLSs\b/gi, 'TLS')
    .replace(/(?:\b(em|no|na|para|p\/)\s+)?\b([DS])\s?\+\s?(\d)\b/gi, (_, prep: string | undefined, u: string, n: string) => {
      const q = Number(n);
      const dia = u.toUpperCase() === 'D';
      if (prep && /^p/i.test(prep)) return q === 1 ? (dia ? 'para o dia seguinte' : 'para a próxima semana') : `para daqui a ${q} ${dia ? 'dias' : 'semanas'}`;
      return q === 1 ? (dia ? 'no dia seguinte' : 'na próxima semana') : `em ${q} ${dia ? 'dias' : 'semanas'}`;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const RUIDO =
  /^(?:(?:maquina|caminhao|gerador|cw0\d|mc0?1)(?: de solda)?(?: e \w+)? ?,? ?ok\b.*|ok|meta ok|producao(?: esta)? ok|top|muito bom\b.*|parabens\b.*|ambos(?: abastecidos\b.*)?|(?:maquina|gerador|caminhao)(?: e \w+)? abastecid[oa]s?\b.*|diesel e agua|check ?-?list\b.*|etilometro\b.*|intervalo ?: ?[\dh:]+ (?:ate|as) .*|bo(?: enviado)?|envio d[oe] b\.?o\.?|obs(?:ervacao)?|.?dds\b.*|(?:turno|jornada) .*|km [\d+ ,a-z=]*|sem perca|festeja.*|lider\W+guimer|tr ?=.*|\(?tempo e motivo\)?.*|maquina operou normalmente|equipamento funcionando normal(?:mente)?)$/;

interface Duracao {
  texto: string;
  resto: string;
}
/** Tempo parado: "Parada de 1h", "1h para ...", "30 min de ...", "2h30min realizando ...". Horário do relógio não entra. */
function duracao(t: string): Duracao | null {
  const m = /^(?:parada|paralisa\w+|atraso)? ?(?:de )?(\d{1,2}) ?(h(?:oras?|rs?)?|min(?:utos?)?)(?![a-z]) ?(?:e )?(?:(\d{1,2}) ?(?:min(?:utos?)?|m\b)?)?(?: de atraso| de parada)?/i.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  const emMin = m[2].toLowerCase().startsWith('m');
  const extra = m[3] ? Number(m[3]) : 0;
  const texto = emMin ? `${n} minutos` : extra ? `${n}h${String(extra).padStart(2, '0')}` : `${n} hora${n === 1 ? '' : 's'}`;
  return { texto, resto: t.slice(m[0].length).replace(/^[\s,:.-]+/, '') };
}

const PECAS: [RegExp, string][] = [
  [/chicote/, 'no chicote de controle da máquina'],
  [/bra[çc]o de regulagem.*rebarbad|rebarbad.*bra[çc]o de regulagem/, 'no braço de regulagem da rebarbadora'],
  [/corrente.*rebarbad|rebarbad.*corrente/, 'na corrente da rebarbadora'],
  [/rebarbad/, 'na rebarbadora'],
  [/escovad/, 'na escovadora'],
  [/portico/, 'no pórtico'],
  [/compressor/, 'no compressor'],
  [/bomba de agua|bomba d.agua/, 'na bomba de água'],
  [/sensor(?:es)? de deslocamento/, 'no sensor de deslocamento'],
  [/cabecote/, 'no comando do cabeçote'],
  [/guindaste/, 'no controle do guindaste'],
  [/gerador/, 'no gerador'],
  [/kit(?: ferroviario)?\b/, 'no kit ferroviário'],
  [/retro ?escavad/, 'na retroescavadeira'],
  [/locomotiva/, 'na locomotiva'],
  [/comporta/, 'na comporta'],
  [/boleteira/, 'na boleteira'],
  [/colmar/, 'na Colmar'],
  [/kgt/, 'na KGT'],
  [/egp/, 'na EGP'],
  [/policorte/, 'na policorte'],
  [/schlatter|soldadora|maquina de solda|^maquina\b/, 'na máquina de solda'],
];
const pecaDe = (k: string) => PECAS.find(([r]) => r.test(k))?.[1] ?? null;

/** Um trecho (já sem o tempo) vira uma ou mais partes. null = não reconheceu. */
function ler(t: string, k: string): Parte[] | null {
  let m: RegExpExecArray | null;
  // Trecho comprido costuma juntar várias coisas: fica como foi escrito, para nada se perder.
  if (t.length > 130) return null;
  // Plano não vira fato realizado: só a descarga programada tem frase própria.
  if (/\b(?:amanha|vamos|vai|iremos|ira|sera|previsao|previst[oa]|programad[oa]|tentativa|aguardando)\b/.test(k) && !/descarg|manutencao (?:programada|semanal)/.test(k)) return null;
  const local = (re: RegExp) => re.exec(t)?.[1]?.replace(/[\s.,;]+$/, '') ?? null;

  // CCO e faixa.
  if (/(?:cco )?nao (?:liberou|concedeu|autorizou|deixou).*(?:faixa|via|boletim|intervalo)?|faixa (?:nao (?:liberada|concedida)|negada|cancelada)|^sem faixa|falta de faixa/.test(k)) {
    if (/boletim/.test(k)) return [causa('boletim não liberado pelo CCO')];
    const quem = /cco/.test(k) ? ' pelo CCO' : '';
    const porTrem = /fluxo|trem|trens/.test(k) ? ' devido ao fluxo de trens' : /chuv/.test(k) ? ' devido à chuva' : '';
    return [frase(`Faixa não liberada${quem}${porTrem}`)];
  }
  if (/(?:tir\w+|retir\w+).*\bda via\b.*(?:trem|trens)/.test(k)) {
    const quem = /cw0\d/i.exec(t)?.[0].toUpperCase() ?? 'Caminhão';
    return [frase(`${quem} retirado da via para passagem de trem`)];
  }
  // Geração que não aconteceu.
  if ((m = /nao (?:conseguimos|foi possivel) (?:gerar|recolher|puxar) trilhos?/.exec(k))) {
    const onde = local(/\bem ([A-ZÀ-Ú][\wÀ-ú ]+?)(?= devido| por |,|$)/);
    const porque = /chuv/.test(k) ? ` devido a ${/muita|intensa|forte/.test(k) ? 'chuva intensa' : 'chuva'}${/o dia (?:todo|inteiro)/.test(k) ? ' durante todo o dia' : ''}` : /trem|trens|fluxo/.test(k) ? ' devido ao fluxo de trens' : '';
    return [frase(`Sem geração de trilhos${onde ? ` em ${onde}` : ''}${porque}`)];
  }
  if (/soldas? anteriores (?:nao passaram|reprovad\w+).*gabarito/.test(k)) return [{ tipo: 'cru', texto: `devido a soldas anteriores reprovadas no ${t.slice(k.indexOf('gabarito')).trim()}` }];
  if (/(?:quebrad\w+|quebrou)/.test(k)) {
    const oque = t.replace(/\s*(?:est[áa] |foi )?(?:quebrad[oa]s?|quebrou).*$/i, '').replace(/^(?:o|a)\s+/i, '');
    if (/^prote[çc][ãa]o|^pe[çc]a|^roda|^roleta|^mangueira|^corrente|^mesa|^engrenagem/i.test(oque)) return [falha(`à quebra da ${oque.toLowerCase()}`)];
    const p = pecaDe(k);
    if (p) return [falha(`à quebra ${p}`)];
  }
  if (/(?:arrum|consert|repar|regul|troca d[eo]|soldar).*/.test(k) && /^(?:para )?(?:arrumar|consertar|reparar|regular)/.test(k)) {
    const p = pecaDe(k);
    if (p) return [causa(`reparo ${p}`)];
  }
  if (/vazamento/.test(k)) {
    const de = /vazamento de (ar|oleo|diesel|agua)/.exec(k)?.[1];
    const nome = de ? ` de ${{ ar: 'ar', oleo: 'óleo', diesel: 'diesel', agua: 'água' }[de]}` : '';
    const p = pecaDe(k);
    return [falha(`${/novamente|de novo|mais uma vez/.test(k) ? 'novo ' : ''}vazamento${nome}${p ? ` ${p}` : ''}`)];
  }
  if (/avari|defeito|\bpane\b|falha/.test(k)) {
    const p = pecaDe(k);
    if (p) return [falha(`avaria ${p}`)];
  }
  // Clima, trens e vandalismo: podem vir juntos no mesmo trecho.
  const causas: Parte[] = [];
  if (/chuv|alagament|temporal|choveu/.test(k)) {
    const tipo = /constante/.test(k) ? 'chuva constante' : /intensa|muita|forte/.test(k) ? 'chuva intensa' : 'chuva';
    const onde = /na regiao/.test(k) ? ' na região' : /no local/.test(k) ? ' no local' : (local(/\bem ([A-ZÀ-Ú][\wÀ-ú ]+)$/) ? ` em ${local(/\bem ([A-ZÀ-Ú][\wÀ-ú ]+)$/)}` : '');
    causas.push(causa(`${tipo}${onde}${/o dia (?:todo|inteiro)/.test(k) ? ' durante todo o dia' : ''}`));
  }
  if (/trem .{0,15}parado|parada de trem/.test(k)) causas.push(causa(`trem parado${/no local/.test(k) ? ' no local' : ''}`));
  else if (/fluxo|passagem d[eo]s? (?:\d+ )?tre|circulacao de trens/.test(k)) {
    const q = /passagem de (\d+) trens/.exec(k)?.[1];
    const onde = local(/\b(?:no p[áa]tio) ([A-Z]{3})\b/);
    causas.push(causa(q ? `passagem de ${q} trens` : `${/alto|intenso/.test(k) ? 'alto ' : ''}fluxo de trens${onde ? ` no pátio ${onde}` : ''}`));
  }
  if (/vandali/.test(k)) causas.push(causa(`vandalismo${/regiao da serra/.test(k) ? ' na região da serra' : /na regiao/.test(k) ? ' na região' : ''}`));
  else if (causas.length === 2 && /regiao da serra/.test(k)) causas.push(causa('condições da região da serra'));
  if (causas.length) {
    const extra: Parte[] = [];
    if ((m = /puxad[oa]s? (\d+) m(?: de barras?)?/.exec(k))) extra.push(frase(`Puxados ${m[1]} m de barra`));
    if (/solda.*reprovad|reprovad.*solda/.test(k)) extra.unshift(frase(/fechamento/.test(k) ? 'Solda de fechamento reprovada' : 'Solda reprovada'));
    return [...causas, ...extra];
  }
  // Produção.
  if ((m = /(?:descarreg\w+|descarga de) (\d+) ?(tls|barras?)/.exec(k) ?? /(\d+) ?(tls|barras?) descarregad/.exec(k))) {
    const q = Number(m[1]);
    const tls = m[2] === 'tls';
    const oque = `${q} ${tls ? 'TLS' : q === 1 ? 'barra' : 'barras'}`;
    if (/programad|previst/.test(k) && !/realizad|concluid/.test(k)) return [frase(`Descarga de ${oque} programada${/dia seguinte/.test(k) ? ' para o dia seguinte' : ''}`)];
    return [frase(`${oque} descarregad${tls ? 'o' : 'a'}${q === 1 ? '' : 's'}`)];
  }
  if ((m = /^carregad[oa] (amv|jacares?)\b/.exec(k))) {
    const onde = local(/\bem ([A-ZÀ-Ú][\wÀ-ú ]+)$/);
    return [frase(`${m[1] === 'amv' ? 'AMV carregado' : 'Jacarés carregados'}${onde ? ` em ${onde}` : ''}`)];
  }
  if ((m = /^puxad[oa]s? (\d+) m\b/.exec(k))) return [frase(`Puxados ${m[1]} m de barra`)];
  if ((m = /^cortes? (?:na linha|de soldas?)/.exec(k))) return [causa('cortes na linha')];
  if (/^(?:realizando )?cortes na linha/.test(k)) return [causa('cortes na linha')];
  if (/atendimento da mecanica|mecanica (?:atende|em atendimento)/.test(k)) return [frase('Houve atendimento da mecânica')];
  if (/barras? deixadas?.*pedido|deixad\w+.*(?:a|à) pedido/.test(k)) {
    const de = /moderniza/.test(k) ? ' da Modernização' : /\ba86\b/.test(k) ? ' do A86' : /fiscal/.test(k) ? ' da fiscalização' : /lider/.test(k) ? ' do líder' : '';
    return [frase(`Barras ${/cortadas/.test(k) ? 'cortadas e ' : ''}deixadas na via${de ? ` a pedido${de}` : ''}`)];
  }
  if (/^(?:realizad[oa]s? )?cortes?,? (?:e )?remontes?,? e carregamento/.test(k)) return [frase('Corte, remonte e carregamento realizados')];
  if (/^(?:realizad[oa]s? )?cortes? e remontes?/.test(k)) return [frase('Corte e remonte realizados')];
  if (/^nao (?:houve )?recolhimento|^sem recolhimento|^nao houve recolha/.test(k)) {
    const porque = /intervalo/.test(k) && /interdic/.test(k) ? ' devido a intervalo e interdição da via' : /horario de retorno/.test(k) ? ' devido ao horário de retorno' : /moderniza/.test(k) ? ' devido ao bloco da Modernização' : '';
    return [frase(`Sem recolhimento de barras${porque}`)];
  }
  // Manutenção, deslocamento, folga e calendário.
  if (/manutencao (?:programada|semanal)/.test(k)) return [frase(/stl|sta\b/.test(k) ? 'Parada para manutenção programada na STA' : 'Parada para manutenção programada')];
  if (/manutencao preventiva/.test(k) && !/\b(?:fazer|fara)\b/.test(k)) return [frase('Realizada manutenção preventiva')];
  if (/manutencao (?:no|do) cbl/.test(k)) return [frase('Realizada manutenção no CBL das locomotivas')];
  if (/^(?:em )?manutencao$/.test(k)) return [frase('Equipamento em manutenção')];
  if (/desloc.*folga/.test(k) && !/retorno/.test(k)) return [frase('Equipe em deslocamento para a folga')];
  if (/retorno (?:de|da) folga/.test(k)) return [frase('Equipe em retorno da folga')];
  if (/^(?:em )?desloc\w+$/.test(k)) return [frase('Equipe em deslocamento')];
  if (/^folga(?: (?:da )?equipe)?$|^descanso semanal$/.test(k)) return [frase('Equipe de folga')];
  if (/^sabado$/.test(k)) return [frase('Sábado, sem atividades')];
  if (/^domingo$/.test(k)) return [frase('Domingo, sem atividades')];
  if (/^feriado\b/.test(k)) return [frase('Feriado, sem atividades')];
  if (/^sem (?:producao|operacao)$/.test(k)) return [frase('Sem produção')];
  if (/^sem intervalo\b/.test(k)) return [frase('Sem intervalo liberado')];
  if (/sem boletim|boletim.*(?:excluido|cancelado|nao solicitado)|falta de boletim|indisponibilidade de boletim/.test(k)) return [causa('falta de boletim de serviço')];
  if (/falta (?:de )?maquinista|sem maquinista/.test(k)) return [causa('falta de maquinista')];
  if (/(?:falta|sem) (?:de )?equipagem/.test(k)) return [causa('falta de equipagem')];
  if (/falta de energia|queda de energia|interrupcao no fornecimento/.test(k)) return [causa('falta de energia elétrica')];
  if (/sem calibra/.test(k)) return [frase('Máquina de solda operou sem calibração')];
  if (/^treinamento$/.test(k)) return [frase('Equipe em treinamento')];
  if (/^carregad[oa]$/.test(k)) return [frase('Carregamento realizado')];
  if ((m = /^carregad[oa] em /.exec(k))) return [frase(`Carregamento realizado em ${t.slice(m[0].length)}`)];
  if ((m = /^carregad[oa]s (\d+) carretas?$/.exec(k))) return [frase(`${m[1]} carretas carregadas`)];
  if (/^corte e carregamento$/.test(k)) return [frase('Corte e carregamento realizados')];
  if (/^manutencao na (?:schlatter|schalatter|maquina de solda)$/.test(k)) return [frase('Manutenção na máquina de solda')];
  if (/^priorizacao d[oe] carregamento$/.test(k)) return [causa('prioridade para o carregamento')];
  return null;
}

/** Jeito de escrever que já é gerencial (situação, programação, circulação): entra como está, só com a escrita acertada. */
const JA_GERENCIAL =
  /^(?:composicao|em circulacao|circula|circulando|circulacao|aguardando|estacionad|posicionad|permanece|chegada|chegou|concluiu|concluid|conclusao|previsao|previst|programad|partida|verifica|sem equipagem|sem programacao|sem previsao|sem envio|em manutencao|em carregamento|carregamento|manobra|descarga|retorno|equipe|deslocamento|iniciad|inicio|inicia|iniciar|finalizad|finalizou|soldagem|atende|abastecimento|instalacao|remontad|realizou cortes|realizado cortes|cortes? |barras cortadas|trilhos? |prospeccao|confraternizacao|treinamento|recuo|carreta|\d+ carretas?|corte, |solicitou|agendad|entrega|recolhid|embarcad|carregad|auxiliando|transferenc|parados? ate|nao foi possivel|devido|retirad|substituicao|inspecao|teste|km \d)/;
const COM_NOME = /\b(?:biro|guimer|jeferson|edson|daniel|alessio|alecio|reginaldo|bruno|jean|marcelo|roberval)\b/;

/** Separa o texto em trechos sem quebrar número decimal nem quilometragem. */
function trechos(t: string): string[] {
  return t
    .replace(/(\d)\.(\d)/g, '$1\u0001$2')
    .split(/[.;\n]+| - |\s\/\s|(?<!\d),|,(?!\d)/)
    .map((x) => x.replace(/\u0001/g, '.').replace(/^[\s,:"-]+|[\s,:"-]+$/g, ''))
    .filter(Boolean);
}

/** Tira o nome de quem fez e conversa de abertura, que não interessam ao gerente. */
const semNomes = (t: string) =>
  t
    .replace(/\s+pel[oa] (?!CCO\b|MRS\b|VLI\b|PCM\b|Moderniza|fluxo|trem)[A-ZÀ-Ú][a-zà-ú]+(?=\s|$)/g, '')
    .replace(/^(carregad[oa] \S+) carregad[oa]\b/i, '$1')
    .replace(/^tivemos (?:que|de) /i, '');

export function fraseGerencial(texto: string | null): FraseGerencial {
  const partes: Parte[] = [];
  let reconhecido = true;
  // Relato em primeira pessoa é uma história, não um motivo: cortar pedaços muda o sentido. Fica como veio, para conferir.
  const relato = (texto ?? '').trim();
  if (/\b(?:fomos|a gente|pra gente|precisavamos|estavamos)\b/.test(semAcento(relato))) return { frase: maiuscula(relato), reconhecido: false };
  for (const bruto of trechos(normalizar(texto ?? ''))) {
    let t = semNomes(bruto);
    let k = semAcento(t);
    if (!t || RUIDO.test(k)) continue;
    const d = duracao(t);
    if (d) {
      partes.push({ tipo: 'tempo', texto: d.texto });
      t = d.resto.replace(/^(?:para|realizando|de)\s+(?=\S)/i, (x) => (/para/i.test(x) ? x : ''));
      if (!t) continue;
      k = semAcento(t);
    }
    const lidas = ler(t, k);
    if (lidas) partes.push(...lidas);
    else if (d && /^para /.test(k)) partes.push({ tipo: 'frase', texto: `Parada de ${d.texto} ${t}` }, { tipo: 'tempoUsado', texto: '' });
    else if (t.length <= 130 && JA_GERENCIAL.test(k) && !COM_NOME.test(k)) partes.push({ tipo: 'frase', texto: maiuscula(t) });
    else {
      reconhecido = false;
      partes.push({ tipo: 'cru', texto: maiuscula(t) });
    }
  }
  return { frase: montar(partes), reconhecido };
}

function montar(partes: Parte[]): string | null {
  const de = (tipo: Parte['tipo']) => [...new Set(partes.filter((p) => p.tipo === tipo).map((p) => p.texto))];
  const tempo = de('tempoUsado').length ? undefined : de('tempo')[0];
  const causas = de('causa');
  const falhas = de('falha');
  const frases = de('frase');
  const crus = de('cru');
  const complemento = crus.filter((c) => c.startsWith('devido '));
  const saida: string[] = [];
  const impacto: string[] = [];
  const quebras = falhas.filter((x) => x.startsWith('à '));
  const outras = falhas.filter((x) => !x.startsWith('à '));
  if (tempo && quebras.length) saida.push(`Produção paralisada por ${tempo} devido ${lista(quebras)}`);
  else if (tempo && (causas.length || outras.length)) {
    const primeira = causas[0] ?? outras[0];
    const ligacao = /^(?:reparo)/.test(primeira) ? ' para ' : ' de ';
    impacto.push(`${tempo}${ligacao}${primeira}`, ...causas.slice(1), ...(causas.length ? outras : outras.slice(1)));
  } else {
    if (tempo) saida.push(`Parada de ${tempo}`);
    impacto.push(...causas);
    if (quebras.length) saida.push(`Produção afetada devido ${lista(quebras)}`);
  }
  const antes = frases.filter((x) => x !== 'Houve atendimento da mecânica' && !x.startsWith('Puxados'));
  const depois = frases.filter((x) => !antes.includes(x));
  const fim: string[] = [];
  if (impacto.length) fim.push(`Atividades impactadas por ${lista(impacto)}${complemento.length ? `, ${complemento.join(', ')}` : ''}`);
  if (!tempo && outras.length) fim.push(maiuscula(lista(outras)));
  else if (tempo && !causas.length && !outras.length) fim.push(...[]);
  const sobra = crus.filter((c) => !c.startsWith('devido ') || !impacto.length).map((c) => maiuscula(c));
  const tudo = [...antes, ...saida, ...fim, ...depois, ...sobra];
  return tudo.length ? `${tudo.join('. ')}.` : null;
}
