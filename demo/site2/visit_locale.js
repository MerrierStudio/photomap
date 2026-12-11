// Select place labels independently of the interface language.
(() => {
  const requested = new URLSearchParams(location.search).get('lang') || navigator.languages[0] || 'zh-CN';
  let locale;
  try { locale = new Intl.Locale(requested); } catch { locale = new Intl.Locale('zh-CN'); }
  const lang = locale.language, script = locale.maximize().script;
  const ui = lang === 'zh' && script === 'Hant' ? 'tw' : lang;
  const copy = {
    zh:['旅程','正在加载旅程…','返回首页','滑动浏览照片','关闭全屏','到访示意图','全屏查看照片','行程加载失败，请刷新重试。','年','站','张照片','附近','方向','途中','未匹配街区','地图范围内','连续坐标沿同一条街','距地图对象约','米','附近地图点','距机场参考点约','根据机场与拍摄时间推测，最快一段约'],
    tw:['旅程','正在載入旅程…','返回首頁','滑動瀏覽照片','關閉全螢幕','到訪示意圖','全螢幕查看照片','載入失敗，請重新整理。','年','站','張照片','附近','方向','途中','未匹配街區','地圖範圍內','連續座標沿同一條街','距地圖物件約','公尺','附近地圖地點','距機場參考點約','依機場與拍攝時間推測，最快一段約'],
    en:['Journeys','Loading journeys…','Back to journeys','Browse photos','Close full screen','Route overview','View full screen','Could not load journeys. Refresh to retry.','','stops','photos','Near','Towards','In transit','Location unavailable','Inside mapped area','Along the same street','Approx. distance to mapped feature','m','Nearby places','Approx. distance to airport reference point','Estimated from airport positions and times. Fastest segment'],
    ja:['旅の記録','読み込み中…','一覧に戻る','写真を見る','全画面を閉じる','行程図','全画面で見る','読み込めませんでした。再読み込みしてください。','年','地点','枚','付近','方面','移動中','地名不明','地図の範囲内','同じ通りに沿った撮影地点','地図上の地点まで約','m','周辺の地点','空港基準点まで約','空港の位置と撮影時刻から推定。最速区間は約'],
    ko:['여행','여행 불러오는 중…','목록으로','사진 보기','전체 화면 닫기','여행 경로','전체 화면으로 보기','여행을 불러오지 못했습니다. 새로 고침하세요.','년','곳','장','부근','방향','이동 중','지명 없음','지도상 구역 내','같은 도로를 따라 촬영','지도 지점까지 약','m','주변 장소','공항 기준점까지 약','공항 위치와 촬영 시각으로 추정한 최고 구간 속도']
  };
  const c = copy[ui] || copy.en;
  document.documentElement.lang = copy[ui] ? locale.toString() : 'en';
  document.title = document.querySelector('.mast h1').textContent = c[0];
  document.getElementById('summary').textContent = c[1];
  for (const [id,index] of [['back',2],['stage',3],['close',4]]) document.getElementById(id).setAttribute('aria-label',c[index]);
  const credits = document.querySelector('main > small');
  if (credits) credits.replaceChildren(...Array.from(credits.querySelectorAll('a')).flatMap((a,i) => {
    a.textContent = new URL(a.href).hostname.replace(/^www\./,'');
    return i ? [' · ',a] : [a];
  }));
  let names = {};
  function name(key, bilingual=false) {
    if (!key) return key;
    const n = names[key];
    if (n) {
      const value = n[locale.toString()] || n[lang+'-'+script] || n[lang] || n.local;
      return bilingual && lang === 'zh' && n.en && value !== n.en && value !== n.local
        ? value+'（'+n.en+'）' : value;
    }
    if (key === '未匹配街区') return c[14];
    for (const [suffix,index] of [['途中',13],['方向',12],['附近',11]]) {
      if (key.endsWith(suffix)) {
        const place = name(key.slice(0,-suffix.length));
        return c===copy.en ? c[index]+' '+place : place+c[index];
      }
    }
    return key.split(' → ').map(k=>k===key ? k : name(k)).join(' → ');
  }
  function note(value) {
    if (!value) return value;
    if (value==='地图范围内') return c[15];
    if (value==='连续坐标沿同一条街') return c[16];
    const m=value.match(/^距(机场参考点|地图对象)约 (\d+) 米$/);
    if (m) return c[m[1]==='机场参考点'?20:17]+' '+m[2]+' '+c[18];
    if (value.startsWith('附近地图点：')) return c[19]+' · '+value.slice(6).split('、').map(entry=>{
      const hit=entry.match(/^(.*)（(\d+) 米）$/);
      return hit ? name(hit[1])+' ('+hit[2]+' '+c[18]+')' : entry;
    }).join(' · ');
    const flight=value.match(/最快一段约 (\d+) 公里/);
    return flight ? c[21]+' '+flight[1]+' km/h' : value;
  }
  let pending;
  async function apply(days) {
    pending ||= fetch('place-names.json').then(r=>{if (!r.ok) throw Error(); return r.json();}).catch(e=>{pending=null;throw e;});
    names=await pending;
    for (const d of days) {
      d.title=name(d.title);
      for (const v of d.places) {
        v.name=name(v.name,v.photos.every(p=>p.note==='连续坐标沿同一条街'));
        if(v.context) v.name=name(v.context)+ ' · '+v.name;
        for(const p of v.photos) {
          p.town=name(p.town); p.locationLabel=name(p.locationLabel); p.note=note(p.note);
        }
      }
    }
    return days;
  }
  window.photoMapLocale={apply,copy:c,locale:locale.toString()};
})();
