// What the list and builder pages share (their look is in src/page.css): elements, the details
// that sit beside a list or open in a sheet over it, and the Filter button phones get.

/** An element with attributes (null and false are left out; onclick and the like take a function) and children: text, nodes or arrays of them. */
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((k) => k != null && k !== false && k !== ''));
  return e;
}

/** Whether the details have a column beside the list (the same width as in page.css). */
export const beside = matchMedia('(min-width: 1280px)');

/** The counts beside a page's title: [[5, 'open now'], …]. */
export const stats = (list) => list.map(([n, what]) => el('span', {}, el('b', {}, String(n)), ` ${what}`));

/**
 * One set of details, shown in `side` where there's room beside the list and otherwise in a sheet
 * that open() brings up. `content` is the element to fill; it moves between the two by itself.
 */
export function panel(side, label) {
  const content = el('div', { class: 'pg-panel' });
  const shut = el('button', { type: 'button', class: 'pg-shut', 'aria-label': 'Close' }, el('span', { 'aria-hidden': 'true' }, '×'));
  const sheet = el('dialog', { class: 'pg-sheet', 'aria-label': label }, shut);
  document.body.append(sheet);
  const settle = () => { if (!sheet.open) (beside.matches && side ? side : sheet).append(content); };
  shut.addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); }); // the backdrop
  sheet.addEventListener('close', () => { sheet.style.transform = ''; settle(); });
  beside.addEventListener('change', () => { if (sheet.open) sheet.close(); else settle(); });
  pullDown(sheet);
  settle();
  // the column reaches from where it starts to the foot of the window, so its buttons are always in view
  const fit = () => { if (beside.matches && side) side.style.maxHeight = `${Math.max(Math.min(560, innerHeight - 32), innerHeight - Math.max(16, side.getBoundingClientRect().top) - 16)}px`; };
  for (const e of ['scroll', 'resize']) addEventListener(e, fit, { passive: true });
  if (side) new ResizeObserver(fit).observe(side.parentElement);
  return {
    content, sheet,
    open() { sheet.append(content); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; },
    close() { sheet.close(); },
  };
}

/** Pulling a sheet down with a finger closes it, once it's scrolled to its top. */
function pullDown(sheet) {
  let from = null, by = 0;
  sheet.addEventListener('touchstart', (e) => {
    from = matchMedia('(max-width: 899px)').matches && e.touches.length === 1 && sheet.scrollTop <= 0 ? e.touches[0].clientY : null;
    by = 0;
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (from === null) return;
    by = e.touches[0].clientY - from;
    if (by < 0 || sheet.scrollTop > 0) { from = null; by = 0; }
    sheet.style.transform = by > 0 ? `translateY(${by}px)` : '';
  }, { passive: true });
  for (const end of ['touchend', 'touchcancel']) sheet.addEventListener(end, () => { from = null; if (by > 90) sheet.close(); else sheet.style.transform = ''; });
}

/** A button that is one of a set. `id` is how redraw() finds it again. */
export const choice = (id, on, cls, onclick, ...kids) => el('button', { type: 'button', class: cls, 'data-pick': id, 'aria-pressed': String(on), onclick }, kids);

/** Runs `draw`, then gives the focus back to the control (by its data-pick) that had it. */
export function redraw(draw) {
  const had = document.activeElement?.dataset.pick;
  draw();
  if (had) document.querySelector(`[data-pick="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}

/** Copies text and says so on its button. Where copying is blocked, the text comes up to be copied by hand. */
export async function copy(text, button) {
  said ??= document.body.appendChild(el('span', { class: 'sr', role: 'status' }));
  try { await navigator.clipboard.writeText(text); } catch { prompt('Copy this:', text); return; }
  const was = button.textContent;
  button.textContent = '✓ Copied';
  said.textContent = 'Copied';
  setTimeout(() => { button.textContent = was; said.textContent = ''; }, 1800);
}
let said; // tells screen readers

/** The up and down arrows move through a list's rows, taking the details along where they're beside it. */
export function arrowKeys(list) {
  list.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const names = [...list.querySelectorAll('.pg-open')];
    const at = names.indexOf(document.activeElement);
    const next = step && at >= 0 && names[at + step];
    if (!next) return;
    e.preventDefault();
    next.focus();
    if (beside.matches) next.click();
  });
}

/** Marks the row (by its data-id) whose details are showing. */
export function mark(list, id) {
  for (const r of list.querySelectorAll('.pg-row')) {
    const on = r.dataset.id === String(id);
    r.classList.toggle('on', on);
    r.querySelector('.pg-open')?.setAttribute('aria-current', String(on));
  }
}

/**
 * A row of tabs: role="tab" buttons, each naming its panel in aria-controls. `onpick(id)` hears which
 * panel was asked for, by a click or the arrow keys; the function that comes back shows one.
 */
export function tabs(box, onpick) {
  const all = [...box.querySelectorAll('[role=tab]')];
  const idOf = (t) => t.getAttribute('aria-controls');
  box.addEventListener('click', (e) => { const t = e.target.closest('[role=tab]'); if (t) onpick(idOf(t)); });
  box.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = all[(all.indexOf(e.target.closest('[role=tab]')) + step + all.length) % all.length];
    onpick(idOf(next));
    next.focus();
  });
  return (id) => {
    for (const t of all) {
      const on = idOf(t) === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(idOf(t)).hidden = !on;
    }
  };
}

/**
 * A button (`box`'s first child) whose choices drop down under it. Phones show the ones among a list's
 * filters in the filter panel instead. The function that comes back opens it (true) or shuts it.
 */
export function menu(box) {
  const button = box.firstElementChild;
  const set = (on) => { box.classList.toggle('open', on); button.setAttribute('aria-expanded', String(on)); };
  button.addEventListener('click', () => set(!box.classList.contains('open')));
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) set(false); });
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) set(false); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('open')) { set(false); button.focus(); } });
  return set;
}

/** Phones keep the filters behind a button, which says how many are on. */
export function filterButton(button, filters) {
  const search = button.parentElement.querySelector('input[type=search]');
  if (search && matchMedia('(max-width: 899px)').matches) search.placeholder = 'Search';
  button.addEventListener('click', () => { button.setAttribute('aria-expanded', String(filters.classList.toggle('open'))); });
  return (n) => { button.replaceChildren('Filter', ...(n ? [el('span', { class: 'n' }, String(n))] : [])); };
}

/**
 * A shop's or site's picture. `width` asks Shopify for a copy that size, and `small` is the address
 * of another small copy; if that's refused the original is tried, and if nothing loads `text`
 * stands in for it.
 */
export function picture(src, cls, { alt = '', width = 0, small = null, text = '' } = {}) {
  const blank = () => el('span', { class: cls, 'aria-hidden': text ? null : 'true' }, text);
  if (!src) return blank();
  const full = src.replace(/^https?:\/\/imgur\.com\//, 'https://i.imgur.com/'); // imgur's page links aren't images
  let first = small ?? full;
  if (width && /cdn\.shopify\.com|\/cdn\/shop\//.test(full)) {
    const u = new URL(full);
    u.searchParams.set('width', width);
    first = u.href;
  }
  const img = el('img', { class: cls, alt, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', src: first });
  img.addEventListener('error', () => { if (img.src !== full && first !== full) { first = full; img.src = full; } else img.replaceWith(blank()); });
  return img;
}
