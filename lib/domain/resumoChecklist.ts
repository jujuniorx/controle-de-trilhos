interface Resposta {
  texto: string;
  grupo: string | null;
  tipo: string;
  valor: string;
  detalhe?: string | null;
}

interface Dados<R> {
  camada: string | null;
  quando: string;
  enviadoPor: string;
  operadorLobster: string | null;
  operadorRumo: string | null;
  respostas: R[];
}

/** O que a folha do checklist mostra, igual na tela e na imagem. */
export function resumirChecklist<R extends Resposta>(d: Dados<R>) {
  const avaliados = d.respostas.filter((r) => r.tipo === 'OK_PROBLEMA').map((r) => r.valor);
  const conformes = avaliados.filter((v) => v === 'OK').length;
  const problemas = avaliados.filter((v) => v === 'PROBLEMA').length;
  const semResposta = avaliados.length - conformes - problemas;
  const partes = ['itens conformes'];
  if (problemas) {
    // Até dois, já diz quais: quem abre no e-mail não precisa procurar na lista.
    const quais = d.respostas.filter((r) => r.tipo === 'OK_PROBLEMA' && r.valor === 'PROBLEMA').map((r) => r.texto);
    partes.push(`${problemas} ${problemas === 1 ? 'precisa' : 'precisam'} de atenção${problemas <= 2 ? `: ${quais.join(' e ')}` : ''}`);
  }
  if (semResposta) partes.push(`${semResposta} sem resposta`);
  const grupos = [
    { nome: 'Trilheiro', itens: d.respostas.filter((r) => r.grupo !== 'LOBSTER') },
    { nome: 'Lobster', itens: d.respostas.filter((r) => r.grupo === 'LOBSTER') },
  ].filter((g) => g.itens.length);
  const [data, hora] = d.quando.split(/,? (?:às )?(?=\d{2}:\d{2})/);
  const dados: [string, string][] = [['Data', data]];
  if (hora) dados.push(['Hora', hora]);
  if (d.camada) dados.push(['Camada', d.camada]);
  dados.push(['Enviado por', d.enviadoPor], ['Operador da Lobster', d.operadorLobster ?? '—'], ['Operador Rumo', d.operadorRumo ?? '—']);
  return { avaliados, conformes, frase: partes.join(' · '), grupos, dados };
}
