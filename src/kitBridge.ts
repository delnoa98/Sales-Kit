export const KIT_URL = 'https://tsr-kit.delnoa98.workers.dev/';

/**
 * Runs inside the Sales Kit page. It hands the saved quotes and the sync passcode to the app whenever they change, and turns the three
 * work links into tab switches. The page itself isn't changed, so the web version keeps working the same.
 */
export const KIT_BRIDGE = `(function(){
  if(window.__kitApp)return;window.__kitApp=true;
  var post=function(m){window.ReactNativeWebView.postMessage(JSON.stringify(m))};
  var last=null,shown=false;
  function present(){var p=document.body.classList.contains('present');if(p!==shown){shown=p;post({t:'present',on:p})}}
  new MutationObserver(present).observe(document.body,{attributes:true,attributeFilter:['class']});present();
  function send(){try{var q=localStorage.getItem('tsr-quotes')||'[]';if(q!==last){last=q;post({t:'quotes',quotes:JSON.parse(q)})}}catch(e){}}
  var pass=null;
  function code(){var e=document.getElementById('kitCode'),v=e?e.value.trim():'';if(v!==pass){pass=v;post({t:'code',code:v})}}
  send();code();setInterval(function(){send();code()},2000);
  var links={tabCC:'cc',tabBP:'bp',tabVIP:'vip'};
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest&&e.target.closest('a');
    if(a&&links[a.id]){e.preventDefault();e.stopImmediatePropagation();post({t:'tab',tab:links[a.id],url:a.href})}
  },true);
  var css=document.createElement('style');css.textContent='#tabCC,#tabBP,#tabVIP{display:none!important}#tabs{grid-template-columns:repeat(3,1fr)!important}';document.head.appendChild(css);
})();true;`;

const js = (v: string) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');

/** Fills in the quote form. The page only opens its save panel once a price is typed, so the panel is shown directly. */
export const startQuote = (f: { addr?: string; name?: string; notes?: string }) => `(function(){
  var b=document.querySelector('#tabs [data-v="calc"]');if(b)b.click();
  var s=function(id,v,add){var e=document.getElementById(id);if(e&&v){e.value=add&&e.value?e.value+' · '+v:v;e.dispatchEvent(new Event('input',{bubbles:true}))}};
  s('qAddr',${js(f.addr ?? '')});s('qName',${js(f.name ?? '')});s('qNotes',${js(f.notes ?? '')},true);
  var p=document.getElementById('savePanel');if(p)p.hidden=false;
  var pr=document.getElementById('price');if(pr)pr.scrollIntoView({block:'center'});
})();true;`;
export const openQuotes = `(function(){var b=document.querySelector('#tabs [data-v="quotes"]');if(b)b.click()})();true;`;
/** Same as typing it into the page's own Settings, which saves it and loads the quotes. */
export const setPasscodeJs = (code: string) => `(function(){var e=document.getElementById('kitCode');if(!e)return;e.value=${js(code)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})();true;`;
