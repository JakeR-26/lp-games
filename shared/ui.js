// Small shared UI helpers: element builder, modal dialog, toast, settings sheet.
import { settings } from './store.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}

/** Show a modal. actions: [{label, value, primary}]. Resolves to the chosen value, or dismissValue on Escape. */
export function dialog({ title, body, actions = [{ label: 'OK', value: true, primary: true }], dismissable = true, dismissValue = null, className = '' }) {
  return new Promise(resolve => {
    const dlg = h('dialog', { class: `lp-dialog ${className}` });
    const finish = v => { dlg.close(); dlg.remove(); resolve(v); };
    dlg.append(
      h('h2', {}, title),
      h('div', { class: 'lp-dialog-body' }, body ?? ''),
      h('div', { class: 'lp-dialog-actions' }, actions.map(a =>
        h('button', { class: `lp-btn ${a.primary ? 'primary' : ''}`, type: 'button', onclick: () => finish(a.value) }, a.label))),
    );
    dlg.addEventListener('cancel', e => { e.preventDefault(); if (dismissable) finish(dismissValue); });
    document.body.append(dlg);
    dlg.showModal();
  });
}

let toastEl;
export function toast(text, ms = 1800) {
  toastEl?.remove();
  toastEl = h('div', { class: 'lp-toast', role: 'status' }, text);
  document.body.append(toastEl);
  const mine = toastEl;
  setTimeout(() => mine.remove(), ms);
}

const LABELS = {
  sound: 'Sound', haptics: 'Vibration',
  timer: 'Timer (turn off to play relaxed)',
  labels: 'Letters on colours',
};
/** Settings sheet. names: which settings to show, e.g. ['sound','haptics','timer'] */
export function settingsDialog(names) {
  const rows = names.map(n => h('label', { class: 'lp-toggle' }, h('span', {}, LABELS[n]),
    h('input', { type: 'checkbox', checked: settings.get(n), onchange: e => settings.set(n, e.target.checked) })));
  return dialog({ title: 'Settings', body: h('div', {}, rows), actions: [{ label: 'Done', value: true, primary: true }] });
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
