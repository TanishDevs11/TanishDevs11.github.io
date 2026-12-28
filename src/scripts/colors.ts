/** Theme tokens for canvas drawing, read from the stylesheet so the colours live in one place. */
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string) => css.getPropertyValue(`--${name}`).trim();
  return { ground: get('ground'), panel: get('panel'), line: get('line'), text: get('text'), muted: get('muted'), holds: get('holds'), fails: get('fails'), chain: [get('proteins'), get('chain-end')] as const, heavy: get('heavy'), pale: get('pale'), data: get('data') };
}
/** Accepts #abc too, because the build shortens colours in the stylesheet. */
const rgb = (hex: string) => { const h = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
/** Mix two hex colours, giving a hex colour: 0 is `a`, 1 is `b`. */
export function mix(a: string, b: string, t: number) {
  const [p, q] = [rgb(a), rgb(b)];
  return `#${p.map((v, i) => Math.round(v + (q[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** Size a canvas to its box in real pixels and return a context that draws in CSS pixels. */
export function sharpen(canvas: HTMLCanvasElement, w: number, h: number) {
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const g = canvas.getContext('2d')!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return g;
}
