// Relatos guardados no celular quando não há sinal. Ficam no IndexedDB (foto e áudio juntos passam
// do limite do localStorage) e são enviados quando o sinal volta. O clienteId evita duplicar.
import { enviarRelatoAction, type DadosRelato } from '@/app/manutencao/(protegido)/actions';

export interface RelatoGuardado {
  clienteId: string;
  dados: DadosRelato;
  resumo: string;
  guardadoEm: number;
}

const BANCO = 'controle-trilhos-manutencao';
const LOJA = 'relatos';
export const EVENTO_FILA = 'manut-fila-mudou';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(LOJA)) req.result.createObjectStore(LOJA, { keyPath: 'clienteId' });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

async function noBanco<T>(modo: IDBTransactionMode, faz: (loja: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, falha) => {
      const tx = db.transaction(LOJA, modo);
      const req = faz(tx.objectStore(LOJA));
      req.onsuccess = () => ok(req.result);
      req.onerror = () => falha(req.error);
    });
  } finally {
    db.close();
  }
}

export function novoClienteId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function guardarRelato(r: RelatoGuardado): Promise<void> {
  await noBanco('readwrite', (l) => l.put(r));
  window.dispatchEvent(new Event(EVENTO_FILA));
}

export async function relatosGuardados(): Promise<RelatoGuardado[]> {
  try {
    const todos = await noBanco<RelatoGuardado[]>('readonly', (l) => l.getAll() as IDBRequest<RelatoGuardado[]>);
    return todos.sort((a, b) => a.guardadoEm - b.guardadoEm);
  } catch {
    return [];
  }
}

async function tirar(clienteId: string): Promise<void> {
  await noBanco('readwrite', (l) => l.delete(clienteId));
}

let enviando = false;

/**
 * Tenta enviar os relatos guardados, do mais antigo ao mais novo. Para no primeiro erro de rede
 * (continua sem sinal). Um relato recusado pelo servidor (dado inválido) sai da fila e é contado.
 */
export async function enviarGuardados(): Promise<{ enviados: number; recusados: number; restam: number; motivos: string[] }> {
  if (enviando) return { enviados: 0, recusados: 0, restam: (await relatosGuardados()).length, motivos: [] };
  enviando = true;
  let enviados = 0;
  let recusados = 0;
  const motivos: string[] = [];
  try {
    for (const r of await relatosGuardados()) {
      if (!navigator.onLine) break;
      let resultado: Awaited<ReturnType<typeof enviarRelatoAction>>;
      try {
        resultado = await enviarRelatoAction(r.dados);
      } catch {
        break;
      }
      await tirar(r.clienteId);
      if (resultado.ok) enviados++;
      else {
        recusados++;
        motivos.push(`${r.resumo}: ${resultado.erro}`);
      }
    }
  } finally {
    enviando = false;
  }
  const restam = (await relatosGuardados()).length;
  if (enviados || recusados) window.dispatchEvent(new Event(EVENTO_FILA));
  return { enviados, recusados, restam, motivos };
}
