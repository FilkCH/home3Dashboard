/* ---------- Nachtruhe: nach Ruhe fast schwarz, nur eine schwache Uhr. Berühren weckt. ---------- */
const mins=v=>{if(typeof v==='number')return v;const[h,m]=String(v).split(':');return+h*60+(+m||0);};
const Night=Base=>class extends Base{
  get isNight(){return this.cfg.night!==false&&this.quiet;}
  // Nachtzeit, gilt auch für den Alarmton
  get quiet(){const n=this.cfg.night||null;const a=mins(n?.from??'23:00'),b=mins(n?.to??'07:00'),d=this.now(),t=d.getHours()*60+d.getMinutes();return a<b?t>=a&&t<b:a>b&&(t>=a||t<b);}
  nightTick(){const st=this.q('.stage'),d=Math.max(0,Math.min(1,+(this.cfg.night?.dim??.95)));st.style.setProperty('--nd',d);st.style.setProperty('--nc',d>=1?0:.32);st.classList.toggle('night',this.isNight);}
};
