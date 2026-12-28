/** One small card, tied to a point by a thin line. Used by the hero, the Proteins panel and the volcano plot. */
export interface CardContent { title: string; lines: { text: string; muted?: boolean }[]; link: { label: string; href: string } }

const SVG = 'http://www.w3.org/2000/svg';
const OUT = 'M5 11 11 5M6 5h5v5';

/** Same markup as Link.astro, for links made in the browser. */
export function outLink(label: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.innerHTML = `<svg class="icon icon-out" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${OUT}"/></svg><span class="sr"> (opens in a new tab)</span>`;
  a.prepend(label);
  return a;
}

export function createCard(host: HTMLElement, onClose: () => void) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.classList.add('leader');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVG, 'line');
  svg.append(line);
  const el = document.createElement('div');
  el.className = 'card';
  el.tabIndex = -1;
  el.setAttribute('role', 'group');
  svg.style.display = 'none';
  el.hidden = true;
  host.append(svg, el);

  let side = -1;
  let returnTo: HTMLElement | null = null;
  let size = { w: 0, h: 0 };

  function close() {
    if (el.hidden) return;
    const hadFocus = el.contains(document.activeElement);
    el.hidden = true;
    svg.style.display = 'none';
    if (hadFocus) returnTo?.focus({ preventScroll: true });
    returnTo = null;
    onClose();
  }

  function open(content: CardContent, from: HTMLElement | null = null) {
    const title = document.createElement('p');
    title.className = 'card-title';
    title.textContent = content.title;
    const shut = document.createElement('button');
    shut.type = 'button';
    shut.className = 'card-close';
    shut.setAttribute('aria-label', 'Close card');
    shut.innerHTML = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
    shut.addEventListener('click', close);
    const lines = content.lines.map((l) => {
      const p = document.createElement('p');
      p.textContent = l.text;
      if (l.muted) p.className = 'muted';
      return p;
    });
    el.replaceChildren(title, shut, ...lines, outLink(content.link.label, content.link.href));
    el.setAttribute('aria-label', content.title);
    el.hidden = false;
    side = -1;
    size = { w: el.offsetWidth, h: el.offsetHeight };
    returnTo = from;
    if (from) el.focus({ preventScroll: true });
  }

  /** Put the card beside a point, inside the host. Without a point it sits in the corner with no line. */
  function place(at: { x: number; y: number } | null, faint = false, others: { x: number; y: number }[] = []) {
    if (el.hidden) return;
    const [W, H] = [host.clientWidth, host.clientHeight];
    if (!at) {
      svg.style.display = 'none';
      el.style.transform = `translate(${W - size.w - 4}px, 4px)`;
      return;
    }
    const gap = 30;
    const spots = [[at.x + gap, at.y - size.h / 2], [at.x - gap - size.w, at.y - size.h / 2], [at.x - size.w / 2, at.y - gap - size.h], [at.x - size.w / 2, at.y + gap]]
      .map(([x, y]) => ({ x: Math.max(4, Math.min(W - size.w - 4, x!)), y: Math.max(4, Math.min(H - size.h - 4, y!)) }));
    const reach = (s: { x: number; y: number }) => {
      const x = Math.max(s.x, Math.min(s.x + size.w, at.x));
      const y = Math.max(s.y, Math.min(s.y + size.h, at.y));
      return { x, y, d: Math.hypot(x - at.x, y - at.y) };
    };
    // Stay on the same side until the card would cover its own point. When choosing, cover as few other dots as possible.
    if (side < 0 || reach(spots[side]!).d < 12) {
      const cost = (s: { x: number; y: number }) => (reach(s).d < 12 ? 1000 : 0) - Math.min(reach(s).d, gap) * 0.1
        + others.filter((o) => o.x > s.x - 6 && o.x < s.x + size.w + 6 && o.y > s.y - 6 && o.y < s.y + size.h + 6).length;
      side = spots.reduce((best, s, i) => (cost(s) < cost(spots[best]!) ? i : best), 0);
    }
    const spot = spots[side]!;
    const end = reach(spot);
    el.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
    svg.style.display = '';
    svg.classList.toggle('faint', faint);
    line.setAttribute('x1', at.x.toFixed(1));
    line.setAttribute('y1', at.y.toFixed(1));
    line.setAttribute('x2', end.x.toFixed(1));
    line.setAttribute('y2', end.y.toFixed(1));
  }

  // Esc, or a click anywhere outside the host, closes it. The host decides about clicks on itself.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.hidden && !document.querySelector('dialog[open]')) { e.preventDefault(); close(); }
  });
  document.addEventListener('click', (e) => { if (!el.hidden && !host.contains(e.target as Node) && !(e.target as Element).closest('[data-keeps-card]')) close(); });

  return { el, open, close, place, get isOpen() { return !el.hidden; } };
}

/** The small name label that follows a hovered point. */
export function createTip(host: HTMLElement) {
  const el = document.createElement('div');
  el.className = 'tip';
  el.setAttribute('aria-hidden', 'true');
  el.hidden = true;
  host.append(el);
  return {
    el,
    show(text: string, x: number, y: number) {
      if (el.textContent !== text) el.textContent = text;
      el.hidden = false;
      const half = el.offsetWidth / 2;
      const left = Math.max(half + 2, Math.min(host.clientWidth - half - 2, x));
      const above = y > el.offsetHeight + 14;
      el.style.transform = `translate(${left.toFixed(1)}px, ${(above ? y - 12 : y + 14).toFixed(1)}px) translate(-50%, ${above ? '-100%' : '0'})`;
    },
    hide() { el.hidden = true; },
  };
}
