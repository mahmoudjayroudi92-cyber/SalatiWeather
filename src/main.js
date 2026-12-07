import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { LocalNotifications } from "@capacitor/local-notifications";

const $ = id => document.getElementById(id);
let coords = null, city = "موقعي", activeFeed = "local";
const names = {Fajr:"الفجر",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"};
const i18n = {
 ar:{prayers:"مواقيت الصلاة",news:"مركز الأخبار",today:"اليوم"},
 en:{prayers:"Prayer Times",news:"News Center",today:"Today"},
 fr:{prayers:"Horaires de prière",news:"Centre d’actualités",today:"Aujourd’hui"}
};
let lang="ar";
function updateClock(){
 const d=new Date();
 $("clock").textContent=d.toLocaleTimeString(lang==="ar"?"ar-LB":lang==="fr"?"fr-FR":"en-US",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
 $("today").textContent=d.toLocaleDateString(lang==="ar"?"ar-LB":lang==="fr"?"fr-FR":"en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"});
}
updateClock(); setInterval(updateClock,1000);
$("language").onchange=e=>{lang=e.target.value;document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.querySelectorAll("[data-i18n]").forEach(el=>el.textContent=i18n[lang][el.dataset.i18n]);updateClock();};
async function getCoords(){
 if(Capacitor.isNativePlatform()){
   const p=await Geolocation.requestPermissions();
   if(p.location!=="granted" && p.coarseLocation!=="granted") throw new Error("location permission denied");
   const p2=await Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:15000});
   return {lat:p2.coords.latitude,lon:p2.coords.longitude};
 }
 return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lon:p.coords.longitude}),reject,{enableHighAccuracy:true,timeout:15000}));
}
$("locate").onclick=async()=>{
 $("place").textContent="جارٍ تحديد الموقع…";
 try{
   coords=await getCoords();
   try{const g=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${coords.lat}&longitude=${coords.lon}&language=ar&format=json`);const j=await g.json();city=j.results?.[0]?.name||"موقعي";}catch{}
   $("place").textContent="📍 "+city;
   await Promise.all([loadWeather(),loadPrayers()]);
   loadNews();
 }catch(e){$("place").textContent="تعذر تحديد الموقع. تحقق من إذن الموقع وخدمات GPS.";}
};
async function loadWeather(){
 try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`);const j=await r.json(),c=j.current;
 $("temp").textContent=Math.round(c.temperature_2m)+"°";$("weatherDesc").textContent=`الرطوبة ${c.relative_humidity_2m}% · الرياح ${c.wind_speed_10m} كم/س`;
 $("weatherIcon").textContent=c.weather_code===0?"☀":c.weather_code<=3?"⛅":c.weather_code<=67?"🌧":"⛈";
 }catch{$("weatherDesc").textContent="تعذر تحميل الطقس حالياً";}
}
let prayerTimes=null;
async function loadPrayers(){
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
 if(!Capacitor.isNativePlatform() || !prayerTimes) return;
 try{
  const perm=await LocalNotifications.requestPermissions();
  if(perm.display!=="granted"){$("alertStatus").textContent="إذن الإشعارات غير ممنوح";return;}
  await LocalNotifications.cancel({notifications:[1,2,3,4,5]});
  const now=new Date(),items=[];
  ["Fajr","Dhuhr","Asr","Maghrib","Isha"].forEach((key,i)=>{
    const [h,m]=prayerTimes[key].split(":").map(Number),at=new Date();at.setHours(h,m,0,0);
    if(at<=now)at.setDate(at.getDate()+1);
    items.push({id:i+1,title:"حان وقت صلاة "+names[key],body:"حيّ على الصلاة",schedule:{at,allowWhileIdle:true},sound:"default"});
  });
  await LocalNotifications.schedule({notifications:items});
  $("alertStatus").textContent="تمت جدولة الصلوات القادمة";
 }catch(e){$("alertStatus").textContent="تعذر إعداد التنبيهات";}
}
$("enableAlerts").onclick=async()=>{if(!coords){$("place").textContent="حدد الموقع أولاً";return;}await loadPrayers();};
const feedUrl=()=>activeFeed==="local"?`https://news.google.com/rss/search?q=${encodeURIComponent(city+" Lebanon news")}&hl=ar&gl=LB&ceid=LB:ar`:activeFeed==="lebanon"?"https://news.google.com/rss/search?q=Lebanon&hl=ar&gl=LB&ceid=LB:ar":"https://news.google.com/rss?hl=ar&gl=LB&ceid=LB:ar";
async function loadNews(){
 const box=$("news");box.innerHTML='<p class="muted">جارٍ تحميل الأخبار…</p>';
 try{const r=await fetch("https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(feedUrl()));const j=await r.json();if(!j.items?.length)throw Error();
 box.innerHTML=j.items.slice(0,10).map(x=>`<a class="story" href="${safeUrl(x.link)}" target="_blank" rel="noopener"><b>${esc(x.title)}</b><small>${esc(x.author||"مصدر الخبر")}</small></a>`).join("");
 }catch{box.innerHTML='<p class="muted">الأخبار غير متاحة الآن. حاول لاحقاً.</p>';}
}
function esc(s=""){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function safeUrl(s=""){try{const u=new URL(s);return u.protocol==="https:"?u.href:"#";}catch{return "#";}}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");activeFeed=b.dataset.feed;loadNews();});
$("refreshNews").onclick=loadNews;
$("wallpaper").onchange=e=>{const f=e.target.files?.[0];if(!f)return;const u=URL.createObjectURL(f);document.body.style.backgroundImage=`linear-gradient(#071c2588,#071c25aa),url("${u}")`;};
$("clearWallpaper").onclick=()=>document.body.style.backgroundImage="";
if (new URLSearchParams(window.location.search).has("widget")) {
  document.body.classList.add("widget-mode");
}
