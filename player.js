import { $, icon, esc, encode, toast, saveButton, remember, viewed, time } from './ui.js';
import { resolveRemote } from './providers.js';

const dialog = $('#player');
const closeButton = `<button data-close title="关闭" aria-label="关闭播放器">${icon('close')}</button>`;
let current, video, request, messageTimer;
let startAt = 0;
let lastPosition = -1;

function persist(force=false) {
  if (!current || !video || !Number.isFinite(video.duration) || video.currentTime<0.01) return;
  const pos = video.currentTime;
  if (!force && Math.abs(pos-lastPosition)<4 && lastPosition!==-1) return;
  lastPosition = pos;
  remember(current, pos, video.duration);
}

export function stop() {
  persist(true);
  request?.abort();
  clearTimeout(messageTimer);
  current = null;
  if (video) {
    const old = video;
    video = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
  }
  dialog.close();
  dialog.replaceChildren();
}

function note(text, retry=false) {
  const el = $('#media-note');
  if (!el) return;
  el.innerHTML = esc(text)+(retry?'<button data-retry>重新加载</button>':'');
}

function chooseStream(index, resume=false) {
  if (video) {
    persist(true);
    if (video.currentTime>0) startAt = video.currentTime;
    const old=video;
    video=null;
    old.pause();
    old.removeAttribute('src');
    old.load();
  }
  const film = current;
  const container = $('.screen');
  clearTimeout(messageTimer);
  note('');
  if (index==='embed') {
    container.innerHTML = `<iframe title="${esc(film.title)}" src="https://archive.org/embed/${encode(film.archive)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    note('馆藏播放器单独管理进度。');
    return;
  }
  if (!film.streams[index]) {
    note('暂无可播放的视频文件，可从下方进入来源页面。');
    return;
  }

  const media=document.createElement('video');
  video=media;
  media.controls=true;
  media.playsInline=true;
  media.setAttribute('aria-label',film.title);
  container.replaceChildren(media);
  const active = fn => () => { if (video===media) fn(); };
  media.addEventListener('loadedmetadata',active(()=>{
    if (startAt>=3 && startAt<media.duration-5) {
      media.currentTime=startAt;
      if (resume) toast('已续播至 '+time(startAt));
    }
  }));
  media.addEventListener('timeupdate',active(()=>persist()));
  for (const event of ['pause','seeked','ended']) media.addEventListener(event,active(()=>persist(true)));
  media.addEventListener('playing',active(()=>{ clearTimeout(messageTimer); note(''); }));
  media.addEventListener('error',active(()=>{
    clearTimeout(messageTimer);
    note('视频加载失败，请切换线路或打开下方的来源页面。',true);
  }));
  messageTimer = setTimeout(active(()=>note('片源响应较慢，可以尝试其他线路。',true)),15000);
  media.src=film.streams[index][1];
  media.play().catch(active(()=>{
    if (!media.error) {
      clearTimeout(messageTimer);
      note('请点击视频中的播放按钮开始观看。');
    }
  }));
}

async function share() {
  try {
    await navigator.clipboard.writeText(location.href);
    toast('影片链接已复制');
  } catch {
    window.prompt('复制影片链接', location.href);
  }
}

export async function play(id, item, onResolved) {
  if (dialog.open) stop();
  const load = new AbortController();
  request=load;
  dialog.innerHTML = `<div class="player-head"><h2 id="playing">${esc(item?.title||'加载影片')}</h2>${closeButton}</div>
    <div class="empty" role="status">正在连接片源…</div>`;
  dialog.showModal();
  let film = item;
  if (!film?.streams) {
    try {
      film = await resolveRemote(id,load.signal,item);
      if (load.signal.aborted) return;
      onResolved(film);
    } catch {
      if (load.signal.aborted) return;
      $('.empty').innerHTML = `暂时无法加载此影片<button class="outline" data-load>重试</button>${item?`<a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">查看来源</a>`:''}`;
      $('[data-load]').onclick=()=>play(id,item,onResolved);
      return;
    }
  }
  current = film;
  lastPosition=-1;
  const entry=viewed.get(id);
  startAt = entry && entry.position<entry.duration-5 ? entry.position : 0;
  const details = [film.year,film.type,...(film.tags||[])].filter(Boolean).map(esc).join(' · ');
  const choices = film.streams.map(([name],i)=>`<option value="${i}">${esc(name)}</option>`);
  if (film.archive) choices.push('<option value="embed">馆藏播放器</option>');
  dialog.innerHTML = `<div class="player-head"><h2 id="playing">${esc(film.title)}</h2>${closeButton}</div>
    <div class="screen"></div><div id="media-note" role="status"></div>
    <div class="information">
      <div class="player-actions">
        <div class="byline">${details} ${details?' · ':''}<a href="${esc(film.source)}" target="_blank" rel="noopener noreferrer">${esc(film.provider)} ${icon('external')}</a></div>
        <div class="player-tools">
          ${choices.length>1?`<select id="quality" aria-label="切换清晰度或线路">${choices.join('')}</select>`:''}
          ${saveButton(id)}<button id="share">${icon('share')}分享</button>
        </div>
      </div>
      <p>${esc(film.summary)}</p>
      <p class="byline">${[film.name,film.author].filter(Boolean).map(esc).join(' · ')}</p>
    </div>
    <div class="dialog-toast" role="status"></div>`;
  $('#share').onclick=share;
  $('#quality')?.addEventListener('change',e=>chooseStream(e.target.value));
  $('#media-note').onclick=e=>{ if(e.target.closest('[data-retry]')) chooseStream($('#quality')?.value||0); };
  chooseStream(film.streams.length ? 0 : film.archive ? 'embed' : 0,true);
  dialog.scrollTop=0;
}

window.addEventListener('pagehide',()=>persist(true));
document.addEventListener('visibilitychange',()=>{if (document.hidden) persist(true);});
dialog.addEventListener('keydown',e=>{
  if (!video || e.target.closest('button,select,video,input')) return;
  if (e.code==='Space') {
    e.preventDefault();
    if (video.paused) video.play().catch(()=>{}); else video.pause();
  }
});
