(() => {
 const p=new URLSearchParams(location.search), kind=p.get("widget")==="weather"?"weather":"clock";
 const $=id=>document.getElementById(id);
 const clockMode=kind==="clock";
 $("title").textContent=clockMode?"الساعة":"الطقس";
 $("tag").textContent=clockMode?"CLOCK WIDGET":"WEATHER WIDGET";
 $("kicker").textContent=clockMode?"TIME / DIGITAL CLOCK":"LIVE / WEATHER MONITOR";
 $("clock").hidden=!clockMode; $("today").hidden=!clockMode; $("caption").hidden=!clockMode;
 $("weatherLine").hidden=clockMode; $("desc").hidden=clockMode; $("place").hidden=clockMode;
 if(clockMode){
   const tick=()=>{const d=new Date();$("clock").textContent=d.toLocaleTimeString("ar-LB",{hour:"2-digit",minute:"2-digit",second:"2-digit"});$("today").textContent=d.toLocaleDateString("ar-LB",{weekday:"long",year:"numeric",month:"long",day:"numeric"});};
   tick();setInterval(tick,1000);return;
 }
 const codes=[[0,"☀","صحو"],[1,"🌤","غائم جزئياً"],[2,"⛅","غائم جزئياً"],[3,"☁","غائم"],[45,"🌫","ضباب"],[51,"🌦","رذاذ"],[61,"🌧","مطر"],[71,"❄","ثلوج"],[80,"🌧","زخات مطر"],[95,"⛈","عاصفة رعدية"]];
 async function refresh(){
  $("desc").textContent="جارٍ تحميل الطقس…";$("desc").classList.remove("error");
  try{
   let city=localStorage.getItem("salati-city")||"Tripoli";
   let geo=await fetch("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(city)+"&count=5&language=ar&format=json");
   if(!geo.ok)throw Error("تعذر تحديد المدينة");
   let gj=await geo.json(),m=(gj.results||[]).find(x=>x.country_code==="LB")||(gj.results||[])[0];
   if(!m)throw Error("لم يتم العثور على المدينة");
   let r=await fetch("https://api.open-meteo.com/v1/forecast?latitude="+m.latitude+"&longitude="+m.longitude+"&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto");
   if(!r.ok)throw Error("تعذر الاتصال بخدمة الطقس");
   let c=(await r.json()).current;if(!c)throw Error("بيانات الطقس غير متاحة");
   let w=[...codes].reverse().find(x=>c.weather_code>=x[0])||codes[0];
   $("icon").textContent=w[1];$("temp").textContent=Math.round(c.temperature_2m)+"°";
   $("desc").textContent=w[2]+" · الرطوبة "+c.relative_humidity_2m+"% · الرياح "+c.wind_speed_10m+" كم/س";
   $("place").textContent="📍 "+[m.name,m.country].filter(Boolean).join("، ");
  }catch(e){$("desc").textContent=e.message||"تعذر تحميل الطقس؛ تحقق من الإنترنت";$("desc").classList.add("error");}
 }
 refresh();setInterval(refresh,10*60*1000);
})();