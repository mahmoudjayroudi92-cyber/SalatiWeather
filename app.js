const $=id=>document.getElementById(id);
let coords=null, city="طرابلس", activeFeed="local";
const prayerNames={Fajr:"الفجر",Sunrise:"الشروق",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"};
function tick(){const d=new Date();$("clock").textContent=d.toLocaleTimeString("ar-LB",{hour:"2-digit",minute:"2-digit"});$("today").textContent=d.toLocaleDateString("ar-LB",{weekday:"long",year:"numeric",month:"long",day:"numeric"});}
tick();setInterval(tick,1000);
async function setLocation(lat,lon,label){
 coords={lat,lon};city=label||"موقعي";$("place").textContent="📍 "+city;
 await Promise.all([loadWeather(),loadPrayers()]);loadNews();
}
$("locate").onclick=()=>{if(!navigator.geolocation){$("place").textContent="المتصفح لا يدعم تحديد الموقع";return}
 $("place").textContent="جارٍ تحديد الموقع…";
 navigator.geolocation.getCurrentPosition(async p=>{
   const {latitude:lat,longitude:lon}=p.coords;let label="موقعي";
   try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${lat}&longitude=${lon}&language=ar&format=json`);const j=await r.json();label=j.results?.[0]?.name||label;}catch{}
   setLocation(lat,lon,label);
 },e=>{$("place").textContent="تعذر تحديد الموقع. اسمح بإذن الموقع أو اختره لاحقاً.";},{enableHighAccuracy:true,timeout:12000});};
async function loadWeather(){try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`);const j=await r.json(),c=j.current;$("temp").textContent=Math.round(c.temperature_2m)+"°";$("weatherDesc").textContent=`الرطوبة ${c.relative_humidity_2m}% · الرياح ${c.wind_speed_10m} كم/س`;$("weatherIcon").textContent=weatherIcon(c.weather_code);}catch{$("weatherDesc").textContent="تعذر تحميل الطقس حالياً";}}
function weatherIcon(code){if(code===0)return"☀";if(code<=3)return"⛅";if(code<=48)return"🌫";if(code<=67)return"🌧";if(code<=77)return"❄";return"⛈";}
async function loadPrayers(){try{const r=await fetch(`https://api.aladhan.com/v1/timings/${Math.floor(Date.now()/1000)}?latitude=${coords.lat}&longitude=${coords.lon}&method=3`);const j=await r.json(),t=j.data.timings;$("hijri").textContent=j.data.date.hijri.date+" هـ";$("prayers").innerHTML=["Fajr","Dhuhr","Asr","Maghrib","Isha"].map(k=>`<div class="prayer"><span>${prayerNames[k]}</span><strong>${t[k]}</strong></div>`).join("");
 const now=new Date(),keys=["Fajr","Dhuhr","Asr","Maghrib","Isha"];let next=keys.find(k=>{const [h,m]=t[k].split(":").map(Number);return h*60+m>now.getHours()*60+now.getMinutes()});$("nextPrayer").textContent=next?`الصلاة القادمة: ${prayerNames[next]} · ${t[next]}`:"انتهت صلوات اليوم، الفجر القادم غداً";
 }catch{$("prayers").textContent="تعذر تحميل مواقيت الصلاة";}}
const feeds={local:()=>`https://news.google.com/rss/search?q=${encodeURIComponent(city+" Lebanon news")}&hl=ar&gl=LB&ceid=LB:ar`,lebanon:()=>"https://news.google.com/rss/search?q=Lebanon&hl=ar&gl=LB&ceid=LB:ar",world:()=>"https://news.google.com/rss?hl=ar&gl=LB&ceid=LB:ar"};
async function loadNews(){const box=$("news");box.innerHTML='<p class="muted">جارٍ تحميل الأخبار…</p>';try{
 const url="https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(feeds[activeFeed]());
 const r=await fetch(url),j=await r.json();if(!j.items?.length)throw Error("empty");
 box.innerHTML=j.items.slice(0,12).map(x=>`<a class="story" href="${safeUrl(x.link)}" target="_blank" rel="noopener"><b>${escapeHtml(x.title)}</b><small>${escapeHtml(x.author||"مصدر الخبر")} · ${new Date(x.pubDate).toLocaleDateString("ar-LB")}</small></a>`).join("");
 }catch{box.innerHTML='<p class="muted">لم نتمكن من جلب الأخبار الآن. تحقق من اتصال الإنترنت وحاول التحديث لاحقاً.</p>';}}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function safeUrl(s=""){try{const u=new URL(s);return u.protocol==="https:"?u.href:"#"}catch{return"#"}}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");activeFeed=b.dataset.feed;loadNews();});
$("refreshNews").onclick=loadNews;
const DB="salati-settings",STORE="assets";
function dbOpen(){return new Promise((res,rej)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});}
async function saveWall(blob){const db=await dbOpen();db.transaction(STORE,"readwrite").objectStore(STORE).put(blob,"wallpaper");}
async function getWall(){const db=await dbOpen();return new Promise(res=>{const q=db.transaction(STORE).objectStore(STORE).get("wallpaper");q.onsuccess=()=>res(q.result);q.onerror=()=>res(null);});}
$("wallpaper").onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>12*1024*1024){alert("اختر صورة أصغر من 12 ميغابايت");return;}await saveWall(f);applyWall(f);};
function applyWall(blob){if(window.wallUrl)URL.revokeObjectURL(window.wallUrl);window.wallUrl=URL.createObjectURL(blob);document.body.style.backgroundImage=`linear-gradient(#071c2588,#071c25aa),url("${window.wallUrl}")`;}
getWall().then(b=>{if(b)applyWall(b);});
$("clearWallpaper").onclick=async()=>{const db=await dbOpen();db.transaction(STORE,"readwrite").objectStore(STORE).delete("wallpaper");document.body.style.backgroundImage="";};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
