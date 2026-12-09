import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const $ = id => document.getElementById(id);
let coords = null, city = "طرابلس", activeFeed = "local", prayerTimes = null, lang = "ar";
const names = {Fajr:"الفجر",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"};
const locales = {ar:"ar-LB",fr:"fr-FR",en:"en-US"};
const i18n = {
 ar:{prayers:"مواقيت الصلاة",news:"مركز الأخبار"},
 en:{prayers:"Prayer Times",news:"News Center"},
 fr:{prayers:"Horaires de prière",news:"Centre d’actualités"}
};

function updateClock(){
 const d=new Date(), locale=locales[lang]||"ar-LB";
 $("clock").textContent=d.toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit",second:"2-digit"});
 $("today").textContent=d.toLocaleDateString(locale,{weekday:"long",year:"numeric",month:"long",day:"numeric"});
}
updateClock(); setInterval(updateClock,1000);
$("language").onchange=e=>{
 lang=e.target.value;document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";
 document.querySelectorAll("[data-i18n]").forEach(el=>{const v=i18n[lang]?.[el.dataset.i18n];if(v)el.textContent=v;});
 updateClock();
};

async function setCityByName(raw){
 const query=String(raw||"").trim();
 if(!query){$("place").textContent="اكتب اسم المدينة أولاً";return;}
 $("place").textContent="جارٍ البحث عن المدينة…";
 try{
  const url="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(query)+"&count=8&language=ar&format=json";
  const response=await fetch(url);if(!response.ok)throw new Error("geocoding failed");
  const data=await response.json();const results=data.results||[];
  if(!results.length)throw new Error("city not found");
  let match=results.find(x=>String(x.country_code||"").toUpperCase()==="LB")||results[0];
  coords={lat:match.latitude,lon:match.longitude};
  city=[match.name,match.admin1,match.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join("، ");
  $("cityInput").value=match.name;$("place").textContent="📍 "+city;
  localStorage.setItem("salati-city",match.name);
  await Promise.all([loadWeather(),loadPrayers()]);loadNews();
 }catch(e){$("place").textContent="لم نعثر على المدينة. جرّب كتابة الاسم بالإنجليزية أو العربية.";}
}
$("setCity").onclick=()=>setCityByName($("cityInput").value);
$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")setCityByName($("cityInput").value);});

async function loadWeather(){
 if(!coords)return;
 try{
  const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`);
  const j=await r.json(),c=j.current;
  $("temp").textContent=Math.round(c.temperature_2m)+"°";
  $("weatherDesc").textContent=`الرطوبة ${c.relative_humidity_2m}% · الرياح ${c.wind_speed_10m} كم/س`;
  $("weatherIcon").textContent=c.weather_code===0?"☀":c.weather_code<=3?"⛅":c.weather_code<=48?"🌫":c.weather_code<=67?"🌧":c.weather_code<=77?"❄":"⛈";
 }catch{$("weatherDesc").textContent="تعذر تحميل الطقس حالياً";}
}
async function loadPrayers(){
 if(!coords)return;
 try{
  const r=await fetch(`https://api.aladhan.com/v1/timings/${Math.floor(Date.now()/1000)}?latitude=${coords.lat}&longitude=${coords.lon}&method=3`);
  const j=await r.json();prayerTimes=j.data.timings;
  $("hijri").textContent=j.data.date.hijri.date+" هـ";
  $("prayers").innerHTML=["Fajr","Dhuhr","Asr","Maghrib","Isha"].map(k=>`<div class="prayer"><span>${names[k]}</span><strong>${prayerTimes[k]}</strong></div>`).join("");
  const now=new Date(),next=Object.keys(names).find(k=>{const [h,m]=prayerTimes[k].split(":").map(Number);return h*60+m>now.getHours()*60+now.getMinutes();});
  $("nextPrayer").textContent=next?`الصلاة القادمة: ${names[next]} · ${prayerTimes[next]}`:"انتهت صلوات اليوم";
  await schedulePrayerAlerts();
 }catch{$("prayers").textContent="تعذر تحميل مواقيت الصلاة";}
}
async function schedulePrayerAlerts(){
 if(!Capacitor.isNativePlatform()||!prayerTimes)return;
 try{
  const perm=await LocalNotifications.requestPermissions();
  if(perm.display!=="granted"){$("alertStatus").textContent="إذن الإشعارات غير ممنوح";return;}
  await LocalNotifications.cancel({notifications:[1,2,3,4,5]});
  const now=new Date(),items=[];
  ["Fajr","Dhuhr","Asr","Maghrib","Isha"].forEach((key,i)=>{
   const [h,m]=prayerTimes[key].split(":").map(Number),at=new Date();at.setHours(h,m,0,0);if(at<=now)at.setDate(at.getDate()+1);
   items.push({id:i+1,title:"حان وقت صلاة "+names[key],body:"حيّ على الصلاة",schedule:{at,allowWhileIdle:true},sound:"default"});
  });
  await LocalNotifications.schedule({notifications:items});$("alertStatus").textContent="تمت جدولة الصلوات القادمة";
 }catch{$("alertStatus").textContent="تعذر إعداد التنبيهات";}
}
$("enableAlerts").onclick=async()=>{if(!coords){$("place").textContent="اعتمد المدينة أولاً";return;}await loadPrayers();};

const feedUrl=()=>activeFeed==="local"
 ?`https://news.google.com/rss/search?q=${encodeURIComponent(city+" Lebanon news")}&hl=ar&gl=LB&ceid=LB:ar`
 :activeFeed==="lebanon"?"https://news.google.com/rss/search?q=Lebanon&hl=ar&gl=LB&ceid=LB:ar":"https://news.google.com/rss?hl=ar&gl=LB&ceid=LB:ar";
async function loadNews(){
 const box=$("news");box.innerHTML='<p class="muted">جارٍ تحميل الأخبار…</p>';
 try{
  const r=await fetch("https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(feedUrl()));
  const j=await r.json();if(!j.items?.length)throw Error("empty");
  box.innerHTML=j.items.slice(0,10).map(x=>`<a class="story" href="${safeUrl(x.link)}" target="_blank" rel="noopener"><b>${esc(x.title)}</b><small>${esc(x.author||"مصدر الخبر")}</small></a>`).join("");
 }catch{box.innerHTML='<p class="muted">الأخبار غير متاحة الآن. حاول لاحقاً.</p>';}
}
function esc(s=""){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function safeUrl(s=""){try{const u=new URL(s);return u.protocol==="https:"?u.href:"#";}catch{return "#";}}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");activeFeed=b.dataset.feed;loadNews();});
$("refreshNews").onclick=loadNews;

// Save appearance preferences locally so the user's choices survive app restarts.
const designKeys=["accentColor","panelColor","clockColor","clockSize","panelOpacity","clockFont"];
function applyDesign(){
 const accent=$("accentColor").value,panel=$("panelColor").value,clock=$("clockColor").value;
 document.documentElement.style.setProperty("--orange",accent);
 document.documentElement.style.setProperty("--panel-base",panel);
 document.documentElement.style.setProperty("--clock-color",clock);
 $("clock").style.fontSize=$("clockSize").value+"px";
 document.documentElement.style.setProperty("--panel-alpha",String(Number($("panelOpacity").value)/100));
 $("clock").style.fontFamily=$("clockFont").value==="clean"?"Arial,sans-serif":$("clockFont").value==="bold"?"Cairo,Arial,sans-serif":"'Share Tech Mono',monospace";
 localStorage.setItem("salati-design",JSON.stringify(Object.fromEntries(designKeys.map(k=>[k,$(k).value]))));
}
try{
 const saved=JSON.parse(localStorage.getItem("salati-design")||"null");
 if(saved)designKeys.forEach(k=>{if(saved[k]!==undefined)$(k).value=saved[k];});
}catch{}
designKeys.forEach(k=>$(k).addEventListener("input",applyDesign));
applyDesign();
$("resetDesign").onclick=()=>{const defaults={accentColor:"#ff762e",panelColor:"#17191c",clockColor:"#f4f4f1",clockSize:"64",panelOpacity:"92",clockFont:"digital"};Object.entries(defaults).forEach(([k,v])=>$(k).value=v);applyDesign();};

// Keep the chosen wallpaper in IndexedDB instead of losing it on app restart.
const DB="salati-settings",STORE="assets";
function dbOpen(){return new Promise((res,rej)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});}
async function saveWall(blob){const db=await dbOpen();db.transaction(STORE,"readwrite").objectStore(STORE).put(blob,"wallpaper");}
async function getWall(){const db=await dbOpen();return new Promise(res=>{const q=db.transaction(STORE).objectStore(STORE).get("wallpaper");q.onsuccess=()=>res(q.result);q.onerror=()=>res(null);});}
function applyWall(blob){if(window.wallUrl)URL.revokeObjectURL(window.wallUrl);window.wallUrl=URL.createObjectURL(blob);document.body.style.backgroundImage=`linear-gradient(#071c2588,#071c25aa),url("${window.wallUrl}")`;}
$("wallpaper").onchange=async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>12*1024*1024){alert("اختر صورة أصغر من 12 ميغابايت");return;}await saveWall(f);applyWall(f);};
getWall().then(b=>{if(b)applyWall(b);});
$("clearWallpaper").onclick=async()=>{const db=await dbOpen();db.transaction(STORE,"readwrite").objectStore(STORE).delete("wallpaper");document.body.style.backgroundImage="";};
if(new URLSearchParams(window.location.search).has("widget"))document.body.classList.add("widget-mode");

setCityByName(localStorage.getItem("salati-city")||"طرابلس");
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
