/* ---------- Kiosk: Kopfzeile und Seitenleiste von Home Assistant ausblenden ----------
   Uhr gedrückt halten blendet sie auf diesem Gerät ein oder aus. */
const BARS='wohnung3d_bars';
const Kiosk=Base=>class extends Base{
  get showBars(){try{return localStorage.getItem(BARS)==='1';}catch(e){return!!this._sb;}}
  // Nur im echten Dashboard, nicht in der Kartenvorschau und nicht beim Bearbeiten
  hui(){let n=this;while(n&&n.localName!=='hui-root')n=n.assignedSlot||n.parentNode||n.host;return n;}
  kiosk(){const r=this.hui();this.bars(this.cfg.kiosk===false||this.showBars||!r||!!r.lovelace?.editMode,r);}
  bars(show,r){if(show===!this._ko)return;const ev=on=>window.dispatchEvent(new CustomEvent('hass-kiosk-mode',{detail:{enable:on}}));
    if(show){this._ko.st.remove();this._ko.r.style.removeProperty('--header-height');if(this._ko.own)ev(false);this._ko=null;}
    else{const st=document.createElement('style');st.textContent='.header{display:none!important}';(r.shadowRoot||r).append(st);r.style.setProperty('--header-height','0px');this._ko={r,st,own:!document.querySelector('home-assistant')?.hass?.kioskMode};if(this._ko.own)ev(true);}
    if(this.ready&&this.isConnected)requestAnimationFrame(()=>{this.size();this.need();});}
  kioskInit(){const c=this.q('time');let h;const stop=()=>clearTimeout(h);c.onpointerdown=()=>{stop();h=setTimeout(()=>{const s=!this.showBars;this._sb=s;try{localStorage.setItem(BARS,s?'1':'0');}catch(e){}this.kiosk();},900);};
    c.onpointerup=c.onpointerleave=c.onpointercancel=stop;c.oncontextmenu=e=>e.preventDefault();this.kiosk();}
};
