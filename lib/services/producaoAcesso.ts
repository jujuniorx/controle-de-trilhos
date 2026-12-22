import crypto from 'crypto';
import { verificarSegredo } from '@/lib/services/auth';
import { freiosDoCodigo, limparTentativas, podeTentar } from '@/lib/services/tentativas';

const IDENTIFICADOR = 'PRODUCAO_PIN';

export const COOKIE_PRODUCAO = 'acesso_producao';

const DIAS = 90;
export const DURACAO_COOKIE_PRODUCAO = 60 * 60 * 24 * DIAS;
/** Até aqui vale também o formato antigo do cookie (sem validade), para ninguém do turno ser desconectado na troca. */
const FIM_DO_FORMATO_ANTIGO = Date.UTC(2027, 0, 31);

/** Assinatura feita com o próprio hash do PIN: trocar o PIN desconecta todos os aparelhos. */
function assinar(hash: string, texto: string): string {
  return crypto.createHmac('sha256', hash).update(texto).digest('hex');
}

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** O cookie é "validade.assinatura": a validade é conferida no servidor, não só pelo navegador. */
export function cookieProducaoValido(valor: string | undefined, agora = Date.now()): boolean {
  const hash = process.env.PRODUCAO_PIN_HASH;
  if (!hash || !valor) return false;
  const [ate, assinatura] = valor.split('.');
  if (assinatura === undefined) return agora < FIM_DO_FORMATO_ANTIGO && iguais(valor, assinar(hash, 'producao-ok'));
  return /^\d{13}$/.test(ate) && Number(ate) > agora && iguais(assinatura, assinar(hash, `producao:${ate}`));
}

export function valorCookieProducao(agora = Date.now()): string | null {
  const hash = process.env.PRODUCAO_PIN_HASH;
  if (!hash) return null;
  const ate = String(agora + DURACAO_COOKIE_PRODUCAO * 1000);
  return `${ate}.${assinar(hash, `producao:${ate}`)}`;
}

export interface ResultadoPinProducao {
  ok: boolean;
  erro?: string;
}

export async function verificarPinProducaoComBloqueio(pin: string, ip = 'desconhecido'): Promise<ResultadoPinProducao> {
  const hash = process.env.PRODUCAO_PIN_HASH;
  if (!hash) return { ok: false, erro: 'Acesso da Produção não configurado. Avise o escritório.' };

  if (pin.length > 40) return { ok: false, erro: 'Código inválido.' };
  const freios = freiosDoCodigo(IDENTIFICADOR, ip);
  if (!(await podeTentar(freios))) return { ok: false, erro: 'Código bloqueado temporariamente. Tente novamente mais tarde.' };
  if (!(await verificarSegredo(pin.trim(), hash))) return { ok: false, erro: 'Código inválido.' };
  await limparTentativas(freios.map((f) => f.chave));
  return { ok: true };
}
