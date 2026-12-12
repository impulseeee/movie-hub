import {films} from './catalog.js';
import { $, icon, esc, encode, decode, time, viewed, clearHistory, saved, saveButton, toggleSaved } from './ui.js';
import {archiveSearch, nasaSearch, tvSearch, platforms} from './providers.js';
import {play, stop} from './player.js';

const index = new Map([...viewed,...saved,...films.map(f=>[f.id,f])]);
const view = $('#view');
const player = $('#player');
const suggestions = $('#suggestions');
const input = $('#q');
const routes = {film:'电影', animation:'动画', docs:'纪录片', library:'片库', history:'观看历史', saved:'我的收藏', picks:'精选推荐', chinese:'华语经典'};
const shelves = [
  ['picks','flame','spring sherlock sintel goddess cosmos night'],
  ['chinese','film','town fan road goddess queen fruit'],
  ['animation','star','bunny charge coffee sprite agent wing'],
  ['docs','planet','earthrise insight hole hubble artemis parker'],
  ['film','film','steel general metropolis gold detour nosferatu']
];
const slides = ['steel','spring','sintel','earthrise'];
let slide = 0;
let route;
let controller;
let filter = '全部';
let sort = '推荐顺序';
let section = 'local';
let touch;

document.querySelectorAll('[data-icon]').forEach(e=>{ e.innerHTML=icon(e.dataset.icon); });
document.addEventListener('error', e=>{
  if (e.target.matches?.('.art img')) {
    const img=e.target;
    img.hidden=true;
    const label=document.createElement('span');
    label.className='fallback';
    label.textContent=img.closest('.card').querySelector('.card-name').textContent;
    img.after(label);
  }
},true);

const lookup = ids => ids.split(' ').map(id=>index.get(id));
const listFor = store => [...store.keys()].reverse().map(id=>index.get(id)).filter(Boolean);
const isStarted = id => {
  const entry = viewed.get(id);
  return entry && entry.position>=3 && entry.position<entry.duration-5;
};

function card(f, eager=false) {
  const external = Boolean(f.link);
  const url=external?f.link:'#watch/'+encode(f.id);
  const entry = viewed.get(f.id);
  const secs = entry?.duration||f.duration;
  const overlay = external?f.label:secs?time(secs):'播放';
  const text = [f.year, external?'TVmaze':f.tags?.join(' / ')||f.provider].filter(Boolean).map(esc).join(' · ');
  const progress=entry?.duration?Math.max(0,Math.min(100,entry.position/entry.duration*100)):0;
  const poster = f.image || (!f.link && !f.id.includes(':') ? 'images/'+f.id+'.webp' : '');
  return `<a class="card" href="${esc(url)}" ${external?'target="_blank" rel="noopener noreferrer"':'data-watch'}
      aria-label="${external?esc(f.label):'播放'} ${esc(f.title)}" title="${esc(f.title)}">
    <span class="art">
      ${poster?`<img src="${esc(poster)}" alt="" loading="${eager?'eager':'lazy'}" referrerpolicy="no-referrer">`:`<span class="fallback">${esc(f.title)}</span>`}
      <span class="hover">${icon(external?'external':'play')}</span>
      <span class="stamp">${esc(overlay)}</span>
      ${progress ? `<span class="progress" style="width:${progress}%"></span>`:''}
    </span>
    <span class="card-name">${esc(f.title)}</span>
    <span class="caption">${text}</span>
  </a>`;
}
const grid = (rows, eager=false) => `<div class="grid">${rows.map(f=>card(f,eager)).join('')}</div>`;
const more = (key,title='查看全部')=>`<a href="#${key}">${title} ${icon('right')}</a>`;
function shelf(key, symbol, tracks, eager=false) {
  return `<section class="shelf"><div class="shelf-title"><h2>${icon(symbol)}${routes[key]}</h2>${more(key)}</div>${grid(tracks,eager)}</section>`;
}

function showSlide(n) {
  slide = (n+slides.length)%slides.length;
  const f=index.get(slides[slide]);
  const container=$('.hero');
  const focused = container.contains(document.activeElement) ? document.activeElement.dataset.step : null;
  container.innerHTML=`<img class="hero-picture" alt="" fetchpriority="high" src="images/${f.id}-wide.webp">
    <div class="intro" aria-live="polite">
      <h1>${f.title}</h1>
      <div class="english">${f.name}</div>
      <div class="meta">${f.year}<i></i>${Math.round(f.duration/60)} 分钟<i></i>${f.tags.join('　/　')}</div>
      <p>${f.summary}</p>
      <div class="actions">
        <button class="primary" data-watch="${f.id}">${icon('play')}${isStarted(f.id)?'继续播放':'立即播放'}</button>
        ${saveButton(f.id,'save')}
      </div>
    </div>
    <div class="controls">
      <div class="dots">${slides.map((id,i)=>`<button aria-label="查看${index.get(id).title}" aria-pressed="${i===slide}" data-slide="${i}"></button>`).join('')}</div>
      <button class="arrow" data-step="-1" aria-label="上一部">${icon('left')}</button>
      <button class="arrow" data-step="1" aria-label="下一部">${icon('right')}</button>
    </div>`;
  if (focused) container.querySelector(`[data-step="${focused}"]`).focus({preventScroll:true});
}

function home() {
  view.className='home';
  view.innerHTML=`<section class="hero" aria-label="推荐影片"></section>` +
    shelves.map(([page,symbol,ids],i)=>shelf(page,symbol,lookup(ids),i===0)).join('');
  showSlide(slide);
  const hero=$('.hero');
  hero.addEventListener('touchstart',e=>{touch=e.touches[0];},{passive:true});
  hero.addEventListener('touchend',e=>{
    if (!touch) return;
    const dx=e.changedTouches[0].clientX-touch.clientX;
    const dy=e.changedTouches[0].clientY-touch.clientY;
    if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5) showSlide(slide+(dx<0?1:-1));
    touch=null;
  });
}

function collection() {
  const isHistory=route==='history';
  const items=listFor(isHistory?viewed:saved);
  const option=isHistory ? (items.length?'<button class="outline" data-clear>清空历史</button>':'') :
    '<a href="classic.html#/favs">经典版收藏 ›</a>';
  view.innerHTML=`<div class="row"><h1>${routes[route]}</h1>${option}</div>` +
    (items.length ? grid(items) : `<div class="empty">${icon(isHistory?'history':'bookmark')}${isHistory?'还没有观看记录':'还没有收藏影片'}<a href="#library">浏览片库</a></div>`);
}

function library(selection) {
  section=['archive','nasa'].includes(selection) ? selection : 'local';
  const tabs=route!=='library'?'':`<div class="row tabs">${[['local','站内精选'],['archive','开放馆藏'],['nasa','NASA 影像']].map(([val,name])=>
    `<a href="#library/${val}" ${section===val?'aria-current="page"':''}>${name}</a>`).join('')}</div>`;
  const all = route==='chinese' ? lookup(shelves[1][2]) : routes[route] && ['film','animation','docs'].includes(route) ?
    films.filter(f=>f.type===routes[route]) : [...films];
  const heading=`<div class="row"><h1>${routes[route]}${section==='local'?`<span class="sub">${all.length} 部</span>`:''}</h1>
    ${section==='local' ? `<select id="sort" aria-label="排序">${['推荐顺序','最新上映','最早上映','片长从短到长'].map(name=>`<option ${sort===name?'selected':''}>${name}</option>`).join('')}</select>`:''}</div>`;
  if (section!=='local') {
    view.innerHTML=heading+tabs+`<div id="${section}"></div>`;
    remote(section, '', 1);
    return;
  }
  const labels=['全部',...new Set(all.flatMap(f=>f.tags))];
  if (!labels.includes(filter)) filter='全部';
  let items=all.filter(f=>filter==='全部'||f.tags.includes(filter));
  if (sort==='最新上映') items.sort((a,b)=>b.year-a.year);
  if (sort==='最早上映') items.sort((a,b)=>a.year-b.year);
  if (sort==='片长从短到长') items.sort((a,b)=>a.duration-b.duration);
  view.innerHTML=heading+tabs+`<div class="chips">${labels.map(t=>`<button class="chip" data-filter="${t}" aria-pressed="${filter===t}">${t}</button>`).join('')}</div>`+grid(items);
  $('#sort').onchange=e=>{sort=e.target.value;library();};
}

function localSearch(query) {
  const words=query.toLocaleLowerCase().split(/\s+/);
  return films.filter(f=>{
    const haystack=[f.title,f.name,f.author,f.provider,f.type,f.year,...f.tags,f.summary].join(' ').toLocaleLowerCase();
    return words.every(word=>haystack.includes(word));
  });
}
const services = {
  archive:['开放馆藏 · Internet Archive',archiveSearch],
  nasa:['NASA 影像',nasaSearch],
  tv:['剧集资料 · TVmaze',(q,p,signal)=>tvSearch(q,signal)]
};
async function remote(key,query,page) {
  const target=$('#'+key);
  const [title,search] = services[key];
  const signal=controller.signal;
  target.hidden=false;
  target.innerHTML=`<h2>${title}</h2><div class="notice" role="status">正在搜索…</div>`;
  try {
    const {items,total} = await search(query,page,signal);
    if(signal.aborted) return;
    items.filter(f=>f.id).forEach(f=>{ if (!index.get(f.id)?.streams) index.set(f.id,f); });
    const totalPages=Math.ceil(total/12);
    const pageButtons=totalPages>1?`<div class="pager">
      <button class="outline" data-page="${page-1}" ${page<=1?'disabled':''}>上一页</button>
      <span>${page} / ${totalPages}</span>
      <button class="outline" data-page="${page+1}" ${page>=totalPages?'disabled':''}>下一页</button></div>`:'';
    target.hidden=items.length===0 && Boolean(query);
    target.innerHTML=`<h2>${title}<span class="sub">${Number(total).toLocaleString()} ${key==='tv'?'部 · 站外查看':'条'}</span></h2>`+
      (items.length?grid(items):'<div class="notice">暂时没有更多影片</div>')+pageButtons;
  } catch {
    if(signal.aborted) return;
    target.innerHTML=`<h2>${title}</h2><div class="notice">暂时无法连接此来源。 <button data-page="${page}">重新加载</button></div>`;
  }
  target.querySelectorAll('[data-page]').forEach(btn=>btn.onclick=()=>{
    remote(key,query,Number(btn.dataset.page));
    target.scrollIntoView({block:'start'});
  });
}

function search(query) {
  const items=localSearch(query);
  const links=platforms.map(([name,base])=>`<a class="chip" href="${base}${encode(query)}" target="_blank" rel="noopener noreferrer">${name}${icon('external')}</a>`).join('');
  view.innerHTML=`<div class="row"><h1>“${esc(query)}” 的搜索结果</h1><a href="classic.html#/search/${encode(query)}">在经典版搜索 ›</a></div>
    ${items.length?`<section class="shelf"><h2>站内精选<span class="sub">${items.length} 部</span></h2>${grid(items)}</section>`:
      '<div class="muted">站内精选暂无匹配影片，可在下方平台或在线馆藏中查找。</div>'}
    <section class="platforms"><div class="row"><h2>前往平台搜索</h2><span class="muted">部分内容需要登录或订阅</span></div><div class="chips">${links}</div></section>
    ${Object.keys(services).map(id=>`<section class="shelf" id="${id}"></section>`).join('')}`;
  Object.keys(services).forEach(key=>remote(key,query,1));
}

function render(keepPosition=false) {
  if (location.hash.startsWith('#/')) {
    location.replace('classic.html'+location.hash);
    return;
  }
  const [path,param]=location.hash.slice(1).split('/');
  if (path==='watch' && param) {
    if (!route) {
      route='home';
      home();
      $('nav a').setAttribute('aria-current','page');
    }
    const id=decode(param);
    const item=index.get(id);
    document.title=(item?.title||'正在播放')+' · MovieHub';
    play(id,item,film=>{index.set(id,film);document.title=film.title+' · MovieHub';});
    return;
  }
  const closing=player.open;
  if (closing) stop();
  const query=path==='search'?decode(param).trim().slice(0,100):'';
  const next=Object.hasOwn(routes,path)?path:query?'search':'home';
  if (route!==next) {filter='全部';sort='推荐顺序';}
  route=next;
  suggestions.hidden=true;
  input.value=query;
  document.title=(routes[route]||query||'在线影院')+' · MovieHub';
  document.querySelectorAll('.header [aria-current]').forEach(a=>a.removeAttribute('aria-current'));
  $(`.header a[href="#${route}"]:not(.logo)`)?.setAttribute('aria-current','page');
  if (closing && query && view.querySelector('.platforms')) return;
  if (closing && route==='library' && section!=='local' && view.querySelector('.tabs')) return;
  controller?.abort();
  controller=new AbortController();
  view.className='page';
  if (route==='home') home();
  else if (route==='search') search(query);
  else if (route==='history'||route==='saved') collection();
  else library(param);
  if (!closing&&!keepPosition) window.scrollTo(0,0);
}

function closePlayer() {
  if (history.state?.backToList) history.back();
  else {
    history.replaceState(null,'','#home');
    render();
  }
}
player.addEventListener('cancel',e=>{e.preventDefault();closePlayer();});
player.addEventListener('click',e=>{
  if(e.target!==player) return;
  const r=player.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) closePlayer();
});

document.addEventListener('click',e=>{
  if (!e.target.closest('#find')||e.target.closest('#suggestions a')) suggestions.hidden=true;
  if (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
  const button=e.target.closest('button,a');
  if (!button) return;
  const d=button.dataset;
  if ('watch' in d) {
    e.preventDefault();
    const hash=button.hash||'#watch/'+encode(d.watch);
    history.pushState({backToList:true},'',hash);
    render(true);
  } else if ('close' in d) closePlayer();
  else if ('save' in d) toggleSaved(index.get(d.save));
  else if ('slide' in d) showSlide(Number(d.slide));
  else if ('step' in d) showSlide(slide+Number(d.step));
  else if ('filter' in d) {filter=d.filter;library();}
  else if ('clear' in d && confirm('清空这台设备上的观看历史和播放进度？')) {clearHistory();collection();}
  else if (button.hash && button.hash===location.hash && !button.target) window.scrollTo(0,0);
});

function suggest() {
  const q=input.value.trim();
  const found=q ? localSearch(q).slice(0,5) : [];
  suggestions.innerHTML=q ? found.map(f=>`<a href="#watch/${encode(f.id)}" data-watch>${esc(f.title)}<span>${f.year} · 直接播放</span></a>`).join('')+
    `<a href="#search/${encode(q)}">全网搜索 “${esc(q)}”</a>` :
    '<strong>热门搜索</strong><div class="chips">'+['钢铁之泪','神女','科幻','喜剧','太空','卓别林'].map(t=>`<a href="#search/${encode(t)}" class="chip">${t}</a>`).join('')+'</div>';
  suggestions.hidden=false;
}
const compact = matchMedia('(max-width:650px)');
function placeholder() {
  input.placeholder=compact.matches && document.activeElement!==input ? '搜索影片' : '搜索影片、导演…';
}
placeholder();
compact.addEventListener('change',placeholder);
input.addEventListener('focus',()=>{ placeholder();suggest(); });
input.addEventListener('blur',placeholder);
input.addEventListener('input',suggest);
input.addEventListener('click',suggest);
$('#find').addEventListener('focusout',e=>{
  if (!e.relatedTarget?.closest('#find')) suggestions.hidden=true;
});
$('#find').addEventListener('submit',e=>{
  e.preventDefault();
  const q=input.value.trim();
  if (!q) {input.focus();suggest();return;}
  suggestions.hidden=true;
  input.blur();
  location.hash='search/'+encode(q);
});
document.addEventListener('keydown',e=>{
  if (player.open) return;
  if (e.key==='Escape') {suggestions.hidden=true;input.blur();}
  if (e.key==='/' && e.target!==input) {e.preventDefault();input.focus();}
});
window.addEventListener('hashchange',()=>render());
render();
