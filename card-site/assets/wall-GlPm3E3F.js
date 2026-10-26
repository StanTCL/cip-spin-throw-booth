import{c as C,j as e,a as D,s as H,b as i,l as O,g as P,t as Y,C as T,T as E,r as L,E as A,H as F,h as G}from"./store-g7utMGL-.js";const R="Future Me",M="#RP",q="Who will you be? Play Spin & Throw, scan your card and add a nickname to join.",B=8e3,X=12e3,K=110,V=84,Z=a=>({roleId:a.roleId,edition:a.edition,serial:a.serial,accuracy:a.accuracy,correct:a.correct,questions:a.questions}),J=({card:a,width:t})=>{const o=L(a.roleId),d=E[o.track],p=A[a.edition],[l,_]=i.useState(0),m=G(o.art),c=a.edition==="legendary";return e.jsxs("div",{className:"wall-mini",style:{width:t},children:[e.jsx("div",{className:`wall-mini__card ${c?"wall-mini__card--legend":""}`,style:{background:`linear-gradient(150deg, ${p.colour}, ${p.colour2})`,"--ed":p.colour},children:e.jsxs("div",{className:"wall-mini__pic",style:{background:`radial-gradient(circle at 50% 35%, ${d.colour}aa, #020617 75%)`},children:[l<m.length?e.jsx("img",{src:m[l],alt:"",onError:()=>_(l+1),draggable:!1}):e.jsx("div",{className:"wall-mini__ph",children:e.jsx("span",{children:o.name})}),e.jsx("div",{className:"wall-mini__sheen"})]})}),e.jsxs("div",{className:"wall-mini__plate",style:{borderTopColor:d.colour},children:[e.jsx("b",{children:a.nickname}),e.jsx("span",{style:{color:d.colour},children:o.name})]})]})},U=({cards:a})=>{const t=i.useRef(null),[o,d]=i.useState({w:1e3,h:700});i.useLayoutEffect(()=>{const n=t.current;if(!n)return;const s=new ResizeObserver(()=>d({w:n.clientWidth,h:n.clientHeight}));return s.observe(n),d({w:n.clientWidth,h:n.clientHeight}),()=>s.disconnect()},[]);const p=a.slice(0,V),l=p.length,_=40,m=Math.max(200,o.w*.5),c=n=>{const s=Math.max(70,Math.min((o.h*.8/n-_-18)/1.5,200)),f=Math.max(8,Math.floor(2*Math.PI*m/(s*1.16)));return{rows:n,cardW:s,perRow:f}};let N=c(1);for(const n of[1,2,3])if(N=c(n),N.rows*N.perRow>=l)break;const{rows:y,cardW:h,perRow:w}=N,k=h*1.5+_+18,r=n=>l?p[n%l]:void 0,x=i.useRef([]),b=i.useRef([]);return i.useEffect(()=>{let n=0;const s=performance.now(),f=v=>{const j=(v-s)/1e3*360/K;for(let g=0;g<y;g++){const u=-(j+(g%2?180/w:0))*(g%2?-1:1),S=x.current[g];S&&(S.style.transform=`translateZ(${-m}px) rotateY(${u}deg)`);for(let z=0;z<w;z++){const I=b.current[g*w+z];if(!I)continue;const W=(z*360/w+u)*Math.PI/180,$=Math.cos(W);I.style.opacity=String(Math.min(.85,Math.max(0,.85-$*.95)))}}n=requestAnimationFrame(f)};return n=requestAnimationFrame(f),()=>cancelAnimationFrame(n)},[y,w,m]),e.jsxs("div",{ref:t,className:"wall-stage",children:[e.jsx("div",{className:"wall-floor"}),e.jsx("div",{className:"wall-rings",style:{height:y*k},children:Array.from({length:y},(n,s)=>e.jsx("div",{className:"wall-ringslot",style:{height:k},children:e.jsx("div",{className:"wall-ring",ref:f=>{x.current[s]=f},children:Array.from({length:w},(f,v)=>{const j=r(s*w+v);return e.jsxs("div",{className:"wall-slot",style:{width:h,marginLeft:-h/2,transform:`rotateY(${v*360/w}deg) translateZ(${m}px)`},children:[j?e.jsx(J,{card:j,width:h},j.word):e.jsx("div",{className:"wall-empty",style:{width:h,height:h*1.5}}),e.jsx("div",{className:"wall-shade",ref:g=>{b.current[s*w+v]=g}})]},v)})})},s))}),e.jsx("div",{className:"wall-fog"})]})},Q=({card:a,isNew:t,height:o})=>{const d=Math.round(o/T);if(!a)return e.jsxs("div",{className:"wall-spot",children:[e.jsx("div",{className:"wall-spot__beam"}),e.jsx("div",{className:"wall-ghost",style:{width:d,height:o},children:e.jsx("span",{children:"Your card here"})}),e.jsxs("div",{className:"wall-spot__name",children:[e.jsx("p",{className:"wall-spot__nick",children:"Be the first!"}),e.jsx("p",{className:"wall-spot__role",children:"Play, scan your card, add a nickname"})]})]});const p=L(a.roleId),l=E[p.track],_=A[a.edition];return e.jsxs("div",{className:"wall-spot",style:{"--track":l.colour,"--ed":_.colour},children:[e.jsx("div",{className:"wall-spot__beam"}),e.jsxs("div",{className:"wall-spot__card",children:[t&&e.jsx("div",{className:"wall-burst"}),e.jsx(F,{card:Z(a),width:d,idle:!0,tapToFlip:!1})]},a.word),e.jsxs("div",{className:"wall-spot__name",children:[t&&e.jsx("p",{className:"wall-spot__new",children:"Just joined!"}),e.jsx("p",{className:"wall-spot__nick",children:a.nickname}),e.jsxs("p",{className:"wall-spot__role",children:["future ",e.jsx("b",{style:{color:l.colour},children:p.name})]}),e.jsx("p",{className:"wall-spot__dip",children:l.diploma})]},`n-${a.word}`)]})};function ee(){const[a,t]=i.useState({w:window.innerWidth,h:window.innerHeight});return i.useEffect(()=>{const o=()=>t({w:window.innerWidth,h:window.innerHeight});return window.addEventListener("resize",o),()=>window.removeEventListener("resize",o)},[]),a}const te=()=>{const a=H(),[t,o]=i.useState(null),[d,p]=i.useState(""),[l,_]=i.useState(null),m=i.useRef(null),[c,N]=i.useState(null),y=ee();i.useEffect(()=>{if(a==="none")return;let r,x=!0;return O().then(b=>{if(!x)return;if(!b){p("Could not load the database.");return}let n=0;r=b.watchWall(j=>{p(""),window.clearTimeout(n),n=window.setTimeout(()=>s(),1500);const g=j.filter(u=>!u.hidden&&u.showOnWall&&u.nickname);if(m.current){const u=g.find(S=>!m.current.has(S.word));u&&N({word:u.word,isNew:!0,until:Date.now()+X})}m.current=new Set(g.map(u=>u.word)),o(g)},j=>p(P(j)));function s(){return b.countDay(Y()).then(_).catch(()=>{})}s();const f=window.setInterval(s,6e4),v=r;r=()=>{v==null||v(),window.clearInterval(f)}}),()=>{x=!1,r==null||r()}},[a]),i.useEffect(()=>{if(!(t!=null&&t.length))return;const r=window.setInterval(()=>{N(x=>{if(x&&Date.now()<x.until)return x;const b=t.slice(0,20),n=x?b.findIndex(f=>f.word===x.word):-1;return{word:b[(n+1)%b.length].word,isNew:!1,until:Date.now()+B}})},1e3);return()=>window.clearInterval(r)},[t]);const h=i.useMemo(()=>t!=null&&t.length?t.find(r=>r.word===(c==null?void 0:c.word))??t[0]:null,[t,c]),w=y.w<820,k=w?Math.min(y.h*.5,420):Math.min(y.h*.6,y.w*.3*T);return a==="none"?e.jsxs("div",{className:"h-full flex flex-col items-center justify-center gap-3 text-center px-6",children:[e.jsxs("h1",{className:"text-3xl font-black italic uppercase",children:[R," ",M]}),e.jsx("p",{className:"text-slate-400 max-w-lg",children:'The wall needs the free card database. Fill in content/firebase.json and build the card website again (README, "Card database and wall").'})]}):e.jsxs("div",{className:"wall-root",children:[e.jsx("div",{className:"wall-sky"}),e.jsxs("header",{className:"wall-head",children:[e.jsxs("div",{className:"min-w-0",children:[e.jsx("p",{className:"wall-brand",children:"./level_upIT · School of Infocomm"}),e.jsxs("h1",{className:"wall-title",children:[R," ",e.jsx("span",{className:"wall-tag",children:M})]}),e.jsx("p",{className:"wall-sub",children:q})]}),e.jsx("div",{className:"wall-stats",children:[["Players today",l==null?void 0:l.players],["On the wall",(t==null?void 0:t.length)??0],["Legendary today",l==null?void 0:l.legendaries]].map(([r,x])=>e.jsxs("div",{className:"wall-stat",children:[e.jsx("b",{"data-stat":r,children:x??"–"}),e.jsx("span",{children:r})]},r))})]}),e.jsxs("main",{className:`wall-main ${w?"wall-main--narrow":""}`,children:[e.jsx(Q,{card:h,isNew:!!(c!=null&&c.isNew)&&c.word===(h==null?void 0:h.word)&&Date.now()<c.until,height:k}),t&&t.length>0?e.jsx(U,{cards:t}):e.jsxs("div",{className:"wall-stage wall-stage--empty",children:[e.jsx("div",{className:"wall-floor"}),e.jsx("p",{children:t===null?d?`Can't reach the wall: ${d}`:"Loading…":"The gallery fills up as players join."})]})]}),e.jsx("footer",{className:"wall-legend",children:Object.values(E).map(r=>e.jsxs("span",{children:[e.jsx("i",{style:{background:r.colour,boxShadow:`0 0 10px ${r.colour}`}}),r.name]},r.id))}),d&&t!==null&&e.jsxs("p",{className:"wall-error",children:["Reconnecting… (",d,")"]})]})},ae=`
.wall-root { position: relative; height: 100%; display: flex; flex-direction: column; overflow: hidden; color: #fff; }
.wall-sky { position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(60% 50% at 70% 62%, rgba(56, 189, 248, 0.10), transparent 70%),
    radial-gradient(40% 45% at 22% 55%, rgba(249, 115, 22, 0.10), transparent 70%),
    radial-gradient(1px 1px at 12% 18%, rgba(255,255,255,.5), transparent 2px),
    radial-gradient(1px 1px at 35% 8%, rgba(255,255,255,.35), transparent 2px),
    radial-gradient(1px 1px at 58% 22%, rgba(255,255,255,.4), transparent 2px),
    radial-gradient(1px 1px at 82% 12%, rgba(255,255,255,.35), transparent 2px),
    radial-gradient(1px 1px at 92% 34%, rgba(255,255,255,.3), transparent 2px),
    linear-gradient(180deg, #020617 0%, #050b1f 55%, #020617 100%); }
.wall-head { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 32px; padding: 22px 32px 0; }
.wall-brand { font-size: 12px; font-weight: 800; letter-spacing: .3em; text-transform: uppercase; color: #86efac; }
.wall-title { font-size: clamp(40px, 5.2vw, 76px); font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.04em; line-height: .95; padding: 0 .12em .06em 0;
  background: linear-gradient(90deg, #f97316, #fbbf24 45%, #a3e635); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 24px rgba(249,115,22,.35)); }
.wall-tag { font-style: normal; letter-spacing: -0.02em; background: linear-gradient(90deg, #a3e635, #4ade80); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wall-sub { font-size: 15px; font-weight: 600; color: #94a3b8; }
.wall-stats { display: flex; gap: 10px; }
.wall-stat { min-width: 108px; padding: 8px 14px; border-radius: 16px; text-align: center; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.1); backdrop-filter: blur(6px); }
.wall-stat b { display: block; font-size: 30px; font-weight: 900; font-variant-numeric: tabular-nums; }
.wall-stat span { font-size: 10px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #94a3b8; }

.wall-main { position: relative; z-index: 1; flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 34fr) minmax(0, 66fr); align-items: center; }
.wall-main--narrow { grid-template-columns: 1fr; grid-template-rows: auto minmax(320px, 1fr); overflow-y: auto; }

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
.wall-spot__new { display: inline-block; margin-bottom: 6px; padding: 3px 12px; border-radius: 99px; font-size: 12px; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; color: #052e16; background: #a3e635; box-shadow: 0 0 20px rgba(163,230,53,.6); }
.wall-spot__nick { font-size: clamp(26px, 2.6vw, 40px); font-weight: 900; line-height: 1.05; }
.wall-spot__role { font-size: 17px; font-weight: 600; color: #cbd5e1; }
.wall-spot__dip { margin-top: 2px; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; color: #64748b; }
.wall-ghost { display: flex; align-items: center; justify-content: center; border-radius: 16px; border: 2px dashed rgba(255,255,255,.25); background: rgba(255,255,255,.03); color: #64748b; font-weight: 900; letter-spacing: .2em; text-transform: uppercase; font-size: 13px; }

/* Gallery */
.wall-stage { position: relative; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; perspective: 1500px; perspective-origin: 50% 30%; overflow: hidden; }
.wall-stage--empty { color: #475569; font-weight: 700; }
.wall-stage--empty p { position: relative; }
.wall-floor { position: absolute; left: 5%; right: 5%; bottom: 2%; height: 30%; pointer-events: none;
  background: radial-gradient(50% 50% at 50% 50%, rgba(56,189,248,.20), rgba(99,102,241,.08) 55%, transparent 75%);
  transform: perspective(600px) rotateX(70deg); filter: blur(4px); }
.wall-rings { position: relative; width: 100%; display: flex; flex-direction: column; transform-style: preserve-3d; }
.wall-ringslot { position: relative; transform-style: preserve-3d; }
.wall-ring { position: absolute; left: 50%; top: 0; width: 0; height: 100%; transform-style: preserve-3d; will-change: transform; }
.wall-slot { position: absolute; top: 0; transform-style: preserve-3d; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.wall-shade { position: absolute; inset: -2px; background: #020617; pointer-events: none; border-radius: 12px; }
.wall-empty { border-radius: 10px; border: 1px dashed rgba(255,255,255,.08); }
.wall-fog { position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, #020617 0%, transparent 16%, transparent 84%, #020617 100%); }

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
@media (max-width: 820px) {
  .wall-root { overflow-y: auto; }
  .wall-main { flex: none; display: block; }
  .wall-main--narrow .wall-stage { height: 440px; }
  .wall-spot { height: auto; padding: 16px 12px 8px; }
  .wall-head { padding: 16px 16px 0; }
  .wall-stats { width: 100%; }
  .wall-stat { flex: 1; min-width: 0; }
}
`;C.createRoot(document.getElementById("root")).render(e.jsxs(D.StrictMode,{children:[e.jsx("style",{children:ae}),e.jsx("div",{className:"h-[100dvh] w-full overflow-hidden bg-slate-950 font-sans",children:e.jsx(te,{})})]}));
