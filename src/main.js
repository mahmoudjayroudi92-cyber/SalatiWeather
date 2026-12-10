import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
const $=id=>document.getElementById(id);
let coords=null,city="طرابلس",activeFeed="local",prayerTimes=null,lang="ar";
const prayerNames={Fajr:"الفجر",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"};
const locales={ar:"ar-LB",fr:"fr-FR",en:"en-US"};
const i18n={ar:{prayers:"مواقيت الصلاة",news:"مركز الأخبار"},en:{prayers:"Prayer Times",news:"News Center"},fr:{prayers:"Horaires de prière",news:"Actualités"}};
function tick(){const d=new Date(),l=locales[lang]||"ar-LB";$("clock").textContent=d.toLocaleTimeString(l,{hour:"2-digit",minute:"2-digit",second:"2-digit"});$("today").textContent=d.toLocaleDateString(l,{weekday:"long",year:"numeric",month:"long",day:"numeric"});}
tick();setInterval(tick,1000);
$("language").onchange=e=>{lang=e.target.value;document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.querySelectorAll("[data-i18n]").forEach(el=>{const v=i18n[lang]?.[el.dataset.i18n];if(v)el.textContent=v;});tick();};
async function setCityByName(raw){const q=String(raw||"").trim();if(!q){$("place").textContent="اكتب اسم المدينة أولاً";return;}$("place").textContent="جارٍ البحث عن المدينة…";try{const r=await fetch("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(q)+"&count=8&language=ar&format=json");if(!r.ok)throw Error();const j=await r.json(),items=j.results||[];if(!items.length)throw Error();const m=items.find(x=>String(x.country_code||"").toUpperCase()==="LB")||items[0];coords={lat:m.latitude,lon:m.longitude};city=[m.name,m.admin1,m.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join("، ");$("cityInput").value=m.name;$("place").textContent="📍 "+city;localStorage.setItem("salati-city",m.name);await Promise.all([loadWeather(),loadPrayers()]);loadNews();}catch{$("place").textContent="لم نعثر على المدينة. جرّب الاسم بالعربية أو الإنجليزية.";}}
$("setCity").onclick=()=>setCityByName($("cityInput").value);$("cityInput").addEventListener("keydown",e=>{if(e.key==="Enter")setCityByName($("cityInput").value);});
async function loadWeather(){if(!coords)return;try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`);if(!r.ok)throw Error();const c=(await r.json()).current;$("temp").textContent=Math.round(c.temperature_2m)+"°";$("weatherDesc").textContent=`الرطوبة ${c.relative_humidity_2m}% · الرياح ${c.wind_speed_10m} كم/س`;$("weatherIcon").textContent=c.weather_code===0?"☀":c.weather_code<=3?"⛅":c.weather_code<=48?"🌫":c.weather_code<=67?"🌧":c.weather_code<=77?"❄":"⛈";}catch{$("weatherDesc").textContent="تعذر تحميل الطقس حالياً";}}
async function loadPrayers(){if(!coords)return;try{const r=await fetch(`https://api.aladhan.com/v1/timings/${Math.floor(Date.now()/1000)}?latitude=${coords.lat}&longitude=${coords.lon}&method=3`);if(!r.ok)throw Error();const j=await r.json();prayerTimes=j.data.timings;$("hijri").textContent=j.data.date.hijri.date+" هـ";$("prayers").innerHTML=["Fajr","Dhuhr","Asr","Maghrib","Isha"].map(k=>`<div class="prayer"><span>${prayerNames[k]}</span><strong>${prayerTimes[k]}</strong></div>`).join("");const n=new Date(),next=Object.keys(prayerNames).find(k=>{const [h,m]=prayerTimes[k].split(":").map(Number);return h*60+m>n.getHours()*60+n.getMinutes();});$("nextPrayer").textContent=next?`الصلاة القادمة: ${prayerNames[next]} · ${prayerTimes[next]}`:"انتهت صلوات اليوم";}catch{$("prayers").textContent="تعذر تحميل مواقيت الصلاة";}}
async function schedulePrayerAlerts(){if(!Capacitor.isNativePlatform()||!prayerTimes)return;try{const p=await LocalNotifications.requestPermissions();if(p.display!=="granted"){$("alertStatus").textContent="إذن الإشعارات غير ممنوح";return;}await LocalNotifications.cancel({notifications:[1,2,3,4,5]});const now=new Date(),items=[];["Fajr","Dhuhr","Asr","Maghrib","Isha"].forEach((k,i)=>{const [h,m]=prayerTimes[k].split(":").map(Number),at=new Date();at.setHours(h,m,0,0);if(at<=now)at.setDate(at.getDate()+1);items.push({id:i+1,title:"حان وقت صلاة "+prayerNames[k],body:"حيّ على الصلاة",schedule:{at,allowWhileIdle:true},sound:"default"});});await LocalNotifications.schedule({notifications:items});$("alertStatus").textContent="تمت جدولة الصلوات القادمة";}catch{$("alertStatus").textContent="تعذر إعداد التنبيهات";}}
$("enableAlerts").onclick=async()=>{if(!coords){$("place").textContent="اعتمد المدينة أولاً";return;}await loadPrayers();await schedulePrayerAlerts();};
function feedUrl(){if(activeFeed==="local")return `https://news.google.com/rss/search?q=${encodeURIComponent(city+" news")}&hl=ar&gl=LB&ceid=LB:ar`;if(activeFeed==="lebanon")return "https://news.google.com/rss/search?q=Lebanon&hl=ar&gl=LB&ceid=LB:ar";return "https://news.google.com/rss?hl=ar&gl=LB&ceid=LB:ar";}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function safeUrl(s=""){try{const u=new URL(s);return u.protocol==="https:"?u.href:"#";}catch{return "#";}}
async function loadNews(){const box=$("news");box.innerHTML='<p class="muted">جارٍ تحميل الأخبار…</p>';try{const r=await fetch("https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(feedUrl()));if(!r.ok)throw Error();const j=await r.json();if(!j.items?.length)throw Error();box.innerHTML=j.items.slice(0,12).map(x=>`<a class="story" href="${safeUrl(x.link)}" target="_blank" rel="noopener"><b>${esc(x.title)}</b><small>${esc(x.author||"مصدر الخبر")} · ${x.pubDate?new Date(x.pubDate).toLocaleDateString("ar-LB"):""}</small></a>`).join("");}catch{box.innerHTML='<p class="muted">الأخبار غير متاحة الآن. تحقق من الإنترنت وحاول التحديث لاحقاً.</p>';}}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");activeFeed=b.dataset.feed;loadNews();});$("refreshNews").onclick=loadNews;
const designKeys=["accentColor","clockPanelColor","weatherPanelColor","clockColor","clockSize","panelOpacity","clockFont","backgroundMode"];
function applyDesign(){const root=document.documentElement.style;root.setProperty("--orange",$("accentColor").value);root.setProperty("--clock-panel-base",$("clockPanelColor").value);root.setProperty("--weather-panel-base",$("weatherPanelColor").value);root.setProperty("--clock-color",$("clockColor").value);root.setProperty("--clock-size",$("clockSize").value+"px");root.setProperty("--panel-alpha",String(Number($("panelOpacity").value)/100));$("clock").style.fontFamily=$("clockFont").value==="clean"?"Arial,sans-serif":$("clockFont").value==="bold"?"Cairo,Arial,sans-serif":"'Share Tech Mono',monospace";document.body.classList.toggle("three-d-bg",$("backgroundMode").value==="3d");localStorage.setItem("salati-design",JSON.stringify(Object.fromEntries(designKeys.map(k=>[k,$(k).value]))));}
try{const s=JSON.parse(localStorage.getItem("salati-design")||"null");if(s)designKeys.forEach(k=>{if(s[k]!==undefined)$(k).value=s[k];});}catch{}
designKeys.forEach(k=>$(k).addEventListener("input",applyDesign));designKeys.forEach(k=>$(k).addEventListener("change",applyDesign));applyDesign();
$("resetDesign").onclick=()=>{const d={accentColor:"#ff762e",clockPanelColor:"#17191c",weatherPanelColor:"#17191c",clockColor:"#f4f4f1",clockSize:"64",panelOpacity:"92",clockFont:"digital",backgroundMode:"default"};Object.entries(d).forEach(([k,v])=>$(k).value=v);applyDesign();};
const DB="salati-settings",STORE="assets";function dbOpen(){return new Promise((res,rej)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});}
async function saveWall(blob,key){const db=await dbOpen();db.transaction(STORE,"readwrite").objectStore(STORE).put(blob,key);}
async function getWall(key){const db=await dbOpen();return new Promise(res=>{const q=db.transaction(STORE).objectStore(STORE).get(key);q.onsuccess=()=>res(q.result);q.onerror=()=>res(null);});}
function applyWall(blob,key){const el=key==="clock-wallpaper"?"#clockWidget":"#weatherWidget";if(window[key+"Url"])URL.revokeObjectURL(window[key+"Url"]);window[key+"Url"]=URL.createObjectURL(blob);document.querySelector(el).style.backgroundImage=`linear-gradient(#071c25aa,#071c25bb),url("${window[key+"Url"]}")`;}
for(const [input,key] of [["clockWallpaper","clock-wallpaper"],["weatherWallpaper","weather-wallpaper"]]){$(input).onchange=async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>12*1024*1024){alert("اختر صورة أصغر من 12 ميغابايت");return;}await saveWall(f,key);applyWall(f,key);};getWall(key).then(b=>{if(b)applyWall(b,key);});}
$("clearWallpaper").onclick=async()=>{const db=await dbOpen(),store=db.transaction(STORE,"readwrite").objectStore(STORE);store.delete("clock-wallpaper");store.delete("weather-wallpaper");for(const id of ["clockWidget","weatherWidget"])$(id).style.backgroundImage="";};
const params=new URLSearchParams(location.search),widget=params.get("widget");if(widget){document.body.classList.add("widget-mode","widget-"+widget);document.querySelectorAll(".widget-custom").forEach(x=>x.hidden=true);}
setCityByName(localStorage.getItem("salati-city")||"طرابلس");
setInterval(()=>{if(coords){loadWeather();loadPrayers();}},30*60*1000);
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

const widgetSwitches = [["showClockWidget","clock"],["showWeatherWidget","weather"]];
for (const [id,kind] of widgetSwitches) {
  const control=$(id);
  const saved=localStorage.getItem("salati-widget-"+kind);
  if(saved!==null) control.checked=saved==="true";
  if(saved==="false" && window.salatiDesktop?.setWidgetVisible) window.salatiDesktop.setWidgetVisible(kind,false);
  control.addEventListener("change",async()=>{
    localStorage.setItem("salati-widget-"+kind,String(control.checked));
    if(window.salatiDesktop?.setWidgetVisible) await window.salatiDesktop.setWidgetVisible(kind,control.checked);
    else document.getElementById(kind==="clock"?"clockWidget":"weatherWidget").hidden=!control.checked;
  });
}
$("showAllWidgets").onclick=async()=>{
  for(const [id,kind] of widgetSwitches){
    $(id).checked=true;localStorage.setItem("salati-widget-"+kind,"true");
    if(window.salatiDesktop?.setWidgetVisible) await window.salatiDesktop.setWidgetVisible(kind,true);
  }
};
