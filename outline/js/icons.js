const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const BACK = svg('<path d="M15 5l-7 7 7 7"/>');
export const HINT = svg('<path d="M9 18h6M10 21h4"/><path d="M8.5 15a6 6 0 1 1 7 0c-.6.5-.9 1-.9 1.6V18H9.4v-1.4c0-.6-.3-1.1-.9-1.6z"/>');
export const SLIDERS = svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>');
const STAR = '<path d="M12 2.6l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5L2.6 9.4l6.6-.8z"/>';
export const stars = n => `<svg class="ol-stars" viewBox="0 0 72 24" aria-hidden="true">${[0, 1, 2].map(i =>
  `<g transform="translate(${i * 24} 0)" class="${i < n ? 'on' : ''}">${STAR}</g>`).join('')}</svg>`;
