import{c as Y,j as e,a as F,s as G,b as r,l as q,g as B,t as X,R as $,h as R,C,T as I,r as O,E as D,H as U,k as K}from"./store-yZWyKG-Q.js";const A="Future Me",W="#RP",V="Who will you be? Play Spin & Throw, scan your card and add a nickname to join.",Z=`Who will you be? ${$.length} careers to discover. Play Spin & Throw to get yours.`,J=new URLSearchParams(window.location.search).get("theme")==="light",Q=12e3,ee=110,te=160,ae=t=>({roleId:t.roleId,edition:t.edition,serial:t.serial,accuracy:t.accuracy,correct:t.correct,questions:t.questions}),le=({card:t,width:l,showcase:p})=>{const o=O(t.roleId),c=I[o.track],s=D[t.edition],[x,m]=r.useState(0),h=K(o.art),b=t.edition==="legendary";return e.jsxs("div",{className:"wall-mini",style:{width:l},children:[e.jsx("div",{className:`wall-mini__card ${b?"wall-mini__card--legend":""}`,style:{background:`linear-gradient(150deg, ${s.colour}, ${s.colour2})`,"--ed":s.colour},children:e.jsxs("div",{className:"wall-mini__pic",style:{background:`radial-gradient(circle at 50% 35%, ${c.colour}aa, #020617 75%)`},children:[x<h.length?e.jsx("img",{src:h[x],alt:"",onError:()=>m(x+1),draggable:!1}):e.jsx("div",{className:"wall-mini__ph",children:e.jsx("span",{children:o.name})}),e.jsx("div",{className:"wall-mini__sheen"})]})}),e.jsxs("div",{className:"wall-mini__plate",style:{borderTopColor:c.colour},children:[e.jsx("b",{children:p?o.name:t.nickname}),e.jsx("span",{style:{color:c.colour},children:p?c.name:o.name})]})]})},ne=({cards:t,showcase:l,shift:p})=>{const o=r.useRef(null),[c,s]=r.useState({w:1e3,h:700});r.useLayoutEffect(()=>{const n=o.current;if(!n)return;const i=new ResizeObserver(()=>s({w:n.clientWidth,h:n.clientHeight}));return i.observe(n),s({w:n.clientWidth,h:n.clientHeight}),()=>i.disconnect()},[]);const x=t.slice(0,te),m=x.length,h=40,b=Math.max(200,c.w*.6),N=n=>{const i=Math.max(70,Math.min((c.h*.8/n-h-18)/1.5,200)),_=Math.max(8,Math.floor(2*Math.PI*b/(i*1.16)));return{rows:n,cardW:i,most:_}};let k=N(1);for(const n of[1,2,3,4])if(k=N(n),k.rows*k.most>=m)break;const{rows:y,cardW:f,most:z}=k,d=Math.max(Math.min(z,16),Math.min(z,Math.ceil(m/y))),E=f*1.5+h+18,a=n=>m?x[n%m]:void 0,v=r.useRef([]),S=r.useRef([]);return r.useEffect(()=>{let n=0;const i=performance.now(),_=u=>{const j=(u-i)/1e3*360/ee;for(let w=0;w<y;w++){const g=-(j+(w%2?180/d:0))*(w%2?-1:1),T=v.current[w];T&&(T.style.transform=`translateZ(${-b}px) rotateY(${g}deg)`);for(let M=0;M<d;M++){const L=S.current[w*d+M];if(!L)continue;const H=(M*360/d+g)*Math.PI/180,P=Math.cos(H);L.style.opacity=String(Math.min(.85,Math.max(0,.85-P*.95)))}}n=requestAnimationFrame(_)};return n=requestAnimationFrame(_),()=>cancelAnimationFrame(n)},[y,d,b]),e.jsxs("div",{ref:o,className:"wall-stage",children:[e.jsx("div",{className:"wall-floor"}),e.jsx("div",{className:"wall-rings",style:{height:y*E,transform:p?"translateX(17%) scale(.86)":"none"},children:Array.from({length:y},(n,i)=>e.jsx("div",{className:"wall-ringslot",style:{height:E},children:e.jsx("div",{className:"wall-ring",ref:_=>{v.current[i]=_},children:Array.from({length:d},(_,u)=>{const j=a(i*d+u);return e.jsxs("div",{className:"wall-slot",style:{width:f,marginLeft:-f/2,transform:`rotateY(${u*360/d}deg) translateZ(${b}px)`},children:[j?e.jsx(le,{card:j,width:f,showcase:l},j.word):e.jsx("div",{className:"wall-empty",style:{width:f,height:f*1.5}}),e.jsx("div",{className:"wall-shade",ref:w=>{S.current[i*d+u]=w}})]},u)})})},i))}),e.jsx("div",{className:"wall-fog"})]})},re=({card:t,isNew:l,height:p})=>{const o=Math.round(p/C);if(!t)return e.jsxs("div",{className:"wall-spot",children:[e.jsx("div",{className:"wall-spot__beam"}),e.jsx("div",{className:"wall-ghost",style:{width:o,height:p},children:e.jsx("span",{children:"Your card here"})}),e.jsxs("div",{className:"wall-spot__name",children:[e.jsx("p",{className:"wall-spot__nick",children:"Be the first!"}),e.jsx("p",{className:"wall-spot__role",children:"Play, scan your card, add a nickname"})]})]});const c=O(t.roleId),s=I[c.track],x=D[t.edition];return e.jsxs("div",{className:"wall-spot",style:{"--track":s.colour,"--ed":x.colour},children:[e.jsx("div",{className:"wall-spot__beam"}),e.jsxs("div",{className:"wall-spot__card",children:[l&&e.jsx("div",{className:"wall-burst"}),e.jsx(U,{card:ae(t),width:o,idle:!0,tapToFlip:!1})]},t.word),e.jsxs("div",{className:"wall-spot__name",children:[l&&e.jsx("p",{className:"wall-spot__new",children:"Just joined!"}),e.jsx("p",{className:"wall-spot__nick",children:t.nickname}),e.jsxs("p",{className:"wall-spot__role",children:["future ",e.jsx("b",{style:{color:s.colour},children:c.name})]}),e.jsx("p",{className:"wall-spot__dip",children:s.diploma})]},`n-${t.word}`)]})};function se(){const[t,l]=r.useState({w:window.innerWidth,h:window.innerHeight});return r.useEffect(()=>{const p=()=>l({w:window.innerWidth,h:window.innerHeight});return window.addEventListener("resize",p),()=>window.removeEventListener("resize",p)},[]),t}const oe=()=>{const t=G(),[l,p]=r.useState(null),[o,c]=r.useState(""),[s,x]=r.useState(null),m=r.useRef(null),[h,b]=r.useState(null),N=se();r.useEffect(()=>{if(t==="none")return;let a,v=!0;return q().then(S=>{if(!v)return;if(!S){c("Could not load the database.");return}let n=0;a=S.watchWall(j=>{c(""),window.clearTimeout(n),n=window.setTimeout(()=>i(),1500);const w=j.filter(g=>!g.hidden&&g.showOnWall&&g.nickname);if(m.current){const g=w.find(T=>!m.current.has(T.word));g&&b({word:g.word,isNew:!0,until:Date.now()+Q})}m.current=new Set(w.map(g=>g.word)),p(w)},j=>c(B(j)));function i(){return S.countDay(X()).then(x).catch(()=>{})}i();const _=window.setInterval(i,6e4),u=a;a=()=>{u==null||u(),window.clearInterval(_)}}),()=>{v=!1,a==null||a()}},[t]),r.useEffect(()=>{if(!h)return;const a=window.setTimeout(()=>b(null),Math.max(0,h.until-Date.now()));return()=>window.clearTimeout(a)},[h]);const k=r.useRef(null),y=h?(l==null?void 0:l.find(a=>a.word===h.word))??null:null;y&&(k.current=y);const f=!!y,z=r.useMemo(()=>$.map((a,v)=>({word:`career-${a.id}`,data:"",roleId:a.id,edition:R[v%R.length],accuracy:0,correct:0,questions:0,serial:0,day:"",createdAt:null,hidden:!1,nickname:a.name,showOnWall:!0})),[]),d=N.w<820,E=d?Math.min(N.h*.5,420):Math.min(N.h*.6,N.w*.3*C);return t==="none"?e.jsxs("div",{className:"h-full flex flex-col items-center justify-center gap-3 text-center px-6",children:[e.jsxs("h1",{className:"text-3xl font-black italic uppercase",children:[A," ",W]}),e.jsx("p",{className:"text-slate-400 max-w-lg",children:'The wall needs the free card database. Fill in content/firebase.json and build the card website again (README, "Card database and wall").'})]}):e.jsxs("div",{className:`wall-root ${J?"wall-root--light":""}`,children:[e.jsx("div",{className:"wall-sky"}),e.jsxs("header",{className:"wall-head",children:[e.jsxs("div",{className:"min-w-0",children:[e.jsx("p",{className:"wall-brand",children:"./level_upIT · School of Infocomm"}),e.jsxs("h1",{className:"wall-title",children:[A," ",e.jsx("span",{className:"wall-tag",children:W})]}),e.jsx("p",{className:"wall-sub",children:l!=null&&l.length?V:Z})]}),e.jsx("div",{className:"wall-stats",children:[["Players today",s==null?void 0:s.players],["On the wall",(l==null?void 0:l.length)??0],["Legendary today",s==null?void 0:s.legendaries]].map(([a,v])=>e.jsxs("div",{className:"wall-stat",children:[e.jsx("b",{"data-stat":a,children:v??"–"}),e.jsx("span",{children:a})]},a))})]}),e.jsxs("main",{className:`wall-main ${d?"wall-main--narrow":""}`,children:[l===null?e.jsxs("div",{className:"wall-stage wall-stage--empty",children:[e.jsx("div",{className:"wall-floor"}),e.jsx("p",{children:o?`Can't reach the wall: ${o}`:"Loading…"})]}):e.jsx(ne,{cards:l.length?l:z,showcase:!l.length,shift:f&&!d}),e.jsx("div",{className:`wall-spotpanel ${f?"is-in":""}`,"aria-hidden":!f,children:k.current&&e.jsx(re,{card:k.current,isNew:!0,height:E})})]}),e.jsx("footer",{className:"wall-legend",children:Object.values(I).map(a=>e.jsxs("span",{children:[e.jsx("i",{style:{background:a.colour,boxShadow:`0 0 10px ${a.colour}`}}),a.name]},a.id))}),o&&l!==null&&e.jsxs("p",{className:"wall-error",children:["Reconnecting… (",o,")"]})]})},ie=`
.wall-root { position: relative; height: 100%; display: flex; flex-direction: column; overflow: hidden; color: #fff; }
.wall-sky { position: absolute; inset: 0; pointer-events: none; background: #020617; }
.wall-sky::after { content: ''; position: absolute; inset: 0; opacity: .04; background-image: radial-gradient(circle, white 1px, transparent 1px); background-size: 30px 30px; }
.wall-head { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 32px; padding: 22px 32px 0; }
.wall-brand { font-size: 12px; font-weight: 700; letter-spacing: .3em; text-transform: uppercase; color: #94a3b8; }
.wall-title { font-size: clamp(40px, 5.2vw, 76px); font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.05em; line-height: .95; padding: 0 .15em .06em 0;
  background: linear-gradient(90deg, #dc2626, #f97316, #f59e0b); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wall-sub { font-size: 15px; font-weight: 600; color: #94a3b8; }
.wall-stats { display: flex; gap: 10px; }
.wall-stat { min-width: 108px; padding: 8px 14px; border-radius: 16px; text-align: center; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1); backdrop-filter: blur(6px); }
.wall-stat b { display: block; font-size: 30px; font-weight: 900; font-variant-numeric: tabular-nums; }
.wall-stat span { font-size: 10px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #94a3b8; }

.wall-main { position: relative; z-index: 1; flex: 1 1 auto; min-height: 0; display: flex; }
.wall-main > .wall-stage { flex: 1 1 auto; }
.wall-spotpanel { position: absolute; left: 0; top: 0; bottom: 0; width: 36%; z-index: 3; pointer-events: none;
  transform: translateX(-105%); opacity: 0; transition: transform .9s cubic-bezier(.2,.8,.2,1), opacity .6s ease;
  background: linear-gradient(90deg, var(--wall-bg, #020617) 0%, var(--wall-bg, #020617) 70%, transparent 100%); }
.wall-spotpanel.is-in { transform: none; opacity: 1; }
.wall-rings { transition: transform 1s cubic-bezier(.2,.8,.2,1); }

/* Spotlight */
.wall-spot { position: relative; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 8px 12px; perspective: 1200px; }
.wall-spot__beam { position: absolute; left: 50%; top: -12%; width: 140%; height: 125%; transform: translateX(-50%); pointer-events: none;
  background: conic-gradient(from 180deg at 50% 0%, transparent 160deg, color-mix(in srgb, var(--track, #f97316) 26%, transparent) 172deg, rgba(255,255,255,.10) 180deg, color-mix(in srgb, var(--track, #f97316) 26%, transparent) 188deg, transparent 200deg);
  filter: blur(6px); }
.wall-spot__card { position: relative; animation: spot-in 1.1s cubic-bezier(.16,.9,.25,1.05) both; filter: drop-shadow(0 30px 40px rgba(0,0,0,.7)) drop-shadow(0 0 30px color-mix(in srgb, var(--ed) 45%, transparent)); }
@keyframes spot-in { from { opacity: 0; transform: translate3d(0, 40px, -500px) rotateY(-70deg) scale(.7); } to { opacity: 1; transform: none; } }
.wall-burst { position: absolute; inset: -30%; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, var(--ed) 70%, white) 0%, color-mix(in srgb, var(--ed) 35%, transparent) 30%, transparent 62%);
  animation: burst 1.6s ease-out both; }
@keyframes burst { 0% { opacity: 0; transform: scale(.3); } 25% { opacity: 1; } 100% { opacity: 0; transform: scale(1.4); } }
.wall-spot__name { position: relative; text-align: center; animation: name-in .8s .35s ease-out both; }
@keyframes name-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.wall-spot__new { display: inline-block; margin-bottom: 6px; padding: 3px 12px; border-radius: 99px; font-size: 12px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #fff; background: #dc2626; box-shadow: 0 0 20px rgba(220,38,38,.55); }
.wall-spot__nick { font-size: clamp(26px, 2.6vw, 40px); font-weight: 900; line-height: 1.05; }
.wall-spot__role { font-size: 17px; font-weight: 600; color: #cbd5e1; }
.wall-spot__dip { margin-top: 2px; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #64748b; }
.wall-ghost { display: flex; align-items: center; justify-content: center; border-radius: 16px; border: 2px dashed rgba(255,255,255,.25); background: rgba(255,255,255,.03); color: #64748b; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; font-size: 13px; }

/* Gallery */
.wall-stage { position: relative; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; perspective: 2600px; perspective-origin: 50% 30%; overflow: hidden; }
.wall-stage--empty { color: #475569; font-weight: 700; }
.wall-stage--empty p { position: relative; }
.wall-floor { position: absolute; left: 5%; right: 5%; bottom: 2%; height: 30%; pointer-events: none;
  background: radial-gradient(50% 50% at 50% 50%, rgba(249,115,22,.14), rgba(220,38,38,.06) 55%, transparent 75%);
  transform: perspective(600px) rotateX(70deg); filter: blur(4px); }
.wall-rings { position: relative; width: 100%; transform-origin: 50% 50%; display: flex; flex-direction: column; transform-style: preserve-3d; }
.wall-ringslot { position: relative; transform-style: preserve-3d; }
.wall-ring { position: absolute; left: 50%; top: 0; width: 0; height: 100%; transform-style: preserve-3d; will-change: transform; }
.wall-slot { position: absolute; top: 0; transform-style: preserve-3d; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.wall-shade { position: absolute; inset: -2px; background: var(--wall-bg, #020617); pointer-events: none; border-radius: 12px; }
.wall-empty { border-radius: 10px; border: 1px dashed rgba(255,255,255,.08); }
.wall-fog { position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, var(--wall-bg, #020617) 0%, transparent 16%, transparent 84%, var(--wall-bg, #020617) 100%); }

.wall-mini { display: flex; flex-direction: column; align-items: stretch; }
.wall-mini__card { padding: 3px; border-radius: 9px; box-shadow: 0 10px 22px rgba(0,0,0,.6); }
.wall-mini__card--legend { box-shadow: 0 0 22px 4px color-mix(in srgb, var(--ed) 65%, transparent), 0 10px 22px rgba(0,0,0,.6); animation: legend 2.4s ease-in-out infinite; }
@keyframes legend { 50% { box-shadow: 0 0 34px 9px color-mix(in srgb, var(--ed) 85%, transparent), 0 10px 22px rgba(0,0,0,.6); } }
.wall-mini__pic { position: relative; aspect-ratio: 2 / 3; border-radius: 6px; overflow: hidden; }
.wall-mini__pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.wall-mini__ph { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 8%; text-align: center; font-weight: 900; font-size: 12px; line-height: 1.1; text-transform: uppercase; }
.wall-mini__sheen { position: absolute; inset: 0; background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,.18) 48%, transparent 60%); mix-blend-mode: screen; }
.wall-mini__plate { margin-top: 6px; padding: 4px 6px; border-radius: 6px; border-top: 2px solid; background: rgba(15,23,42,.92); text-align: center; overflow: hidden; }
.wall-mini__plate b { display: block; font-size: 13px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wall-mini__plate span { display: block; font-size: 9px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: .02em; }

.wall-legend { position: relative; z-index: 2; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 22px; padding: 6px 24px 16px; font-size: 13px; font-weight: 700; color: #cbd5e1; }
.wall-legend span { display: inline-flex; align-items: center; gap: 8px; }
.wall-legend i { width: 10px; height: 10px; border-radius: 50%; }
.wall-error { position: absolute; bottom: 10px; right: 20px; font-size: 12px; font-weight: 700; color: #fbbf24; }
.wall-root--light { --wall-bg: #f8fafc; color: #0f172a; }
.wall-root--light .wall-sky { background: #f8fafc; }
.wall-root--light .wall-sky::after { opacity: .10; background-image: radial-gradient(circle, #64748b 1px, transparent 1px); }
.wall-root--light .wall-brand, .wall-root--light .wall-sub, .wall-root--light .wall-stat span { color: #64748b; }
.wall-root--light .wall-title { background: linear-gradient(90deg, #dc2626, #ea580c, #f97316); -webkit-background-clip: text; background-clip: text; }
.wall-root--light .wall-stat { background: #fff; border-color: #e2e8f0; box-shadow: 0 4px 14px rgba(15,23,42,.06); }
.wall-root--light .wall-spot__role { color: #334155; }
.wall-root--light .wall-spot__dip { color: #94a3b8; }
.wall-root--light .wall-spot__beam { opacity: .35; }
.wall-root--light .wall-spot__card { filter: drop-shadow(0 30px 34px rgba(15,23,42,.35)); }
.wall-root--light .wall-mini__card { box-shadow: 0 12px 20px rgba(15,23,42,.28); }
.wall-root--light .wall-mini__plate { background: #fff; box-shadow: 0 2px 8px rgba(15,23,42,.10); }
.wall-root--light .wall-mini__plate b { color: #0f172a; }
.wall-root--light .wall-floor { background: radial-gradient(50% 50% at 50% 50%, rgba(15,23,42,.16), rgba(15,23,42,.05) 55%, transparent 75%); }
.wall-root--light .wall-legend { color: #334155; }
.wall-root--light .wall-ghost { border-color: #cbd5e1; background: #fff; color: #94a3b8; }
@media (max-width: 820px) {
  .wall-root { overflow-y: auto; }
  .wall-main { flex: none; display: block; }
  .wall-main--narrow .wall-stage { height: 440px; }
  .wall-main { flex-direction: column; }
  .wall-spotpanel { position: static; width: auto; transform: none; background: none; display: none; }
  .wall-spotpanel.is-in { display: block; order: -1; }
  .wall-spot { height: auto; padding: 16px 12px 8px; }
  .wall-head { padding: 16px 16px 0; }
  .wall-stats { width: 100%; }
  .wall-stat { flex: 1; min-width: 0; }
}
`;Y.createRoot(document.getElementById("root")).render(e.jsxs(F.StrictMode,{children:[e.jsx("style",{children:ie}),e.jsx("div",{className:"h-[100dvh] w-full overflow-hidden bg-slate-950 font-sans",children:e.jsx(oe,{})})]}));
