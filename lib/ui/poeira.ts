/**
 * O item apagado vira poeira: ele é redesenhado num canvas (fundos, bordas e textos), cortado em
 * pedacinhos que voam, e o espaço se fecha. Sem canvas ou com "reduzir movimento", não faz nada.
 */
const PEDACO = 3;

function desenhar(g: CanvasRenderingContext2D, raiz: HTMLElement, base: DOMRect) {
  for (const el of [raiz, ...Array.from(raiz.querySelectorAll<HTMLElement>('*'))]) {
    const estilo = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (estilo.visibility === 'hidden' || !r.width || !r.height) continue;
    g.beginPath();
    const raio = Math.min(parseFloat(estilo.borderTopLeftRadius) || 0, r.height / 2);
    if (g.roundRect) g.roundRect(r.left - base.left, r.top - base.top, r.width, r.height, raio);
    else g.rect(r.left - base.left, r.top - base.top, r.width, r.height);
    if (estilo.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      g.fillStyle = estilo.backgroundColor;
      g.fill();
    }
    if (parseFloat(estilo.borderTopWidth)) {
      g.strokeStyle = estilo.borderTopColor;
      g.lineWidth = parseFloat(estilo.borderTopWidth);
      g.stroke();
    }
    for (const no of Array.from(el.childNodes)) {
      const texto = no.nodeType === Node.TEXT_NODE ? no.textContent?.trim() : '';
      if (!texto) continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(no);
      const t = faixa.getBoundingClientRect();
      g.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
      g.fillStyle = estilo.color;
      g.textBaseline = 'middle';
      const meio = Math.min(t.height, parseFloat(estilo.fontSize) * 1.4) / 2;
      g.fillText(estilo.textTransform === 'uppercase' ? texto.toUpperCase() : texto, t.left - base.left, t.top - base.top + meio, t.width + 2);
    }
  }
}

/** Devolve a função que traz o item de volta (para quando apagar dá erro). */
export async function virarPoeira(alvo: HTMLElement): Promise<() => void> {
  const nada = () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return nada;
  const base = alvo.getBoundingClientRect();
  if (!base.width || !base.height) return nada;
  const d = Math.min(window.devicePixelRatio || 1, 2);
  const foto = document.createElement('canvas');
  foto.width = base.width * d;
  foto.height = base.height * d;
  const g = foto.getContext('2d');
  if (!g) return nada;
  g.scale(d, d);
  desenhar(g, alvo, base);

  const sobra = 90;
  const largura = base.width + sobra * 2;
  const altura = base.height + sobra * 2;
  const tela = document.createElement('canvas');
  tela.width = largura * d;
  tela.height = altura * d;
  Object.assign(tela.style, {
    position: 'fixed', left: `${base.left - sobra}px`, top: `${base.top - sobra}px`,
    width: `${largura}px`, height: `${altura}px`, pointerEvents: 'none', zIndex: '9999',
  });
  document.body.appendChild(tela);
  const x = tela.getContext('2d')!;

  // Itens grandes usam pedaços maiores para não pesar no celular.
  const t = Math.max(PEDACO, Math.ceil(Math.sqrt((base.width * base.height) / 6000)));
  const pedacos: { i: number; j: number; dx: number; dy: number; espera: number; vx: number; vy: number; vida: number; fase: number }[] = [];
  for (let j = 0; j < base.height; j += t)
    for (let i = 0; i < base.width; i += t)
      pedacos.push({ i, j, dx: 0, dy: 0, espera: (i / base.width) * 0.6 + Math.random() * 0.16, vx: 15 + Math.random() * 75, vy: -15 - Math.random() * 70, vida: 0.45 + Math.random() * 0.75, fase: Math.random() * 6.28 });

  const visibilidade = alvo.style.visibility;
  alvo.style.visibility = 'hidden';

  await new Promise<void>((pronto) => {
    const inicio = performance.now();
    let antes = inicio;
    const quadro = (agora: number) => {
      const passou = (agora - inicio) / 1000;
      const dt = Math.max(0, Math.min((agora - antes) / 1000, 0.033));
      antes = agora;
      x.setTransform(d, 0, 0, d, 0, 0);
      x.clearRect(0, 0, largura, altura);
      for (const p of pedacos) {
        const l = passou - p.espera;
        let a = 1;
        if (l > 0) {
          a = 1 - l / p.vida;
          if (a <= 0) continue;
          p.dx += (p.vx + Math.sin(p.fase + l * 7) * 28) * dt;
          p.dy += (p.vy + Math.cos(p.fase + l * 6) * 24) * dt;
        }
        const z = l > 0 ? t * (0.3 + 0.7 * a) : t + 0.3;
        x.globalAlpha = Math.min(1, a * 1.3);
        x.drawImage(foto, p.i * d, p.j * d, t * d, t * d, sobra + p.i + p.dx, sobra + p.j + p.dy, z, z);
      }
      if (passou < 1.25) requestAnimationFrame(quadro);
      else pronto();
    };
    requestAnimationFrame(quadro);
  });
  tela.remove();

  // O espaço se fecha (linha de tabela não anima altura: some quando a lista atualiza).
  const fecha = alvo.animate?.(
    [
      { height: `${base.height}px`, overflow: 'hidden' },
      { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', borderWidth: '0px', overflow: 'hidden' },
    ],
    { duration: 450, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards' },
  );
  await fecha?.finished.catch(() => {});

  return () => {
    fecha?.cancel();
    alvo.style.visibility = visibilidade;
  };
}
