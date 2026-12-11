const language = window.photoMapLocale;
const $ = id => document.getElementById(id);
const home = $('home'), reader = $('reader'), stage = $('stage');
const make = (tag, cls, value) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value != null) el.textContent = value;
  return el;
};
let days, day, photos = [], index = 0, mode = 'home', drag;
const slides = new Map();
const homeSpots = [[18,73],[50,67],[82,74],[82,29],[51,22],[18,30]];
const miniSpots = [[9,64],[25,61],[42,55],[58,47],[75,48],[91,38]];
function button(label, cls, action) {
  const el = make('button', cls);
  el.setAttribute('aria-label', label);
  el.onclick = action;
  return el;
}
function previewImage(jpeg, alt, lazy = false) {
  const picture = make('picture'), source = make('source'), img = make('img');
  picture.style.display = 'contents';
  picture.style.borderRadius = 'inherit';
  source.type = 'image/avif';
  source.srcset = jpeg.replace('assets/', 'assets/previews/').replace(/\.jpg$/, '.avif');
  img.alt = alt;
  img.decoding = 'async';
  if (lazy) img.loading = 'lazy';
  picture.append(source, img);
  img.addEventListener('error', () => source.remove(), {once:true});
  img.src = jpeg;
  return picture;
}
function map(el, trip, small) {
  el.replaceChildren();
  el.className = 'map ' + (small ? 'navigation' : 'overview') + (trip.places.length === 1 ? ' solo' : '');
  const count = trip.places.length;
  const compact = count <= 3;
  if (compact) el.classList.add('compact');
  if (count > 6) {
    el.classList.add('many-stops');
    el.style.setProperty('--rows', Math.ceil(count / 3));
  }
  const points = trip.places.map((_,i) => {
    if (count === 1) return [50,small ? 50 : 44];
    if (compact) return [17+i*66/(count-1), small ? 56-i*4 : (i%2 ? 37 : 50)];
    if (count <= 6) return (small ? miniSpots : homeSpots)[i];
    const columns = small ? Math.ceil(count / 2) : 3;
    const rows = Math.ceil(count / columns);
    const row = Math.floor(i / columns);
    const column = row % 2 ? columns - 1 - i % columns : i % columns;
    return [(column + .5)*100/columns, (row + (small ? .35 : .45))*100/rows];

  });
  if (!small) el.append(button(language ? trip.title : '打开'+trip.title, 'blank', () => openDay(trip,0)));
  if (points.length > 1) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns,'svg');
    svg.setAttribute('class','route'); svg.setAttribute('viewBox','0 0 100 100');
    svg.setAttribute('preserveAspectRatio','none');
    const line = document.createElementNS(ns, small ? 'path' : 'polyline');
    if (small) {
      let curve = 'M' + points[0].join(' ');
      points.slice(1).forEach(([x,y],i) => {
        const [prevX,prevY] = points[i], mid = (prevX+x)/2;
        curve += ' C' + [mid,prevY+3,mid,y-2,x,y].join(' ');
      });
      line.setAttribute('d',curve);
    } else line.setAttribute('points',points.map(point=>point.join(',')).join(' '));
    svg.append(line); el.append(svg);
  }
  let start = 0;
  trip.places.forEach((place,i) => {
    const first = start;
    start += place.photos.length;
    const name = place.mapLabel || place.name;
    const pin = button(language ? (i+1)+' · '+name : '第'+(i+1)+'站 '+name,small ? 'stop' : 'pin',() => {
      if (!small) openDay(trip,first);
      else if (photos[index].place !== place) select(first);
    });
    pin.style.left = points[i][0]+'%'; pin.style.top = points[i][1]+'%';
    if (small) pin.append(make('i'));
    else {
      const img = previewImage('assets/thumbs/'+place.cover+'.jpg','',true);
      pin.append(img,make('b','',i+1));
    }
    if (place.mapLabel) pin.classList.add('named-place');
    pin.append(make('span','',small && place.compactLabel ? place.compactLabel : name)); el.append(pin);
  });
  if (!small) el.append(make('span','legend',language?.copy[5] || '到访示意图'));
}
function buildHome() {
  $('days').replaceChildren();
  for (const trip of days) {
    const n = trip.places.reduce((sum,p) => sum+p.photos.length,0);
    const box = make('article','day'), head = button(language ? trip.title : '浏览'+trip.title,'dayinfo',()=>openDay(trip,0));
    const date = make('div','calendar');
    date.textContent = language ? new Intl.DateTimeFormat(language.locale,{month:'short', day:'numeric', timeZone:'UTC'}).format(new Date(trip.date+'T12:00:00Z')) : Number(trip.date.slice(5,7))+'月'+trip.date.slice(-2)+'日';
    const label = make('div');
    label.append(make('strong','',trip.title),make('small','',language ? [trip.date.slice(0,4)+language.copy[8],trip.places.length+' '+language.copy[9],n+' '+language.copy[10]].join(' · ') : trip.date.slice(0,4)+' 年 · '+trip.places.length+' 次到访 · '+n+' 张照片'));
    head.append(date,label,make('span','go','›'));
    const overview = make('div'); map(overview,trip,false); box.append(head,overview); $('days').append(box);
  }
  $('summary').textContent = '';
}
function openDay(trip,i) {
  history.replaceState({mode:'home',y:window.scrollY},'');
  history.pushState({mode:'detail',id:trip.id,i},'','#'+trip.id);
  show(history.state);
}
function fullscreen() {
  if (mode !== 'detail') return;
  history.pushState({mode:'full',id:day.id,i:index},'','#'+day.id+'/photo');
  show(history.state);
}
function show(s) {
  closingFull=false;
  drag=null;
  const trip = days.find(t=>t.id===s?.id);
  mode = trip ? s.mode : 'home';
  home.hidden = mode !== 'home'; reader.hidden = !home.hidden;
  document.body.classList.toggle('locked',home.hidden);
  if (!trip) { window.scrollTo(0,s?.y || 0); return; }
  day=trip;
  photos=day.places.flatMap(place=>place.photos.map((photo,j)=>({...photo,place,j})));
  const samePhoto = photos.findIndex(p => p.id === s.photoId);
  const sameVisit = photos.findIndex(p => p.place.id === s.visitId);
  index = samePhoto >= 0 ? samePhoto : sameVisit >= 0 ? sameVisit : Math.max(0, Math.min(photos.length-1, s.i || 0));
  rememberPhoto();
  $('title').textContent=day.title;
  reader.classList.toggle('full',mode==='full');
  $('close').hidden=$('total').hidden=mode!=='full';
  slides.clear(); stage.replaceChildren(); map($('mini'),day,true); paint();
}
function newSlide(i) {
  const p = photos[i], card = make('div','slide'+(p.ratio>1.15?' wide':''));
  const alt=language ? [day.title,p.place.name,(p.j+1)+' / '+p.place.photos.length].join(' · ') : day.title+'，'+p.place.name+'第 '+(p.j+1)+' 张照片';
  if (mode === 'full') {
    const image = make('img');
    image.alt = alt;
    image.src = p.src;
    card.append(image);
  } else {
    card.append(previewImage(p.src, alt));
  }
  const caption = make('div','caption'), meta = make('div','photo-meta');
  const title = p.locationLabel || p.town;
  if (title) caption.append(make('strong','photo-name',title));
  if (p.district) {
    const location = make('div','photo-location');
    location.innerHTML = '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 18s6-6 6-11a6 6 0 1 0-12 0c0 5 6 11 6 11Z"/><circle cx="10" cy="7" r="2"/></svg>';
    location.append(document.createTextNode(p.locationLabel && p.town ? p.district+' · '+p.town : p.district));
    caption.append(location);
  }
  if (!language && p.note) caption.append(make('p','',p.note));
  if (p.takenAt) meta.append(make('time','',p.takenAt.slice(0,16).replace('T','  ').replaceAll('-','.')));
  meta.append(make('span','',(p.j+1)+' / '+p.place.photos.length));
  caption.append(meta);
  const zoom=button(language?.copy[6] || '全屏查看照片','zoom',fullscreen);
  if (!language) zoom.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7"/></svg>';
  card.append(caption,zoom); stage.append(card); slides.set(i,card);return card;
}
function spacing() {return stage.clientWidth*(mode==='full'?1:.852);}
function position(card,offset,animate) {
  const depth = Math.min(1,Math.abs(offset));
  const full = mode === 'full';
  const scale = full ? 1 : 1 - .23*depth;
  const travel = stage.clientWidth * (full ? 1 : .166);
  card.style.zIndex = String(Math.round(100*(1-depth)));
  card.style.transition = animate ? 'transform 220ms ease-out' : 'none';
  card.style.transform = 'translateX('+offset*travel+'px) scale('+scale+')';

}
function paint(dx=0,animate=false) {
  for (const [i,card] of slides) if(Math.abs(i-index)>1){card.remove();slides.delete(i);}
  for(let i=Math.max(0,index-1);i<=Math.min(index+1,photos.length-1);i++){
    const existing=slides.get(i), card=existing||newSlide(i);
    position(card,i-index+dx/spacing(),animate&&!!existing);
    card.inert=i!==index;
  }
  const p=photos[index];
  $('total').textContent=(index+1)+' / '+photos.length;
  [...$('mini').querySelectorAll('.stop')].forEach((s,i)=>s.setAttribute('aria-current',day.places[i]===p.place));
}
function rememberPhoto() {
  const p = photos[index];
  history.replaceState({...history.state, i:index, photoId:p.id, visitId:p.place.id}, '');
}
function select(i) {
  const next=Math.max(0,Math.min(photos.length-1,i)), adjacent=Math.abs(index-next)<=1;
  index=next;rememberPhoto();paint(0,adjacent);
}
let closingFull = false;
function dismissFull() {
  if (mode !== 'full' || closingFull) return;
  closingFull = true;
  history.back();
}
stage.onpointerdown=e=>{
  if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
  stage.setPointerCapture(e.pointerId);
  drag = {id:e.pointerId, x:e.clientX, y:e.clientY, axis:null, t:performance.now(),
    card:e.target.closest('.slide'), backdrop:mode === 'full' && e.target.tagName !== 'IMG'};
};
function trackGesture(e) {
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.axis && Math.hypot(dx,dy) > 7) {
    drag.axis = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'horizontal';
  }
  return {dx,dy};
}
stage.onpointermove=e=>{
  if (drag?.id !== e.pointerId) return;
  const {dx,dy} = trackGesture(e);
  if (drag.axis === 'vertical' && mode === 'full') {
    const card = slides.get(index);
    card.style.transition = 'none';
    card.style.transform = 'translateY('+Math.max(0,dy)+'px)';
  } else if (drag.axis === 'horizontal') {
    const boundary = (index === 0 && dx > 0) || (index === photos.length-1 && dx < 0);
    paint(Math.max(-spacing(),Math.min(spacing(),boundary ? dx*.22 : dx)));
  }
};
stage.onpointerup=e=>{
  if (drag?.id !== e.pointerId) return;
  const {dx,dy} = trackGesture(e), d = drag;
  drag = null;
  if (mode === 'full' && ((!d.axis && d.backdrop) ||
      (d.axis === 'vertical' && dy > Math.min(80,stage.clientHeight*.14)))) {
    dismissFull();
  } else if (d.axis === 'horizontal' && (Math.abs(dx)>Math.min(56,spacing()*.18) ||
      (Math.abs(dx)>18 && performance.now()-d.t<250))) {
    select(index-Math.sign(dx));
  } else if (!d.axis && d.card === slides.get(index) && mode === 'detail') {
    fullscreen();
  } else paint(0,true);
};
stage.onpointercancel=e=>{
  if (drag?.id !== e.pointerId) return;
  drag=null;paint(0,true);
};
$('back').onclick=()=>history.back();
$('close').onclick=dismissFull;
window.onkeydown=e=>{
  if(mode==='home')return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1));}
  if(e.key==='Escape') { if(mode==='full') dismissFull(); else history.back(); }
};
window.onresize=()=>{if(mode!=='home')paint()};
window.onpopstate=e=>{
  let state=e.state;
  if(mode==='full'&&state?.mode==='detail'&&state.id===day.id){
    state={...state,i:index,photoId:photos[index].id,visitId:photos[index].place.id};history.replaceState(state,'');
  }
  show(state);
};
let loadedManifest, pendingRefresh;
async function readManifest() {
  // A suspended tab can outlive a deployment that removes some of its JPEGs.
  const response = await fetch('journeys.json?t=' + Date.now(), {cache:'no-store'});
  if (!response.ok) throw Error('清单加载失败');
  const manifest = await response.text();
  if (manifest === loadedManifest) return;
  days = language ? await language.apply(JSON.parse(manifest)) : JSON.parse(manifest);
  const state = mode === 'home' && loadedManifest ? {mode:'home', y:window.scrollY} : history.state;
  loadedManifest = manifest;
  buildHome();
  show(state);
}
function refreshManifest() {
  if (!pendingRefresh) {
    pendingRefresh = readManifest().catch(() => {
      if (!loadedManifest) $('summary').textContent = language?.copy[7] || '旅程数据加载失败，请刷新重试。';
    }).finally(() => { pendingRefresh = null; });
  }
  return pendingRefresh;
}
history.scrollRestoration = 'manual';
if (!history.state?.mode) history.replaceState({mode:'home',y:0},'',location.pathname+location.search);
window.addEventListener('pageshow', e => { if (e.persisted) refreshManifest(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshManifest();
});
stage.addEventListener('error', e => {
  if (e.target.tagName === 'IMG') refreshManifest();
}, true);
await refreshManifest();
