// Home page: choose a game, install to the home screen, move progress between devices.
import { ready } from './shared/pwa.js';
import { h, dialog, toast } from './shared/ui.js';
import { makeCode, readCode, restore } from './shared/backup.js';
import { itemURL } from './goods/js/items.js';
import { getProgress } from './goods/js/progress.js';
import { solvedIn } from './outline/js/progress.js';
import { load } from './shared/store.js';

const $ = id => document.getElementById(id);
$('shelf').append(...['rubber-duck', 'rubber-duck', 'strawberry'].map(id => h('img', { src: itemURL(id), alt: '' })));

function showProgress() {
  const { top } = getProgress();
  if (top > 1) $('goods-status').textContent = `You are on level ${top}`;
  if (load('flow:progress', null)) $('flow-status').textContent = 'Carry on where you left off';
  const named = new Set(['easy', 'medium', 'hard'].flatMap(d => Object.keys(solvedIn(d)))).size;
  if (named) $('outline-status').textContent = `${named} of 197 countries named`;
  const flags = load('flags:progress', null)?.p, found = flags ? Object.values(flags).join('').replace(/[^1-6]/g, '').length : 0;
  if (found) $('flags-status').textContent = `${found} ${found === 1 ? 'flag' : 'flags'} found`;
  const won = load('arcade', null)?.tickets;
  if (won > 0) $('arcade-status').textContent = `${won} ${won === 1 ? 'ticket' : 'tickets'} to spend`;
}
showProgress();
addEventListener('pageshow', showProgress);

ready.then(ok => { if (ok) $('offline').textContent = 'Saved for playing offline.'; });

// Installing. Android and desktop Chrome offer a prompt; iPhone and iPad need the Share menu.
let prompt = null;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('install').hidden = installed;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').addEventListener('click', () => {
  if (prompt) { prompt.prompt(); prompt = null; return; }
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const steps = apple
    ? ['Open this page in Safari.', 'Tap the Share button.', 'Choose "Add to Home Screen", then "Add".']
    : ['Open your browser\'s menu.', 'Choose "Install" or "Add to Home screen".'];
  dialog({ title: 'Add to home screen', body: h('ol', { class: 'steps' }, steps.map(s => h('li', {}, s))) });
});

$('move').addEventListener('click', async () => {
  const pick = await dialog({
    title: 'Move progress', body: 'Progress is kept on this device. A code copies it to another one.',
    actions: [{ label: 'Copy a code from here', value: 'out', primary: true }, { label: 'Enter a code here', value: 'in' }, { label: 'Cancel', value: null }],
  });
  if (pick === 'out') {
    const box = h('textarea', { class: 'code', readonly: true, 'aria-label': 'Your code' });
    box.value = makeCode();
    const copy = await dialog({ title: 'Your code', body: h('div', {}, h('p', {}, 'Send this to the other device, then choose "Enter a code here" on it.'), box),
      actions: [{ label: 'Copy code', value: true, primary: true }, { label: 'Close', value: false }] });
    if (copy) navigator.clipboard.writeText(box.value).then(() => toast('Code copied'), () => toast('Could not copy the code'));
  } else if (pick === 'in') {
    const box = h('textarea', { class: 'code', 'aria-label': 'Paste the code', placeholder: 'Paste the code' });
    const go = await dialog({ title: 'Enter a code', body: h('div', {}, box, h('p', {}, 'This replaces the progress on this device.')),
      actions: [{ label: 'Replace progress', value: true, primary: true }, { label: 'Cancel', value: false }] });
    if (!go) return;
    const data = readCode(box.value);
    if (!data) { toast('That code is not complete. Nothing was changed.', 3000); return; }
    restore(data);
    location.reload();
  }
});
