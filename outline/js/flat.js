// The flat map, drawn as SVG. globe.js has the same functions, so a level does not care which it gets.
import { drawCountry } from './map.js';

export const svgEl = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };

/** top: pixels at the top of the host that buttons cover. show(look) changes how much of the world is seen. */
export function createFlat(host, { world, id, look, top }) {
  const el = svgEl('svg', { class: 'ol-map', role: 'img' });
  host.append(el);
  let width = 0, height = 0;
  function draw() {
    if (!width || !height) return;
    const { land, target, specks, lens } = drawCountry(world, id, look, width, height, top);
    el.setAttribute('viewBox', `0 0 ${width} ${height}`);
    el.replaceChildren(
      svgEl('path', { class: 'land', d: land }),
      svgEl('path', { class: `target${specks ? ' specks' : ''}`, d: target }),
      ...(lens ? [
        svgEl('circle', { class: 'ring', cx: lens.cx, cy: lens.cy, r: lens.dot }),
        svgEl('circle', { class: 'glass', cx: lens.x, cy: lens.y, r: lens.r }),
        svgEl('path', { class: `target${lens.specks ? ' specks' : ''}`, d: lens.d }),
      ] : []));
  }
  return {
    el,
    resize(w, h) { width = w; height = h; draw(); },
    show(next) { look = next; draw(); },
    destroy() { el.remove(); },
  };
}
