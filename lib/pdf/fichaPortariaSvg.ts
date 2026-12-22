import { formatarTelefone } from '@/lib/domain/portaria';
import { normalizarLocal } from '@/lib/domain/local';
import type { FichaPortaria } from '@/lib/pdf/fichaPortaria';

/**
 * Ficha da Portaria como imagem (SVG; o navegador converte em PNG ao compartilhar), feita para o
 * grupo do WhatsApp: abre direto na conversa, sem precisar de print. Só traz o que foi preenchido.
 */
const LARGURA = 1080;
const M = 64;
const AREA = LARGURA - M * 2;
const FONTE = 'Arial, Helvetica, sans-serif';
const AZUL = '#122647';
const TEXTO = '#14203a';
const SUAVE = '#5b6b86';
const LINHA = '#e3e8f1';
const CARTAO = '#f3f6fb';
const TIPO: Record<string, string> = { VENDA: 'Venda', TRANS: 'Transferência', INDUS: 'Industrialização' };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "15/12/2026 às 08:39". */
function dataHora(d: Date): string {
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).replace(', ', ' às ');
}

/** Quebra por palavras pela largura aproximada da Arial (0,55 da fonte por letra). */
function quebrar(texto: string, fonte: number, largura: number): string[] {
  const max = Math.max(8, Math.floor(largura / (fonte * 0.55)));
  const linhas: string[] = [];
  for (const paragrafo of texto.split(/\n+/)) {
    let atual = '';
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (tentativa.length <= max) atual = tentativa;
      else {
        if (atual) linhas.push(atual);
        // Palavra maior que a linha continua na linha de baixo, sem perder letra.
        atual = palavra;
        while (atual.length > max) { linhas.push(atual.slice(0, max)); atual = atual.slice(max); }
      }
    }
    if (atual) linhas.push(atual);
  }
  return linhas;
}

export function gerarFichaPortariaSvg(f: FichaPortaria, emitidoEm: Date = new Date()): string {
  const partes: string[] = [];
  const texto = (x: number, y: number, t: string, tam: number, cor: string, peso = 400, extra = '') =>
    partes.push(`<text x="${x}" y="${y}" font-size="${tam}" font-weight="${peso}" fill="${cor}"${extra}>${esc(t)}</text>`);

  // Cabeçalho
  partes.push(`<rect x="0" y="0" width="${LARGURA}" height="170" fill="${AZUL}"/>`);
  texto(M, 70, `CONTROLE DE TRILHOS  ·  ${f.modulo === 'REMETIDO' ? 'CARREGAMENTO DE MATERIAL' : 'RECEBIMENTO DE MATERIAL'}`, 24, '#bfd1f2', 700, ' letter-spacing="1"');
  texto(M, 128, 'Registro de Portaria', 52, '#ffffff', 700);

  let y = 170 + 44;
  // Situação
  const corSituacao = f.situacao.ok ? '#0d7f40' : '#b3730d';
  const fundoSituacao = f.situacao.ok ? '#e3f5ea' : '#fbf0dc';
  partes.push(`<rect x="${M}" y="${y}" width="${AREA}" height="76" rx="16" fill="${fundoSituacao}"/>`);
  // Situação longa diminui a letra para caber na faixa.
  const rotuloSituacao = f.situacao.rotulo.toUpperCase();
  const tamSituacao = Math.min(30, Math.floor((AREA - 56) / (rotuloSituacao.length * 0.64)));
  texto(M + 28, y + 38 + tamSituacao * 0.37, rotuloSituacao, tamSituacao, corSituacao, 700);
  y += 76 + 22;

  const eventos: string[] = [];
  if (f.chegadaEm) eventos.push(`Entrada registrada em ${dataHora(f.chegadaEm)}`);
  if (f.carretaLiberadaEm) eventos.push(`Liberação do Pátio em ${dataHora(f.carretaLiberadaEm)}${f.carretaLiberadaPor ? ` (${f.carretaLiberadaPor})` : ''}`);
  if (f.saidaEm) eventos.push(`Saída registrada em ${dataHora(f.saidaEm)}${f.saidaPor ? ` (${f.saidaPor})` : ''}`);
  for (const ev of eventos) {
    texto(M, y + 24, ev, 26, SUAVE);
    y += 38;
  }
  y += 18;

  // Placas em destaque
  const placas = [
    ['Placa da carreta', f.placaCarreta],
    ['Placa do cavalo mecânico', f.placaCavalo],
  ].filter((p): p is [string, string] => !!p[1]);
  if (placas.length > 0) {
    const larg = (AREA - 24) / 2;
    placas.forEach(([rotulo, valor], k) => {
      const x = M + k * (larg + 24);
      partes.push(`<rect x="${x}" y="${y}" width="${larg}" height="128" rx="16" fill="${CARTAO}"/>`);
      texto(x + 28, y + 44, rotulo.toUpperCase(), 20, SUAVE, 700);
      texto(x + 28, y + 102, valor, 52, TEXTO, 700, ' letter-spacing="2"');
    });
    y += 128 + 28;
  }

  // Trajeto
  const origem = f.origem ? normalizarLocal(f.origem) : null;
  const destino = f.modulo === 'REMETIDO' && f.destino ? normalizarLocal(f.destino) : null;
  if (origem) {
    texto(M, y + 40, `Origem: ${origem}`.toUpperCase(), 36, TEXTO, 700);
    y += 56;
  }
  if (destino) {
    texto(M, y + 40, `Destino: ${destino}`.toUpperCase(), 36, TEXTO, 700);
    y += 56;
  }
  if (origem || destino) y += 18;

  // Demais dados: só o que foi preenchido, um por linha (lê bem no celular).
  const campos: Array<[string, string | null]> = [
    ['Transportadora', f.transportadora],
    ['Motorista', f.motoristaNome],
    ['Telefone', f.motoristaTelefone ? formatarTelefone(f.motoristaTelefone) : null],
    ['Capacidade de carga', f.capacidadeCarga != null ? `${f.capacidadeCarga.toLocaleString('pt-BR')} t` : null],
    ['Material previsto', f.materialPrevisto],
    ...(f.modulo === 'REMETIDO'
      ? ([
          ['Reserva / pedido', f.reservaPedido],
          ['Nota fiscal', f.numeroDocumento],
          ['Tipo', f.tipoRemetido ? (TIPO[f.tipoRemetido] ?? f.tipoRemetido) : null],
        ] as Array<[string, string | null]>)
      : []),
  ];
  const preenchidos = campos.filter(([, v]) => v && v.trim() !== '') as Array<[string, string]>;
  if (preenchidos.length > 0) {
    const alturaLinha = 62;
    // Valor comprido ocupa mais de uma linha, em vez de ser cortado.
    const valores = preenchidos.map(([, valor]) => quebrar(valor, 28, AREA - 370 - 28));
    const alturas = valores.map((l) => alturaLinha + (l.length - 1) * 34);
    const altura = alturas.reduce((a, b) => a + b, 0) + 24;
    let yl = y + 12;
    partes.push(`<rect x="${M}" y="${y}" width="${AREA}" height="${altura}" rx="16" fill="${CARTAO}"/>`);
    preenchidos.forEach(([rotulo], i) => {
      if (i > 0) partes.push(`<line x1="${M + 28}" x2="${M + AREA - 28}" y1="${yl}" y2="${yl}" stroke="${LINHA}" stroke-width="2"/>`);
      texto(M + 28, yl + 42, `${rotulo}:`, 28, TEXTO, 700);
      valores[i]!.forEach((l, n) => texto(M + 370, yl + 42 + n * 34, l, 28, SUAVE));
      yl += alturas[i]!;
    });
    y += altura + 28;
  }

  // Observação em destaque, quando houver.
  if (f.observacao && f.observacao.trim() !== '') {
    const linhas = quebrar(f.observacao.trim(), 28, AREA - 56);
    const altura = 70 + linhas.length * 38 + 10;
    partes.push(`<rect x="${M}" y="${y}" width="${AREA}" height="${altura}" rx="16" fill="#fbf0dc" stroke="#e8c27a" stroke-width="2"/>`);
    texto(M + 28, y + 44, 'OBSERVAÇÃO', 20, '#8a5a06', 700);
    linhas.forEach((l, n) => texto(M + 28, y + 88 + n * 38, l, 28, TEXTO));
    y += altura + 28;
  }

  y += 12;
  texto(M, y + 20, `Documento emitido em ${dataHora(emitidoEm)}`, 22, SUAVE);
  const altura = y + 56;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${altura}" viewBox="0 0 ${LARGURA} ${altura}" font-family="${FONTE}"><rect x="0" y="0" width="${LARGURA}" height="${altura}" fill="#ffffff"/>${partes.join('')}</svg>`;
}

export function nomeImagemFicha(f: Pick<FichaPortaria, 'placaCarreta' | 'placaCavalo'>): string {
  const placa = (f.placaCarreta ?? f.placaCavalo ?? '').replace(/[^A-Z0-9]/gi, '');
  return placa ? `ficha-portaria-${placa}.png` : 'ficha-portaria.png';
}
