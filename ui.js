export const $ = selector => document.querySelector(selector);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const encode = encodeURIComponent;
export function decode(v) { try { return decodeURIComponent(v || ''); } catch { return ''; } }
export function time(sec) {
  const t = Math.floor(sec || 0);
  return [Math.floor(t/3600), Math.floor(t%3600/60).toString().padStart(2,'0'), (t%60).toString().padStart(2,'0')].join(':');
}
const icons = {
  search:'<circle cx="10.4" cy="10.4" r="7.8"/><path d="m16 16 5 5"/>',
  history:'<path d="M2 5v5h5M2.5 10A10 10 0 1 1 3 17M12 6v6l4 3"/>',
  bookmark:'<path d="M5 21.7V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v17.7l-7-5.3z"/>',
  play:'<path d="M5 4q0-2 2-1l14 8q1.7 1 0 2L7 21q-2 1-2-1Z" fill="currentColor" stroke="none"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  check:'<path d="m4 13 5 5L20 6"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  flame:'<path stroke="none" fill="currentColor" d="M8.6 23C.5 20.4 1.5 12.8 6.1 8.1 8.7 5.5 9.1 3.6 9 .8c4 .9 6.2 5.3 6.1 9 1.6-.8 2.4-1.9 2.8-3.4 6.6 9.8 2.3 14.8-2.4 16.5 1.4-2.4 1-5.5-.8-7.6.1 1.5-1.1 2.5-2.2 2.7.7-2-.1-4.2-1.2-5.6-.2 4.2-5.9 5.1-2.7 10.6Z"/>',
  film:'<rect x="2.5" y="3" width="19" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 9h4m-4 6h4M17 9h4m-4 6h4"/>',
  star:'<path d="m12 2 3.2 6.5 7.1 1-5.1 5.1 1.2 7.2-6.4-3.5-6.4 3.5 1.2-7.2-5.1-5.1 7.1-1Z"/>',
  planet:'<circle cx="12" cy="12" r="8"/><path d="M4 12Q-4 23 12 15T20 8"/>',
  external:'<path d="M6 18 18 6M8 6h10v10"/>',
  share:'<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3m-6 7 6 3"/>',
  close:'<path d="M5 5 19 19M19 5 5 19"/>'
};
export const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
let timer;
export function toast(msg) {
  const target = $('.dialog-toast') || $('#toast');
  target.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(()=>{ target.textContent = ''; },2100);
}
function read(key) {
  try { return new Map(JSON.parse(localStorage.getItem('mh2_'+key)||'[]')); } catch { return new Map(); }
}
function persist(key,list) {
  try { localStorage.setItem('mh2_'+key, JSON.stringify([...list])); }
  catch { toast('浏览器未允许保存，本次关闭后记录可能丢失'); }
}
export const saved = read('saved');
export const viewed = read('viewed');
function record(film) {
  const {streams, ...details} = film;
  return details;
}
export function remember(film, position, duration) {
  viewed.delete(film.id);
  viewed.set(film.id,{...record(film),position:Math.floor(position),duration:Math.round(duration)});
  if (viewed.size>150) viewed.delete(viewed.keys().next().value);
  persist('viewed',viewed);
}
export function clearHistory() {
  viewed.clear();
  persist('viewed',viewed);
}
export function saveButton(id, cls='') {
  const active = saved.has(id);
  return `<button class="${cls}" data-save="${esc(id)}" aria-pressed="${active}">${icon(active?'check':'plus')}${active?'已收藏':'收藏'}</button>`;
}
export function toggleSaved(film) {
  if (saved.has(film.id)) saved.delete(film.id);
  else saved.set(film.id,record(film));
  persist('saved',saved);
  document.querySelectorAll('button[data-save]').forEach(button=>{
    if (button.dataset.save===film.id) {
      const active = saved.has(film.id);
      button.setAttribute('aria-pressed',active);
      button.innerHTML = icon(active?'check':'plus')+(active?'已收藏':'收藏');
    }
  });
  toast(saved.has(film.id)?'已加入我的收藏':'已取消收藏');
}
