// Official search destinations. Only submit a query when the visitor follows a link.
export const platforms = [
  ['腾讯视频', 'https://v.qq.com/x/search/?q='],
  ['爱奇艺', 'https://so.iqiyi.com/so/q_'],
  ['优酷', 'https://so.youku.com/search_video/q_'],
  ['芒果TV', 'https://so.mgtv.com/so?k='],
  ['哔哩哔哩', 'https://search.bilibili.com/all?keyword='],
  ['西瓜视频', 'https://www.ixigua.com/search/'],
  ['Netflix', 'https://www.netflix.com/search?q='],
  ['Prime Video', 'https://www.primevideo.com/search/?phrase='],
  ['Apple TV', 'https://tv.apple.com/search?term='],
  ['YouTube', 'https://www.youtube.com/results?search_query='],
  ['豆瓣电影', 'https://search.douban.com/movie/subject_search?search_text='],
  ['JustWatch', 'https://www.justwatch.com/cn/search?q='],
];

const ia = 'https://archive.org';
const nasa = 'https://images-api.nasa.gov';
const encode = encodeURIComponent;
const asText = x => String(x ?? '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const year = input => String(input || '').slice(0,4);
export function safeURL(value, domain) {
  try {
    const url = new URL(value);
    if (url.protocol === 'http:') url.protocol = 'https:';
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (domain && url.hostname !== domain && !url.hostname.endsWith('.'+domain)) return '';
    return url.href;
  } catch { return ''; }
}

async function json(url, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 13500);
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, {once:true});
  try {
    const r = await fetch(url, {signal:controller.signal, credentials:'omit', referrerPolicy:'no-referrer'});
    if (!r.ok) throw Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',abort);
  }
}

function archiveFilm(d) {
  const path = encode(d.identifier);
  return {
    id:'ia:'+d.identifier, title:asText(d.title) || d.identifier,
    author:asText(d.creator), year:year(d.year), provider:'Internet Archive',
    source:`${ia}/details/${path}`, image:`${ia}/services/img/${path}`,
    archive:d.identifier, summary:asText(d.description).slice(0,280)
  };
}

export async function archiveSearch(query, page, signal) {
  const words = query.match(/[\p{L}\p{N}]+/gu)?.slice(0,12) || [];
  if (query && !words.length) return {items:[],total:0};
  const q = [
    'mediatype:movies',
    'collection:(feature_films OR silent_films OR Film_Noir OR SciFi_Horror OR classic_tv OR animationandcartoons)',
    '(licenseurl:*creativecommons.org* OR rights:*public*domain*)', 'format:"h.264"',
    ...words.map(w => `(title:"${w}" OR creator:"${w}")`)
  ].join(' AND ');
  const params = new URLSearchParams({q,'fl[]':'title,year,identifier,creator,licenseurl','sort[]':'downloads desc',
    rows:12, page, output:'json'});
  const {response} = await json(`${ia}/advancedsearch.php?${params}`,signal);
  return {items:response.docs.filter(d=>validIA(d.identifier)).map(archiveFilm),total:response.numFound};
}

function nasaFilm(item) {
  const d = item.data[0];
  return {
    id:'nasa:'+d.nasa_id, title:asText(d.title) || d.nasa_id, author:d.center || 'NASA',
    year:year(d.date_created), provider:'NASA',
    source:'https://images.nasa.gov/details/'+encode(d.nasa_id),
    image:safeURL(item.links?.find(l=>l.rel==='preview' && l.render==='image')?.href,'nasa.gov'),
    summary:asText(d.description).slice(0,280), assets:safeURL(item.href,'nasa.gov')
  };
}

const translations = new Map(Object.entries({
  太空:'space',月球:'moon',月亮:'moon',地球:'earth',星空:'stars',银河:'galaxy',银河系:'milky way',
  太阳:'sun',黑洞:'black hole',火星:'mars',宇宙:'universe',航天:'space',火箭:'rocket',木星:'jupiter',
  哈勃:'hubble',阿波罗:'apollo',水星:'mercury',土星:'saturn',金星:'venus',空间站:'space station'
}));
export async function nasaSearch(query, page, signal) {
  const params = new URLSearchParams({q:translations.get(query)||query||'space',media_type:'video',page_size:12,page});
  const {collection} = await json(`${nasa}/search?${params}`,signal);
  return {items:collection.items.map(nasaFilm),total:Math.min(1200,collection.metadata.total_hits)};
}

export async function tvSearch(query, signal) {
  const data = await json('https://api.tvmaze.com/search/shows?q='+encode(query),signal);
  const items = data.slice(0,6).map(({show})=>({
    title:show.name, year:year(show.premiered), provider:'TVmaze', image:safeURL(show.image?.medium,'tvmaze.com'),
    link:safeURL(show.officialSite)||safeURL(show.url,'tvmaze.com'),
    label:safeURL(show.officialSite)?'官方网站':'剧集资料'
  }));
  return {items,total:items.length};
}

const validIA = id => typeof id === 'string' && /^[\w.-]{1,180}$/.test(id) && !/^\.+$/.test(id);
export async function resolveRemote(id, signal, cached) {
  if (id.startsWith('ia:') && validIA(id.slice(3))) {
    const key = id.slice(3);
    const data = await json(`${ia}/metadata/${encode(key)}`,signal);
    const m = data.metadata;
    if (!m || m['access-restricted-item'] === 'true' || data.is_dark ||
        !(/creativecommons\.org/i.test(m.licenseurl)||/public.*domain/i.test(m.rights))) {
      throw Error('此馆藏暂未开放播放');
    }
    const film = archiveFilm({...m,identifier:key});
    const files = data.files.filter(f=>!f.private && /\.mp4$/i.test(f.name) && !/sample|trailer/i.test(f.name))
      .sort((a,b)=>Number(b.length||0)-Number(a.length||0) || b.size-a.size);
    film.streams = files.slice(0,10).map((file,i)=>[
      (file.height ? file.height+'p' : '视频')+' · '+(i+1),
      `${ia}/download/${encode(key)}/${encode(file.name)}`
    ]);
    return film;
  }
  if (id.startsWith('nasa:')) {
    const key = id.slice(5);
    let film = cached;
    if (!film?.assets) {
      const {collection} = await json(`${nasa}/search?nasa_id=${encode(key)}&media_type=video`,signal);
      film = nasaFilm(collection.items.find(item=>item.data[0].nasa_id===key));
    }
    // NASA asset metadata is CORS-enabled even when a video's collection.json is not.
    let links;
    try {
      const assets = await json(nasa+'/asset/'+encode(key),signal);
      links = assets.collection.items.map(f=>f.href);
    } catch (err) {
      if (signal.aborted || !film.assets) throw err;
      links = await json(safeURL(film.assets,'nasa.gov'),signal);
    }
    const files = [...new Set(links.map(l=>safeURL(l,'nasa.gov')).filter(l=>/\.mp4$/i.test(l)))];
    const names = {medium:'标准',large:'高清',small:'流畅',mobile:'移动端',orig:'原始'};
    const streams = Object.entries(names).flatMap(([key,name])=>
      files.filter(l=>l.endsWith('~'+key+'.mp4')).map(l=>[name,l]));
    if (!streams.length && files.length) streams.push(['标准',files[0]]);
    return {...film,streams};
  }
  throw Error('找不到影片');
}
