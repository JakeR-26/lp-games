// A short way to write the drawings. Every item stands on y=78 in a 64x80 box, lit from the top left.
//
// draw(line, ...parts): line is the outline colour. A part is [shape, fill, stroke, width]:
//   shape   a path, or 'c x y r', 'e x y rx ry', 'r x y w h corner'
//   fill    a colour, 'light/dark' for a lit side and a shaded right side, 'light//dark' for something round, 0 for none
//   stroke  left out: the item's outline. 0: none. A colour: that colour, `width` wide
// or [transform, [parts]] for parts that are moved or turned together.
const WIDTH = 2.2;

export function draw(line, ...parts) {
  const defs = [];
  const paint = fill => {
    if (!fill) return 'none';
    const [a, b, c] = fill.split('/');
    if (!b && !c) return a;
    const id = `g${defs.length}`;
    defs.push(c
      ? `<radialGradient id="${id}" cx=".36" cy=".32" r=".76"><stop offset=".7" stop-color="${a}"/><stop offset=".75" stop-color="${c}"/></radialGradient>`
      : `<linearGradient id="${id}"><stop offset=".68" stop-color="${a}"/><stop offset=".75" stop-color="${b}"/></linearGradient>`);
    return `url(#${id})`;
  };
  const shape = s => {
    const n = s.slice(2).split(' ');
    if (s[0] === 'c') return `circle cx="${n[0]}" cy="${n[1]}" r="${n[2]}"`;
    if (s[0] === 'e') return `ellipse cx="${n[0]}" cy="${n[1]}" rx="${n[2]}" ry="${n[3]}"`;
    if (s[0] === 'r') return `rect x="${n[0]}" y="${n[1]}" width="${n[2]}" height="${n[3]}" rx="${n[4] || 0}"`;
    return `path d="${s}"`;
  };
  const part = ([s, fill, stroke, width]) => Array.isArray(fill)
    ? `<g transform="${s}">${fill.map(part).join('')}</g>`
    : `<${shape(s)} fill="${paint(fill)}"${stroke === 0 ? ' stroke="none"' : stroke ? ` stroke="${stroke}" stroke-width="${width || WIDTH}"` : ''}/>`;
  const body = parts.map(part).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 80"><defs>${defs.join('')}</defs><g stroke="${line}" stroke-width="${WIDTH}" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
}
/** A soft white streak where the light catches. */
export const shine = (path, width = 4) => [path, 0, '#ffffffb8', width];
