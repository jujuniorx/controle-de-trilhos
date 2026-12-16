"""Lê a planilha "Farol de Amostras" e gera o histórico das amostras (JSON) para revisão antes de gravar.
Uso: python3 -I scripts/importar-farol-amostras.py <planilha.xlsx> <saida.json>
As colunas mudam de posição ao longo dos anos, então a leitura se guia pela coluna do laboratório (MIB/IEME).
"""
import collections, datetime as dt, json, sys
import openpyxl

LABS = {'MIB', 'IEME'}


def serie_de(tamanho, lab):
    t = str(tamanho or '').replace(',', '.')
    if '0.2' in t: return 'S020'
    if '1.5' in t: return 'S150'
    return 'S020' if lab == 'MIB' else 'S150'  # até 2021 o MIB fazia a de 0,20 e o IEME a de 1,50


def linha(r, origem):
    vals = list(r)
    try:
        L = next(i for i, v in enumerate(vals) if isinstance(v, str) and v.strip() in LABS)
    except StopIteration:
        return None, 'sem laboratório'
    lab = vals[L].strip()
    restantes, alvo = vals[L - 1], vals[L - 2]
    if not isinstance(alvo, (int, float)) or not isinstance(restantes, (int, float)):
        return None, 'sem alvo'
    data = next((v for v in vals[:L] if isinstance(v, dt.datetime)), None)
    resto = vals[L + 1:]
    etapas = [v for v in resto[:6] if isinstance(v, (int, float))]
    textos = [v for v in resto if isinstance(v, str) and v.strip()]
    nums = [v for v in resto[len(etapas):] if isinstance(v, (int, float))]
    eh_perfil = lambda t: any(k in t.upper() for k in ('NIPPON', 'EVRAZ', 'PANGANG', 'REE', 'TR-'))
    laudo = next((t.strip() for t in textos if any(c.isdigit() for c in t) and ('-' in t or '.' in t or '/' in t) and not eh_perfil(t) and not t.strip().upper().startswith('P')), None)
    perfil = next((t.strip() for t in textos if any(k in t.upper() for k in ('NIPPON', 'EVRAZ', 'PANGANG', 'REE'))), None)
    tamanho = next((v for v in nums if v in (0.2, 1.5)), None) or next((t for t in textos if 'cm' in t.lower()), None)
    solda = next((int(v) for v in nums if v not in (0.2, 1.5) and float(v).is_integer() and 0 < v < 200), None)
    baixo = next((t.strip() for t in textos if t.strip().upper().startswith('P') and len(t.strip()) >= 8), None)
    concluidas = sum(1 for v in etapas if v == 3)
    codigo = next((v for v in vals[:L] if v not in (None, '', '-') and not isinstance(v, dt.datetime)), None)
    codigo = str(int(codigo)) if isinstance(codigo, (int, float)) else (str(codigo).strip() if codigo else None)
    return {
        'codigo': codigo if data else None,
        'origem': origem, 'serie': serie_de(tamanho, lab), 'alvo': int(alvo),
        'soldaRetirada': int(alvo - restantes) if data else None,
        'retiradaEm': data.date().isoformat() if data else None,
        'laboratorio': lab, 'numeroLaudo': laudo, 'perfil': perfil, 'baixoRelevo': baixo, 'soldaDoDia': solda,
        'etapasConcluidas': concluidas, 'naoRetirada': data is None,
    }, None


def main(arquivo, saida):
    wb = openpyxl.load_workbook(arquivo, data_only=True)
    itens, problemas = [], []
    for aba, ini in (('Planilha1', 2), ('Farol', 3)):
        for n, r in enumerate(wb[aba].iter_rows(min_row=ini, values_only=True), start=ini):
            if not any(v not in (None, '') for v in r): continue
            it, erro = linha(r, f'{aba}!{n}')
            if erro: problemas.append(f'{aba} linha {n}: {erro}'); continue
            if it['alvo'] >= 66707: continue  # as duas abertas já estão no sistema
            itens.append(it)
    vistos = collections.Counter((i['serie'], i['alvo']) for i in itens)
    for i in itens:
        i['duplicada'] = vistos[(i['serie'], i['alvo'])] > 1
    json.dump(itens, open(saida, 'w'), ensure_ascii=False, indent=1)
    por = collections.Counter((i['retiradaEm'] or 'sem data')[:4] + ' ' + i['serie'] for i in itens)
    print('total', len(itens))
    for k in sorted(por): print(' ', k, por[k])
    print('duplicadas', [(i['origem'], i['serie'], i['alvo']) for i in itens if i['duplicada']])
    print('não retiradas', [(i['origem'], i['serie'], i['alvo']) for i in itens if i['naoRetirada']])
    print('etapas incompletas', [(i['origem'], i['serie'], i['alvo'], i['etapasConcluidas']) for i in itens if not i['naoRetirada'] and i['etapasConcluidas'] < 5])
    print('problemas', problemas)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
