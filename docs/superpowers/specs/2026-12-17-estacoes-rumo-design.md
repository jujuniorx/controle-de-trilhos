# Estações da Rumo nos campos de local — design

Aprovado pelo Jurandir em 17/12/2026.

## Por quê
O pessoal lança o local com siglas (ZPT, ZEV, ZMA…) sem saber o que cada uma é, e o Pátio recebe a geração
sem registrar de onde veio a carga. O papel que acompanha a carga ("Campo Geração de Trilhos") traz
cidade, sub e km dos trilhos carregados. Com a lista oficial de estações dá para ligar sigla, nome e km.

## Fonte
Mapa geral da Rumo (PCM-DVP-GR001 rev. 04, dez/2023, PDF do AutoCAD). As estações saem do texto do PDF:
"NOME(SIG) km N" e, nas junções, as setas "↑ SIG km N" com o km de cada ramal. ~727 estações.
O mapa dá o nome da **estação**, não a cidade; mostramos o nome do mapa, sem inventar cidade.

## O que muda
1. **Lista de estações no código** (`lib/dados/estacoesRumo.ts`): sigla, nome, km (lista de kms nas junções).
   Sem banco.
2. **Busca** (`lib/domain/estacoes.ts`): por nome ou sigla, sem acento e sem maiúscula; por km
   (estações perto de um km, mais perto primeiro, SP — siglas com Z — primeiro quando a cidade é de SP,
   e as já ligadas àquela sub antes de todas).
3. **Campo Local com sugestão** (`components/ui/CampoEstacao.tsx`) na geração, caminhões de solda e trilheiros:
   digita "rio claro" → ZRX Rio Claro Novo / ZRO Rio Claro Velho; escolher grava a sigla; embaixo mostra o nome.
   Aceita várias siglas ("ZEV, ZEM": a sugestão vale para a última) e texto livre.
4. **Pátio, recebimento**: campos opcionais Sub, Km inicial, Km final e Estação. Digitado o km, o sistema sugere
   a estação (dentro do trecho ou a mais perto); o Pátio confirma ou escolhe outra.
   A sub aprende: pares sub→sigla já usados (recebimentos e geração) vêm primeiro.
   Grava em Movimentacao: `subTrecho`, `kmInicial`, `kmFinal`, `estacao`. O admin vê na conferência.

## Não muda
Cadastro de Locais (cidades da Portaria/Pátio). Recebimentos antigos. Nada é obrigatório.

## Abordagens consideradas
- Mapa com zoom + lista: descartado pelo Jurandir — o que ele quer é a sugestão no campo Local.
- Km sozinho: ambíguo (perto do km 91 há 18 estações); por isso km + sub + cidade, com confirmação humana.
