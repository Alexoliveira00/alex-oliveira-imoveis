// Visualizador de fotos em tela cheia, com zoom (dois cliques/toques, pinça, rodinha),
// arrastar com zoom, deslizar para trocar de foto e Esc/voltar para fechar.
// Sem dependências: o mesmo arquivo é usado no site e no painel (src/lib/visualizador.ts).

const CSS = `
.vz{position:fixed;inset:0;z-index:9999;background:#0c0c0c;display:flex;flex-direction:column;color:var(--marfim,#EDE6D8);font-family:inherit;user-select:none;-webkit-user-select:none}
.vz-palco{position:relative;flex:1;overflow:hidden;touch-action:none;cursor:zoom-in}
.vz-palco.ampliado{cursor:grab}.vz-palco.arrastando{cursor:grabbing}
.vz-palco img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:0 0;will-change:transform;-webkit-user-drag:none}
.vz-palco img.anima{transition:transform .25s ease}
.vz-topo{display:flex;align-items:center;justify-content:space-between;padding:.6rem .8rem;gap:.5rem;font-size:.95rem}
.vz-dica{opacity:.7;font-size:.85rem;text-align:center;flex:1}
.vz button{background:rgba(255,255,255,.08);color:var(--marfim,#EDE6D8);border:1px solid rgba(201,161,91,.45);border-radius:999px;width:44px;height:44px;font-size:1.5rem;line-height:1;cursor:pointer;display:grid;place-items:center;padding:0}
.vz button:hover{background:rgba(201,161,91,.25)}
.vz-seta{position:absolute;top:50%;transform:translateY(-50%);z-index:2}
.vz-ant{left:.7rem}.vz-prox{right:.7rem}
@media (max-width:700px){.vz .vz-seta{display:none}.vz-dica{font-size:.78rem}}
`;

type Opcoes = { voltarFecha?: boolean };

export function abrirVisualizador(fotos: string[], inicio = 0, opcoes: Opcoes = {}) {
  if (!fotos.length) return;
  if (!document.getElementById('vz-css')) {
    const s = document.createElement('style');
    s.id = 'vz-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  let atual = Math.max(0, Math.min(inicio, fotos.length - 1));
  let escala = 1, tx = 0, ty = 0;

  const raiz = document.createElement('div');
  raiz.className = 'vz';
  raiz.setAttribute('role', 'dialog');
  raiz.setAttribute('aria-modal', 'true');
  raiz.setAttribute('aria-label', 'Fotos do imóvel');
  raiz.innerHTML = `
    <div class="vz-topo">
      <span class="vz-conta"></span>
      <span class="vz-dica">Dois toques ou cliques para dar zoom · deslize para trocar de foto</span>
      <button type="button" class="vz-fechar" aria-label="Fechar">×</button>
    </div>
    <div class="vz-palco">
      <img alt="" draggable="false" />
      ${fotos.length > 1 ? '<button type="button" class="vz-seta vz-ant" aria-label="Foto anterior">‹</button><button type="button" class="vz-seta vz-prox" aria-label="Próxima foto">›</button>' : ''}
    </div>`;
  const palco = raiz.querySelector<HTMLDivElement>('.vz-palco')!;
  const img = raiz.querySelector<HTMLImageElement>('img')!;
  const conta = raiz.querySelector<HTMLSpanElement>('.vz-conta')!;

  const aplicar = (anima = false) => {
    img.classList.toggle('anima', anima);
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${escala})`;
    palco.classList.toggle('ampliado', escala > 1.01);
  };
  // mantém a foto ampliada dentro da tela
  const limitar = () => {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (escala <= 1) { escala = 1; tx = 0; ty = 0; return; }
    tx = Math.min(0, Math.max(w - w * escala, tx));
    ty = Math.min(0, Math.max(h - h * escala, ty));
  };
  const zoomEm = (nova: number, cx: number, cy: number, anima = false) => {
    nova = Math.max(1, Math.min(5, nova));
    const r = palco.getBoundingClientRect();
    const px = cx - r.left, py = cy - r.top;
    tx = px - (px - tx) * (nova / escala);
    ty = py - (py - ty) * (nova / escala);
    escala = nova;
    limitar();
    aplicar(anima);
  };
  const mostrar = (i: number) => {
    atual = (i + fotos.length) % fotos.length;
    escala = 1; tx = 0; ty = 0; aplicar();
    img.src = fotos[atual];
    conta.textContent = fotos.length > 1 ? `${atual + 1} / ${fotos.length}` : '';
    for (const d of [1, -1]) { const p = new Image(); p.src = fotos[(atual + d + fotos.length) % fotos.length]; }
  };

  // ---- ponteiros: arrastar, pinça, deslizar, dois toques ----
  const toques = new Map<number, { x: number; y: number }>();
  let inicioArraste: { x: number; y: number; tx: number; ty: number } | null = null;
  let pinca: { dist: number; escala: number } | null = null;
  let ultimoToque = { t: 0, x: 0, y: 0 };
  let moveu = false;
  const dist = () => { const [a, b] = [...toques.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const centro = () => { const [a, b] = [...toques.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  palco.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    palco.setPointerCapture(e.pointerId);
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moveu = false;
    if (toques.size === 2) { pinca = { dist: dist(), escala }; inicioArraste = null; }
    else if (toques.size === 1) inicioArraste = { x: e.clientX, y: e.clientY, tx, ty };
  });
  palco.addEventListener('pointermove', (e) => {
    if (!toques.has(e.pointerId)) return;
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinca && toques.size === 2) {
      const c = centro();
      zoomEm(pinca.escala * (dist() / pinca.dist), c.x, c.y);
      moveu = true;
      return;
    }
    if (!inicioArraste) return;
    const dx = e.clientX - inicioArraste.x, dy = e.clientY - inicioArraste.y;
    if (Math.abs(dx) + Math.abs(dy) > 8) moveu = true;
    if (escala > 1) {
      palco.classList.add('arrastando');
      tx = inicioArraste.tx + dx; ty = inicioArraste.ty + dy;
      limitar(); aplicar();
    } else {
      // sem zoom: a foto acompanha o dedo (para o lado = trocar, para baixo = fechar)
      tx = Math.abs(dx) > Math.abs(dy) ? dx : 0;
      ty = Math.abs(dy) > Math.abs(dx) && dy > 0 ? dy : 0;
      aplicar();
      raiz.style.opacity = String(1 - Math.min(ty / 400, .5));
    }
  });
  const soltar = (e: PointerEvent) => {
    if (!toques.has(e.pointerId)) return;
    toques.delete(e.pointerId);
    palco.classList.remove('arrastando');
    if (pinca) { if (toques.size < 2) pinca = null; if (toques.size === 1) { const [p] = [...toques.values()]; inicioArraste = { x: p.x, y: p.y, tx, ty }; } return; }
    const ini = inicioArraste;
    inicioArraste = null;
    if (!ini) return;
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
    if (escala <= 1 && moveu) {
      raiz.style.opacity = '';
      if (dy > 110 && Math.abs(dy) > Math.abs(dx)) return fechar();
      if (fotos.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) return mostrar(atual + (dx < 0 ? 1 : -1));
      tx = 0; ty = 0; aplicar(true);
      return;
    }
    if (moveu) return;
    // dois toques/cliques rápidos no mesmo lugar = zoom (ou volta ao normal)
    const agora = Date.now();
    if (agora - ultimoToque.t < 320 && Math.hypot(e.clientX - ultimoToque.x, e.clientY - ultimoToque.y) < 35) {
      zoomEm(escala > 1.01 ? 1 : 2.5, e.clientX, e.clientY, true);
      ultimoToque.t = 0;
    } else ultimoToque = { t: agora, x: e.clientX, y: e.clientY };
  };
  palco.addEventListener('pointerup', soltar);
  palco.addEventListener('pointercancel', soltar);
  palco.addEventListener('wheel', (e) => { e.preventDefault(); zoomEm(escala * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });

  raiz.querySelector('.vz-fechar')!.addEventListener('click', () => fechar());
  raiz.querySelector('.vz-ant')?.addEventListener('click', () => mostrar(atual - 1));
  raiz.querySelector('.vz-prox')?.addEventListener('click', () => mostrar(atual + 1));
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Escape') fechar();
    else if (e.key === 'ArrowLeft') mostrar(atual - 1);
    else if (e.key === 'ArrowRight') mostrar(atual + 1);
  };
  const aoRedimensionar = () => { limitar(); aplicar(); };

  // botão "voltar" do celular fecha o visualizador em vez de sair da página
  const porVoltar = () => fechar(true);
  if (opcoes.voltarFecha) { history.pushState({ visualizador: true }, ''); addEventListener('popstate', porVoltar); }

  const overflowAntes = document.body.style.overflow;
  let fechado = false;
  function fechar(veioDoVoltar = false) {
    if (fechado) return;
    fechado = true;
    removeEventListener('keydown', teclas);
    removeEventListener('resize', aoRedimensionar);
    if (opcoes.voltarFecha) { removeEventListener('popstate', porVoltar); if (!veioDoVoltar) history.back(); }
    document.body.style.overflow = overflowAntes;
    raiz.remove();
  }

  addEventListener('keydown', teclas);
  addEventListener('resize', aoRedimensionar);
  document.body.style.overflow = 'hidden';
  document.body.appendChild(raiz);
  mostrar(atual);
  raiz.querySelector<HTMLButtonElement>('.vz-fechar')!.focus();
  return fechar;
}
