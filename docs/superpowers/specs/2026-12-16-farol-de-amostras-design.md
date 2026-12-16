# Farol de amostras do estaleiro de soldas

## Para que serve
A cada 1.000 soldas o estaleiro tira duas amostras (0,20 cm e 1,50 cm) para o laboratório. Hoje isso é acompanhado numa planilha ("Farol de Amostras") que alguém precisa atualizar à mão. O farol leva isso para o sistema e mostra para a equipe da Schlatter, na tela de Produção, quanto falta para cada amostra, sem depender de ninguém atualizar nada.

## Objetivos
- Mostrar no topo da tela de Produção, grande e fácil de ler, o farol das duas amostras.
- Contador andando sozinho com os lançamentos hora a hora (inclusive o que está sendo digitado e ainda não foi salvo).
- Registrar a retirada da amostra em poucos toques, já passando para a próxima.
- Dar ao escritório o acompanhamento do laboratório (envio, laudo, validação, armazenamento) e o histórico.

## Fora do escopo
- Nenhuma notificação (nem para a produção, nem para o escritório). Decisão do usuário.
- Nada de laboratório na tela da produção.

## Regras (iguais à planilha atual)
- Contador = soldas + cortes acumulados. Ponto de partida: 66.656 ao fim de 14/12/2026 (conferido com o sistema; a planilha tinha 66.602 por erro em 09-10/12, já corrigido pelo usuário). Depois disso soma o que estiver no estaleiro (EstaleiroDia) e as horas do dia em lançamento.
- Duas séries, 200 soldas de distância: 0,20 cm em ...707 e 1,50 cm em ...907.
- Próximo ponto da série = ponto anterior + 1.000 (mantém a grade ...707/...907 mesmo se a amostra sair antes ou depois, como na aba "Farol").
- Cores: verde acima de 200 faltando; amarelo de 200 a 51; vermelho de 50 a 1; "tirar agora" no ponto; "atrasada, N soldas além do ponto" quando passar.
- Estimativa "≈ N dias no ritmo atual" pela média de soldas+cortes por dia trabalhado nos últimos 20 dias trabalhados.

## Telas
1. Produção (topo): dois cartões grandes, um por série, com cor, soldas que faltam, barra de progresso, ponto alvo, estimativa em dias e o botão "Amostra retirada".
2. "Amostra retirada": data (hoje), número da solda (contador atual sugerido), perfil (do dia), código de baixo relevo, número da solda no dia (opcional). Salvar fecha a amostra e abre a próxima da série.
3. Escritório (aba Estaleiro): lista das amostras com as etapas (retirada, enviada ao laboratório MIB ou IEME, laudo recebido com número, validação da engenharia, armazenamento) marcáveis, e histórico importado da planilha desde 2020.

## Dados
- Nova tabela de amostras: série, ponto alvo, data e número da solda da retirada, perfil, baixo relevo, solda do dia, laboratório, etapas com data, número do laudo.
- Configuração: contador inicial e data de referência.
- Importação única da aba "Farol" e da "Planilha1" (histórico), revisada pelo usuário antes de gravar.

## Abordagem
Escolhida: farol calculado pelo servidor a partir dos dados já lançados + ajuste ao vivo no navegador com as horas do formulário (reaproveitando o cálculo que a tela já faz para os TLS).
Descartadas: contador digitado à mão (é o problema da planilha); só no escritório (a produção não veria).

## Decisões minhas (para o usuário conferir)
- Limites 200 e 50 para amarelo e vermelho.
- A produção pode marcar a retirada; só o escritório marca as etapas do laboratório.
- A amostra de 1,50 cm de jul/2026 que está sem retirada na planilha entra como "não retirada" no histórico.
