// Ícones em SVG (traço, herdam a cor do texto). Nada de emoji na interface.
import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 16, children, ...rest }: Props & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function IconeEditar(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Base>
  );
}

export function IconeImprimir(props: Props) {
  return (
    <Base {...props}>
      <path d="M6 9V2h12v7" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </Base>
  );
}

export function IconeBaixar(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 20h16" />
    </Base>
  );
}

export function IconeAlerta(props: Props) {
  return (
    <Base {...props}>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </Base>
  );
}

export function IconeMenu(props: Props) {
  return (
    <Base {...props}>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </Base>
  );
}

export function IconeFechar(props: Props) {
  return (
    <Base {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Base>
  );
}

/** Mesmo desenho do IconeImprimir, como string HTML (para páginas geradas no servidor, como o romaneio). */
export const SVG_IMPRIMIR_HTML =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';

/** Olho: mostrar a senha. Com a barra, "ocultar". */
export function IconeOlho({ ocultar = false, ...props }: Props & { ocultar?: boolean }) {
  return (
    <Base {...props}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {ocultar && <path d="M3 3l18 18" />}
    </Base>
  );
}

/** Confirmação (item escolhido, ação concluída). */
export function IconeCheck(props: Props) {
  return (
    <Base {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Base>
  );
}

/** Seta para baixo de menus que abrem. */
export function IconeSeta(props: Props) {
  return (
    <Base {...props}>
      <path d="m6 9 6 6 6-6" />
    </Base>
  );
}

export function IconeLixeira(props: Props) {
  return (
    <Base {...props}>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 14h10l1-14" />
      <path d="M10 11v6M14 11v6" />
    </Base>
  );
}

// ----- Estoque -----

/** Seção do trilho (boleto, alma e patim), cheia. */
export function IconeSecaoTrilho({ size = 16, ...rest }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 48" aria-hidden="true" focusable="false" {...rest}>
      <path
        fill="currentColor"
        d="M13 2h14a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-3.5v17c0 3 2 5 6 6l8 2.2V46H2.5v-6.8l8-2.2c4-1 6-3 6-6V14H13a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z"
      />
    </svg>
  );
}

export function IconeTala(props: Props) {
  return (
    <Base {...props}>
      <rect x="2.5" y="8" width="19" height="8" rx="2" />
      <circle cx="6.5" cy="12" r="1.1" />
      <circle cx="10" cy="12" r="1.1" />
      <circle cx="14" cy="12" r="1.1" />
      <circle cx="17.5" cy="12" r="1.1" />
    </Base>
  );
}

export function IconeBarraLisa(props: Props) {
  return (
    <Base {...props}>
      <path d="M2.5 9.5h19M2.5 14.5h19M2.5 9.5v5M21.5 9.5v5" />
    </Base>
  );
}

export function IconeRegua(props: Props) {
  return (
    <Base {...props}>
      <path d="M3 9h18v6H3zM6 9v3M9 9v2M12 9v3M15 9v2M18 9v3" />
    </Base>
  );
}

export function IconePaquimetro(props: Props) {
  return (
    <Base {...props}>
      <path d="M3 5h18v4H3zM6 9v10l2 2V9M15 9v6M18 9v3" />
    </Base>
  );
}

export function IconeTermometro(props: Props) {
  return (
    <Base {...props}>
      <path d="M3 8h11l3 3v2H9l-1 7H5l1-7H3zM19 7c1.2 1.2 1.2 3.8 0 5M21.5 5c2 2.5 2 6.5 0 9" />
    </Base>
  );
}

export function IconeNivel(props: Props) {
  return (
    <Base {...props}>
      <path d="M2 9h20v6H2zM10 9v6M14 9v6M11.2 12h1.6" />
    </Base>
  );
}

export function IconeTrena(props: Props) {
  return (
    <Base {...props}>
      <path d="M4 6h10a2 2 0 0 1 2 2v10H6a2 2 0 0 1-2-2zM16 16h6v2h-6" />
      <circle cx="10" cy="12" r="2.5" />
    </Base>
  );
}

export function IconeEsmerilhadeira(props: Props) {
  return (
    <Base {...props}>
      <circle cx="6" cy="12" r="4" />
      <path d="M10 11h10.5a1 1 0 0 1 0 2H10M14 13v5" />
    </Base>
  );
}

export function IconeRetifica(props: Props) {
  return (
    <Base {...props}>
      <path d="M2 12h4M6 10h11a2 2 0 0 1 0 4H6zM19 12h3" />
    </Base>
  );
}

/** Ferramenta genérica (chave). */
export function IconeFerramenta(props: Props) {
  return (
    <Base {...props}>
      <path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-2-2z" />
    </Base>
  );
}

/** Caixa de almoxarifado. */
export function IconeCaixa(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
    </Base>
  );
}

/** Tambor de óleo. */
export function IconeTambor(props: Props) {
  return (
    <Base {...props}>
      <path d="M6 4h12v16H6zM6 9.5h12M6 14.5h12" />
    </Base>
  );
}

export function IconeMais(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  );
}

export function IconeMenos(props: Props) {
  return (
    <Base {...props}>
      <path d="M5 12h14" />
    </Base>
  );
}

export function IconeBusca(props: Props) {
  return (
    <Base {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </Base>
  );
}

/** Entrada e baixa (setas para cima e para baixo). */
export function IconeMovimentar(props: Props) {
  return (
    <Base {...props}>
      <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
    </Base>
  );
}

export function IconeCalibracao(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 21a9 9 0 1 1 9-9" />
      <path d="M12 12l4-4M12 7v1M7 12h1" />
      <path d="m16 19 2 2 4-4" />
    </Base>
  );
}

/** Vagão de carga visto de lado (chegada de trilho novo por ferrovia). */
export function IconeVagao(props: Props) {
  return (
    <Base {...props}>
      <rect x="3" y="6" width="18" height="9" rx="1" />
      <path d="M3 10h18M1.5 15h21" />
      <circle cx="7" cy="18" r="1.8" />
      <circle cx="17" cy="18" r="1.8" />
    </Base>
  );
}

export function IconeCompartilhar(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 3v12" />
      <path d="m7 8 5-5 5 5" />
      <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </Base>
  );
}

/** Cabeceira do vagão plataforma (painel com travamento em V e a mão-francesa para dentro da plataforma). */
export function DesenhoCabeceiraVagao({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 60" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 4h40v54H3z" className="vgn-painel" />
      <path d="M3 4l20 54L43 4" />
      <path d="M43 4l26 54" />
    </svg>
  );
}

/** Truque do vagão: duas rodas e a lateral do truque. */
export function DesenhoTruqueVagao({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6 4h52l-6 9H12z" />
      <circle cx="17" cy="14" r="8" />
      <circle cx="47" cy="14" r="8" />
      <circle cx="17" cy="14" r="2" />
      <circle cx="47" cy="14" r="2" />
    </svg>
  );
}

/** Marcador de local (onde o trilheiro está). */
export function IconeLocal(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </Base>
  );
}

/** Configurações (engrenagem). */
export function IconeEngrenagem(props: Props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </Base>
  );
}

/** Meta (alvo). */
export function IconeAlvo(props: Props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.2" />
    </Base>
  );
}

/** Cadastros (lista). */
export function IconeLista(props: Props) {
  return (
    <Base {...props}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </Base>
  );
}

/** Ajustes finos (controles deslizantes). */
export function IconeAjustes(props: Props) {
  return (
    <Base {...props}>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </Base>
  );
}

/** Histórico (relógio com seta). */
export function IconeHistorico(props: Props) {
  return (
    <Base {...props}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5M12 7v5l3 2" />
    </Base>
  );
}

// ----- Manutenção -----

/** Voltar (seta para a esquerda). */
export function IconeVoltar(props: Props) {
  return (
    <Base {...props}>
      <path d="M15 5l-7 7 7 7" />
    </Base>
  );
}

/** Câmera, para tirar foto do defeito. */
export function IconeCamera(props: Props) {
  return (
    <Base {...props}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <circle cx="12" cy="13.5" r="3.5" />
      <path d="M8 7l1.5-3h5L16 7" />
    </Base>
  );
}

/** Relógio, para o prazo na usina. */
export function IconeRelogio(props: Props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Base>
  );
}

/** Microfone, para gravar áudio no relato. */
export function IconeMicrofone(props: Props) {
  return (
    <Base {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </Base>
  );
}

/** Parar (quadrado), para encerrar a gravação. */
export function IconeParar(props: Props) {
  return (
    <Base {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </Base>
  );
}

/** Prancheta com marca, para o checklist. */
export function IconeChecklist(props: Props) {
  return (
    <Base {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4h6v3H9zM9 12l2 2 4-4M9 17h6" />
    </Base>
  );
}

/** Prateleira com caixas, para as peças reserva. */
export function IconeReserva(props: Props) {
  return (
    <Base {...props}>
      <path d="M3 20h18M3 12h18" />
      <rect x="5" y="5" width="6" height="7" rx="1" />
      <rect x="13" y="7" width="5" height="5" rx="1" />
      <rect x="6" y="14" width="5" height="6" rx="1" />
      <rect x="13" y="15" width="6" height="5" rx="1" />
    </Base>
  );
}

export function IconeCadeado(props: Props) {
  return (
    <Base {...props}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2" />
    </Base>
  );
}

export function IconePessoa(props: Props) {
  return (
    <Base {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Base>
  );
}

export function IconeSino(props: Props) {
  return (
    <Base {...props}>
      <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 8h-17C3.5 16 6 15 6 9Z" />
      <path d="M10 21h4" />
    </Base>
  );
}

export function IconeCaminhao(props: Props) {
  return (
    <Base {...props}>
      <path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z" />
      <circle cx="6.5" cy="17.5" r="2" />
      <circle cx="17" cy="17.5" r="2" />
    </Base>
  );
}

export function IconeSemRastro(props: Props) {
  return (
    <Base {...props}>
      <path d="M10.6 5.1A10 10 0 0 1 22 12a14 14 0 0 1-2.4 3.4M6.6 6.6A14 14 0 0 0 2 12a10 10 0 0 0 15.4 5.4M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </Base>
  );
}

export function IconeChave(props: Props) {
  return (
    <Base {...props}>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.6 1.6 0 0 0 2.3 2.3l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.1-.4-.4-2.1z" />
    </Base>
  );
}

export function IconeEnviar(props: Props) {
  return (
    <Base {...props}>
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </Base>
  );
}

export function IconeMensagem(props: Props) {
  return (
    <Base {...props}>
      <path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5Z" />
      <path d="M8.5 10h7M8.5 13.5h4.5" />
    </Base>
  );
}
