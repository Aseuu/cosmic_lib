(()=>{"use strict";
const app=document.getElementById("app");let LS={},D=null,C=null,name="",done=new Set(),follow=new Set();
try{done=new Set(JSON.parse(localStorage.getItem("cl-done")||"[]"));follow=new Set(JSON.parse(localStorage.getItem("cl-follow")||"[]"))}catch{}
let sOk=true;try{localStorage.setItem("cl-t","1");localStorage.removeItem("cl-t")}catch{sOk=false}
try{name=localStorage.getItem("cl-name")||""}catch{}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch{}
const save=()=>{try{localStorage.setItem("cl-name",name);localStorage.setItem("cl-done",JSON.stringify([...done]));localStorage.setItem("cl-follow",JSON.stringify([...follow]))}catch{}};
const el=(t,o={},...k)=>{const n=document.createElement(t);for(const[a,v]of Object.entries(o)){if(a==="text")n.textContent=v;else n.setAttribute(a,v)}k.forEach(c=>n.append(c));return n};
const bar=ids=>el("div",{class:"bar","data-ids":ids.join("|")},el("progress",{max:"1",value:"0","aria-label":"Progress"}),el("span"));
function updBars(){document.querySelectorAll(".bar").forEach(w=>{const ids=w.dataset.ids?w.dataset.ids.split("|"):[],n=ids.filter(i=>done.has(i)).length,p=ids.length?n/ids.length:0;w.firstChild.value=p;w.lastChild.textContent=n+" of "+ids.length+" done ("+Math.round(p*100)+"%)"})}
function chk(id,label){const b=el("button",{type:"button",class:"done","aria-label":"Mark as done: "+label}),r=()=>{const d=done.has(id);b.textContent=d?"\u2713 Done":"Mark done";b.setAttribute("aria-pressed",String(d));b.classList.toggle("on",d)};r();
b.addEventListener("click",()=>{const was=done.has(id);was?done.delete(id):done.add(id);save();r();updBars();if(!was)for(const w of document.querySelectorAll(".bar")){const ids=w.dataset.ids?w.dataset.ids.split("|"):[];if(ids.length>=3&&ids.includes(id)&&ids.every(i=>done.has(i))){toast("\u2728 Section complete: "+ids.length+" of "+ids.length+" done. Great work!");break}}});return b}
const stIds=st=>st.groups.flatMap(g=>g.courses.map(c=>c.key));
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
let toastT;function toast(msg){const t=document.getElementById("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("show"),2600)}
function countUp(n,b){if(RM){b.textContent=n;return}const t0=performance.now();const f=now=>{const p=Math.min(1,(now-t0)/800);b.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1&&document.body.contains(b))requestAnimationFrame(f)};requestAnimationFrame(f)}
function typer(node){const words=["mathematics","physics","chemistry","biology","programming","astronomy","artificial intelligence","electronics","history","anything"];if(RM){node.textContent="Learn "+words[0];return}let w=0,i=0,del=false;
const tick=()=>{if(!document.body.contains(node))return;const word=words[w];node.textContent="Learn "+word.slice(0,i);if(!del&&i<word.length){i++;setTimeout(tick,85)}else if(!del){del=true;setTimeout(tick,1300)}else if(i>0){i--;setTimeout(tick,40)}else{del=false;w=(w+1)%words.length;setTimeout(tick,300)}};tick()}
const okUrl=u=>{try{return/^https?:$/.test(new URL(u).protocol)}catch{return false}};
const subjName=id=>(D.subjects.find(s=>s.id===id)||{}).name||id;
function hl(text,q){const f=document.createDocumentFragment();const t=q&&q.trim();if(!t){f.append(text);return f}
const i=text.toLowerCase().indexOf(t.toLowerCase());if(i<0){f.append(text);return f}
f.append(text.slice(0,i),el("mark",{text:text.slice(i,i+t.length)}),text.slice(i+t.length));return f}
function card(r,q){const h=el("h3");if(okUrl(r.url))h.append(el("a",{href:r.url,target:"_blank",rel:"noopener noreferrer"},hl(r.title,q)));else h.append(r.title);
return el("li",{class:"card"},h,el("p",{text:r.description||""}),el("p",{class:"meta",text:[r.provider,r.type,r.level,r.access].filter(Boolean).join(" • ")}),el("p",{class:"note",text:(LS[r.id]&&LS[r.id].status==="ok")?"Link checked "+LS[r.id].checked+" \u2713":(LS[r.id]&&LS[r.id].status==="uncertain")?"Could not be verified automatically":"Link not yet checked"}),(r.tags||[]).includes("safety")?el("p",{class:"note",text:"Safety-critical topic: follow official local emergency guidance and take a certified class."}):"",chk(r.id,r.title))}
function score(r,words){let s=0;const f={t:r.title.toLowerCase(),p:(r.provider||"").toLowerCase(),g:(r.tags||[]).concat(r.language||"").join(" ").toLowerCase(),d:(r.description||"").toLowerCase(),s:subjName(r.subject).toLowerCase(),y:(r.type+" "+r.level).toLowerCase()};
for(const w of words){let h=0;if(f.t.includes(w))h+=5;if(f.g.includes(w))h+=3;if(f.p.includes(w))h+=3;if(f.s.includes(w)||f.y.includes(w))h+=2;if(f.d.includes(w))h+=1;if(!h)return 0;s+=h}return s}
function search(q){const stem=w=>w.endsWith("ies")?w.slice(0,-3)+"y":w.length>3&&w.endsWith("s")&&!w.endsWith("ss")?w.slice(0,-1):w;const words=q.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(w=>w.length>1&&!["the","and","free","learn","best","from","for","with","zero"].includes(w)).map(stem);if(!words.length)return[];
search.partial=false;let res=D.resources.map(r=>[score(r,words),r]).filter(x=>x[0]);
if(!res.length&&words.length>1){search.partial=true;res=D.resources.map(r=>{let n=0,t=0;for(const w of words){const x=score(r,[w]);if(x){n++;t+=x}}return[n*100+t,r]}).filter(x=>x[0]>=100)}
return res.sort((a,b)=>b[0]-a[0]).map(x=>x[1])}
function list(items,q){const u=el("ul",{class:"grid"});items.forEach(r=>u.append(card(r,q)));return u}
function home(){app.replaceChildren();const out=el("div",{"aria-live":"polite"});
const inp=el("input",{id:"q",type:"search",placeholder:"Search: python beginner, linear algebra, MIT physics…","aria-label":"Search the library",autocomplete:"off"});
const clr=el("button",{type:"button",text:"Clear"});
const show=()=>{const q=inp.value;out.replaceChildren();if(!q.trim())return;
const res=search(q);if(!res.length){out.append(el("p",{text:"No results. Try a subject such as mathematics, physics or cybersecurity, or a level like beginner."}));return}
out.append(el("p",{class:"note",text:res.length+" results"+(search.partial?" (partial matches: nothing matched every word)":"")}),list(res,q))};
inp.addEventListener("input",show);const links=()=>[...out.querySelectorAll("h3 a")];
inp.addEventListener("keydown",e=>{const l=links();if(e.key==="Escape"){inp.value="";show()}else if(e.key==="ArrowDown"&&l.length){e.preventDefault();l[0].focus()}else if(e.key==="Enter"&&inp.value.trim()&&l.length)l[0].click()});
out.addEventListener("keydown",e=>{const l=links(),i=l.indexOf(document.activeElement);if(i<0)return;if(e.key==="ArrowDown"&&i<l.length-1){e.preventDefault();l[i+1].focus()}else if(e.key==="ArrowUp"){e.preventDefault();i?l[i-1].focus():inp.focus()}else if(e.key==="Escape")inp.focus()});clr.addEventListener("click",()=>{inp.value="";show();inp.focus()});
if(name||done.size)app.append(el("p",{class:"note"},(name?"Welcome back, "+name+". ":"Welcome back. ")+done.size+" items marked done. ",el("a",{href:"#/progress",text:"See your progress"})));
const sug=el("p",{class:"note"},"Try: ");["python beginner","linear algebra","black holes","cybersecurity labs"].forEach(t=>{const bt=el("button",{type:"button",class:"chip",text:t});bt.addEventListener("click",()=>{inp.value=t;show();inp.focus()});sug.append(bt," ")});
app.append(el("h1",{text:"Learn science and technology, free."}),el("p",{class:"lead",text:"A university-style library of free courses, textbooks and labs."}),el("div",{class:"sbox"},inp,clr),sug,el("p",{class:"note"},el("a",{href:"#/start",text:"Start here"})," · ",el("a",{href:"#/learn",text:"Curriculum"})," · ",el("a",{href:"#/explore",text:"Explore"})," · ",el("a",{href:"#/paths",text:"Learning paths"})),out);const ty=el("p",{class:"type","aria-hidden":"true"});app.insertBefore(ty,app.children[1]);typer(ty);
const learnN=D.resources.filter(r=>!(r.stage.length===1&&r.stage[0]==="explore")).length,st=el("p",{class:"stats"});[[learnN,"free resources"],[D.cur.length,"stages, primary to university"],[D.subjects.length,"subjects"],[D.pathways.length,"learning paths"]].forEach(([n,l])=>{const b=el("b",{text:"0"});st.append(el("span",{class:"stat"},b," "+l));countUp(n,b)});app.append(st);show();
if(matchMedia("(hover:hover) and (pointer:fine)").matches)inp.focus()}
function subjects(){app.replaceChildren(el("h1",{text:"Subjects"}),el("p",{class:"lead",text:"Core subjects are the foundations of a science education. Specialized fields build on them. Fun science lives in Explore."}));
const sc=s=>{const ids=D.resources.filter(r=>r.subject===s.id).map(r=>r.id);return el("li",{class:"card subj"},el("a",{href:"#/subject/"+s.id},el("h3",{text:s.name}),el("p",{text:s.intro+" ("+ids.length+" resources)"})),bar(ids))};
const grid=l=>{const u=el("ul",{class:"grid"});l.forEach(s=>u.append(sc(s)));return u};
const core=D.subjects.filter(s=>s.group==="core");app.append(el("h2",{text:"Core education"}),el("p",{class:"note",text:"The required fundamentals, from school science to university foundations."}));
[...new Set(core.map(s=>s.faculty))].forEach(f=>app.append(el("h3",{text:f}),grid(core.filter(s=>s.faculty===f))));
app.append(el("h2",{text:"Specialized fields"}),el("p",{class:"note",text:"Study these after the core foundations in mathematics, physics and computer science."}),grid(D.subjects.filter(s=>s.group==="specialized")),
el("h2",{text:"Explore"}),el("p",{},el("a",{href:"#/explore",text:"Fun science, YouTube channels, documentaries and interactive sites"})," (outside the official curriculum)."));updBars()}
function subject(id){const s=D.subjects.find(x=>x.id===id);if(!s)return nf();app.replaceChildren(el("h1",{text:s.name}),el("p",{class:"lead",text:s.intro}));
const mk=(l,o)=>{const f=el("select",{"aria-label":l},el("option",{value:"",text:"All "+l}));o.forEach(v=>f.append(el("option",{value:v,text:v})));return f};
const rs=D.resources.filter(r=>r.subject===id),lv=mk("levels",[...new Set(rs.map(r=>r.level))]),ty=mk("types",[...new Set(rs.map(r=>r.type))]),out=el("div");
const LV=[["beginner","Foundations"],["intermediate","Intermediate"],["university","University level"],["advanced","Advanced and specialized"]];
const draw=()=>{out.replaceChildren();const x=rs.filter(r=>(!lv.value||r.level===lv.value)&&(!ty.value||r.type===ty.value));LV.forEach(([k,n])=>{const g=x.filter(r=>r.level===k);if(g.length)out.append(el("h2",{text:n+" ("+g.length+")"}),list(g,""))});if(!x.length)out.append(el("p",{text:"Nothing matches these filters."}))};
lv.addEventListener("change",draw);ty.addEventListener("change",draw);const fb=el("button",{type:"button"}),fl=()=>{fb.textContent=follow.has(id)?"Following (remove from My progress)":"Follow (add to My progress)"};fl();
fb.addEventListener("click",()=>{follow.has(id)?follow.delete(id):follow.add(id);save();fl()});
app.append(bar(rs.map(r=>r.id)),fb,el("div",{class:"filters"},lv,ty),out);draw();updBars()}
function browse(title,intro,pred){app.replaceChildren(el("h1",{text:title}),el("p",{class:"lead",text:intro}));
const rs=D.resources.filter(pred);const mk=(l,o,fmt)=>{const f=el("select",{"aria-label":l},el("option",{value:"",text:"All "+l}));o.forEach(v=>f.append(el("option",{value:v,text:fmt?fmt(v):v})));return f};
const sj=mk("subjects",[...new Set(rs.map(r=>r.subject))],subjName),lv=mk("levels",[...new Set(rs.map(r=>r.level))]),ac=mk("access types",[...new Set(rs.map(r=>r.access))]),out=el("div");
const draw=()=>{const x=rs.filter(r=>(!sj.value||r.subject===sj.value)&&(!lv.value||r.level===lv.value)&&(!ac.value||r.access===ac.value));out.replaceChildren(x.length?list(x,""):el("p",{text:"Nothing matches these filters."}))};
[sj,lv,ac].forEach(f=>f.addEventListener("change",draw));app.append(el("div",{class:"filters"},sj,lv,ac),out);draw()}
const books=()=>browse("Books","Open, free-to-read and public-domain books. Access labels show the terms.",r=>r.type==="book");
const courses=()=>browse("Courses","Courses, curricula and hands-on labs.",r=>["course","curriculum","lab"].includes(r.type));
function ossu(){const O=D.ossu;app.replaceChildren(el("h1",{text:O.title}),el("p",{class:"lead",text:O.prereq}),el("p",{class:"note",text:O.version}),el("p",{},el("a",{href:O.source,target:"_blank",rel:"noopener noreferrer",text:"Official OSSU repository"})),bar(O.stages.flatMap(stIds)));
O.stages.forEach(st=>{app.append(el("h2",{text:st.name}),el("p",{class:"note",text:st.note}),bar(stIds(st)));st.groups.forEach(g=>{if(g.name)app.append(el("h3",{text:g.name}));
const ol=el("ol",{class:"steps"});g.courses.forEach(c=>{const li=el("li",{},chk(c.key,c.title)," ");if(okUrl(c.url)&&!(LS[c.key]&&LS[c.key].status==="dead"))li.append(el("a",{href:c.url,target:"_blank",rel:"noopener noreferrer",text:c.title}));else li.append(c.title);
li.append(el("div",{class:"note",text:c.duration+", "+c.effort+". Needs: "+c.prereq}));ol.append(li)});app.append(ol)})});updBars()}
function progress(){app.replaceChildren(el("h1",{text:"My progress"}),el("p",{class:"lead",text:"Tick items on any page. Progress is saved only in this browser."}));
const fs=D.subjects.filter(s=>follow.has(s.id)),shown=fs.length?fs:D.subjects;
app.append(el("p",{class:"note",text:fs.length?"Showing the subjects you follow.":"Follow subjects on their pages to focus this list. Showing all subjects."}),el("p",{class:"note",text:sOk?"":"This browser blocks saving, so progress will be lost when you close or reload the page. Open the site from a web server or a normal browser tab."}),el("h2",{text:"Overall"}),bar(D.resources.filter(r=>!(r.stage.length===1&&r.stage[0]==="explore")).map(r=>r.id)),el("h2",{text:"Subjects"}));
shown.forEach(s=>app.append(el("h3",{},el("a",{href:"#/subject/"+s.id,text:s.name})),bar(D.resources.filter(r=>r.subject===s.id).map(r=>r.id))));
app.append(el("h2",{},el("a",{href:"#/ossu",text:"OSSU Computer Science"})),bar(D.ossu.stages.flatMap(stIds)));
const rb=el("button",{type:"button",text:"Reset all progress"});rb.addEventListener("click",()=>{if(rb.dataset.arm){done.clear();follow.clear();save();progress()}else{rb.dataset.arm="1";rb.textContent="Click again to erase all progress"}});app.append(el("p",{},rb),el("h2",{text:"Remember me"}),el("p",{class:"note",text:"Progress and your name are stored in this browser only. Use the backup code to move them to another device or browser."}));
const ni=el("input",{type:"text",maxlength:"40",placeholder:"Your name (optional)","aria-label":"Your name"});ni.value=name;ni.addEventListener("input",()=>{name=ni.value.slice(0,40);save()});
const ta=el("textarea",{rows:"4","aria-label":"Backup code",spellcheck:"false"});ta.value=JSON.stringify({done:[...done],follow:[...follow],name});
const rs=el("button",{type:"button",text:"Restore from code"}),msg=el("p",{class:"note"});
rs.addEventListener("click",()=>{try{const o=JSON.parse(ta.value),ok=a=>Array.isArray(a)&&a.every(x=>typeof x==="string"&&x.length<80);if(!ok(o.done)||!ok(o.follow||[]))throw 0;o.done.forEach(x=>done.add(x));(o.follow||[]).forEach(x=>follow.add(x));if(typeof o.name==="string"&&o.name)name=o.name.slice(0,40);save();progress()}catch{msg.textContent="That code is not valid."}});
app.append(el("p",{},ni),ta,el("p",{},rs),msg);updBars()}
const arabic=()=>browse("Arabic-language resources","Courses, books and channels in Arabic.",r=>r.language==="Arabic");
const discovery=()=>browse("Science & Discovery","Creators, interactive sites and open archives.",r=>r.subject==="discovery"||r.type==="channel");
const LVO={beginner:0,intermediate:1,university:2,advanced:3},leaves=n=>n.c?n.c.flatMap(leaves):[n];
function items(l,st,s){const ss=l.s||s;return D.resources.filter(r=>r.stage.includes(st)&&(!ss||ss.includes(r.subject))&&(l.k||[]).some(k=>r._h.includes(k))).sort((a,b)=>(LVO[a.level]||0)-(LVO[b.level]||0))}
const subIds=(st,s)=>[...new Set(s.t.flatMap(leaves).flatMap(l=>items(l,st,s.s).map(r=>r.id)))];
function learn(){app.replaceChildren(el("h1",{text:"Curriculum"}),el("p",{class:"lead",text:"A free education from the ground up: primary, middle and high school, then university. Pick a stage, then a subject; each subject breaks into topics."}));
const u=el("ul",{class:"grid"});D.cur.forEach(st=>{const ids=[...new Set(st.subjects.flatMap(s=>subIds(st.id,s)))];u.append(el("li",{class:"card subj"},el("a",{href:"#/stage/"+st.id},el("h3",{text:st.n}),el("p",{text:st.g}),el("p",{text:st.i})),bar(ids)))});
app.append(u,el("p",{class:"note",text:"Stages overlap: one resource can serve several stages. Start where it feels right and move up when it feels easy. For a university-style sequence, see the degree plans under Learning paths."}));updBars()}
function stage(id,sid){const st=D.cur.find(x=>x.id===id);if(!st)return nf();const s=sid&&st.subjects.find(x=>x.id===sid);if(sid&&!s)return nf();
if(s){app.replaceChildren(el("p",{class:"note"},el("a",{href:"#/learn",text:"Curriculum"})," / ",el("a",{href:"#/stage/"+id,text:st.n})," / "+s.n),el("h1",{text:s.n}),el("p",{class:"lead",text:s.i}),bar(subIds(st.id,s)));
const walk=(n,d)=>{const tg=["h2","h3","h4"][Math.min(d,2)];if(n.c){app.append(el(tg,{text:n.n}));n.c.forEach(c=>walk(c,d+1));return}const it=items(n,st.id,s.s);app.append(el(tg,{text:n.n+" ("+it.length+")"}),it.length?list(it,""):el("p",{class:"note",text:"More resources for this topic are being checked and added."}))};
s.t.forEach(n=>walk(n,0));return updBars()}
app.replaceChildren(el("p",{class:"note"},el("a",{href:"#/learn",text:"Curriculum"})," / "+st.n),el("h1",{text:st.n}),el("p",{class:"lead",text:st.g+". "+st.i}));
if(st.grades){const gl=el("p",{class:"note"},"By grade: ");st.grades.forEach(g=>gl.append(el("a",{class:"chip",href:"#/grade/"+id+"/"+g.id,text:g.n})," "));app.append(gl)}
const mk=x=>{const ids=subIds(st.id,x);return el("li",{class:"card subj"},el("a",{href:"#/stage/"+id+"/"+x.id},el("h3",{text:x.n}),el("p",{text:x.i+" ("+x.t.flatMap(leaves).length+" topics, "+ids.length+" resources)"})),bar(ids))};
const gr=l=>{const u=el("ul",{class:"grid"});l.forEach(x=>u.append(mk(x)));return u};
if(st.subjects.some(x=>x.g==="specialized")){app.append(el("h2",{text:"Core subjects"}),el("p",{class:"note",text:"The foundations everyone studies first."}),gr(st.subjects.filter(x=>x.g!=="specialized")),el("h2",{text:"Specialized fields"}),el("p",{class:"note",text:"Build on the core subjects above."}),gr(st.subjects.filter(x=>x.g==="specialized")))}else app.append(gr(st.subjects));updBars()}
function grade(sid,gid){const st=D.cur.find(x=>x.id===sid),g=st&&(st.grades||[]).find(x=>x.id===gid);if(!g)return nf();
const by=new Map(D.resources.map(r=>[r.id,r]));const all=[...new Set(g.core.flatMap(c=>c.ids))];
app.replaceChildren(el("p",{class:"note"},el("a",{href:"#/learn",text:"Curriculum"})," / ",el("a",{href:"#/stage/"+sid,text:st.n})," / "+g.n),el("h1",{text:g.n}),el("p",{class:"lead",text:g.age+". "+g.focus}),bar(all));
g.core.forEach(c=>{const it=c.ids.map(i=>by.get(i)).filter(Boolean);if(it.length)app.append(el("h2",{text:c.s+" ("+it.length+")"}),list(it,""))});
app.append(el("p",{class:"note"},"More at this stage: ",el("a",{href:"#/stage/"+sid,text:"all "+st.n+" subjects"}),". Grade names and order differ between countries; use this as a guide."));updBars()}
function start(){app.replaceChildren(el("h1",{text:"Start here"}),el("p",{class:"lead",text:"Cosmic Library is a free education from the ground up. Pick the line that fits you, and move up whenever the material feels easy."}));
const row=(q,links)=>{const p=el("p",{},el("strong",{text:q+" "}));links.forEach(([t,h],i)=>{if(i)p.append(" · ");p.append(el("a",{href:h,text:t}))});return p};
app.append(el("h2",{text:"Find your level"}),
row("Child, about 5 to 10:",[["Primary School","#/stage/primary"],["Kindergarten","#/grade/primary/k"],["Grade 3","#/grade/primary/3"]]),
row("Ages 11 to 13:",[["Middle School","#/stage/middle"],["Grade 6","#/grade/middle/6"]]),
row("Ages 14 to 18:",[["High School","#/stage/high"],["Grade 9","#/grade/high/9"]]),
row("Adult starting over in math:",[["From-scratch math path","#/paths"],["Arithmetic to calculus","#/stage/middle/math"]]),
row("Ready for university-level study:",[["University","#/stage/university"],["Degree plans","#/paths"],["OSSU Computer Science","#/ossu"]]),
row("Looking for something specific:",[["Search","#/"],["All subjects","#/subjects"],["Arabic resources","#/arabic"]]),
el("h2",{text:"How to use it"}),
el("p",{text:"1. Open a stage and pick a subject; each subject breaks into topics. 2. Inside a topic, start with the Foundations items and move to Intermediate, University and Advanced. 3. Press Mark done as you finish things; My progress keeps the count in this browser."}),
el("h2",{text:"Not sure where to start?"}),
el("p",{text:"Open the first lesson of a course. If you follow it easily, move up a stage. If it feels too hard, go back one stage; gaps in math and reading are the most common reason. Grade names follow a typical US pattern and differ by country."}),
el("h2",{text:"What this is not"}),
el("p",{text:"Cosmic Library points to free material. It does not grade work, give feedback, run labs or award credentials, so use teachers, mentors or study groups when you can."}))}
function explore(){const E=D.explore,by=new Map(D.resources.map(r=>[r.id,r]));app.replaceChildren(el("h1",{text:"Explore"}),el("p",{class:"lead",text:"Fun and fascinating science outside the official curriculum: channels, documentaries, interactive sites and real research you can join. The fundamentals stay in the Curriculum."}));
let fi=Math.floor(Math.random()*E.facts.length);const fb=el("p",{class:"fact"},E.facts[fi]);
const nb=el("button",{type:"button",class:"facts-btn",text:"Another fact"});nb.addEventListener("click",()=>{fi=(fi+1)%E.facts.length;fb.textContent=E.facts[fi]});
const all=[...new Set(E.sections.flatMap(s=>s.groups.flatMap(g=>g.ids)))],sb=el("button",{type:"button",class:"facts-btn",text:"Surprise me"});
sb.addEventListener("click",()=>{const r=by.get(all[Math.floor(Math.random()*all.length)]);if(r&&okUrl(r.url))window.open(r.url,"_blank","noopener,noreferrer")});
app.append(el("h2",{text:"Did you know?"}),fb,nb,sb);
E.sections.forEach(s=>{app.append(el("h2",{text:s.t}),el("p",{class:"note",text:s.note}));s.groups.forEach(g=>{const it=g.ids.map(i=>by.get(i)).filter(Boolean);if(it.length)app.append(el("h3",{text:g.n}),list(it,""))});
if(s.watch){app.append(el("h3",{text:"Documentary watchlist"}),el("p",{class:"note",text:"Well-known titles to look for through libraries, streaming or the producers. Availability varies."}));const ul=el("ul",{class:"watch"});s.watch.forEach(w=>ul.append(el("li",{text:w.t+" ("+w.y+"): "+w.n})));app.append(ul)}});updBars()}
function paths(){app.replaceChildren(el("h1",{text:"Learning paths"}),el("p",{class:"lead",text:"Suggested orders. Pace yourself; no timeline is promised. Degree plans follow typical undergraduate sequences for self-study; they are not official programs from any university and give no credential."}));
D.pathways.forEach(p=>{const ol=el("ol",{class:"steps"});p.steps.forEach(([id,note])=>{const r=D.resources.find(x=>x.id===id);if(!r)return;
const li=el("li",{},chk(r.id,r.title)," ");if(okUrl(r.url))li.append(el("a",{href:r.url,target:"_blank",rel:"noopener noreferrer",text:r.title}));else li.append(r.title);li.append(" – "+note);ol.append(li)});app.append(el("h2",{text:p.name}),bar(p.steps.map(x=>x[0])),ol)});updBars()}
function about(){app.replaceChildren(el("h1",{text:"About Cosmic Library"}),
el("p",{text:"Cosmic Library is an independent, free directory of learning resources. It is not affiliated with the universities, organizations or creators it links to. All content belongs to its original owners; this site stores only titles, short descriptions and links."}),
el("p",{text:"Selection favors university courses, open textbooks and established educators. Links have not been individually checked in a browser yet; each card says so. Check access terms on the destination site."}),
el("h2",{text:"Philosophy"}),el("p",{text:"Knowledge should be free and curiosity should have no limits. Cosmic Library points to the best free material and puts it in a sensible order. It does not promise expertise or completion times."}),
el("h2",{text:"How resources are chosen"}),el("p",{text:"Priority goes to university courses, open curricula, open textbooks, established organizations and respected educators. Access labels (free, open-license, free-to-read, free-registration, freemium, varies) show what you can expect, but terms can change, so check the destination site."}),
el("h2",{text:"How to use it"}),el("p",{text:"Search from the homepage, browse by subject, follow a learning path, or open the OSSU curriculum. Mark items done to track progress; it is saved in your browser only, and no personal data is collected or sent anywhere."}),
el("h2",{text:"Credits and licensing"}),el("p",{text:"Every resource belongs to its original creator and is linked, not copied. Thanks to MIT OpenCourseWare, Harvard, Stanford, OpenStax, Khan Academy, Open Source Society University and every educator listed."}),
el("h2",{text:"Keeping links fresh"}),el("p",{text:"Links are checked automatically by a maintenance tool. Dead links are hidden, moved pages are updated and new resources are added after checks. If you still find a broken link, please tell the creator."}),el("h2",{text:"About the creator"}),el("p",{text:C.name}),el("p",{text:C.bio}));
if(okUrl(C.website))app.append(el("p",{},el("a",{href:C.website,rel:"noopener noreferrer",text:"Website"})));
if(C.email&&/^[^@\s]+@[^@\s]+$/.test(C.email))app.append(el("p",{text:"Email: "+C.email}));
if(okUrl(C.github))app.append(el("p",{},el("a",{href:C.github,rel:"noopener noreferrer",text:"GitHub"})));
(C.social||[]).forEach(l=>{if(l&&okUrl(l.url))app.append(el("p",{},el("a",{href:l.url,rel:"noopener noreferrer",text:l.label||l.url})))});
if(/^assets\/[\w.-]+\.(png|jpe?g|webp|svg)$/i.test(C.photo||""))app.append(el("img",{src:C.photo,alt:"Photo of "+C.name,width:"96",height:"96",loading:"lazy",class:"avatar"}))}
function nf(){app.replaceChildren(el("h1",{text:"Page not found"}),el("p",{},el("a",{href:"#/",text:"Go to the homepage"})))}
function route(){if(!D)return;const h=location.hash.replace(/^#\/?/,"").split("/");
document.querySelectorAll("nav a").forEach(a=>a.toggleAttribute("aria-current",a.getAttribute("href")==="#/"+(h[0]==="subject"?"subjects":h[0]==="stage"||h[0]==="grade"?"learn":h[0])||(!h[0]&&a.getAttribute("href")==="#/")));
const m={"":home,explore,start,learn,arabic,subjects,paths,ossu,books,courses,discovery,progress,about};if(m[h[0]])m[h[0]]();else if(h[0]==="subject")subject(h[1]);else if(h[0]==="stage")stage(h[1],h[2]);else if(h[0]==="grade")grade(h[1],h[2]);else nf();document.querySelectorAll("details.dd").forEach(x=>x.classList.toggle("on",!!x.querySelector("[aria-current]")));document.title=((document.querySelector("h1")||{}).textContent||"Home")+" – Cosmic Library";window.scrollTo(0,0)}
const rootEl=document.documentElement,thb=document.getElementById("theme"),setLbl=t=>{thb.textContent=t==="light"?"\u263E Dark":"\u2600 Light";thb.setAttribute("aria-label",t==="light"?"Switch to dark mode":"Switch to light mode")};
setLbl(rootEl.getAttribute("data-theme")||"dark");
thb.addEventListener("click",()=>{const t=rootEl.getAttribute("data-theme")==="light"?"dark":"light";rootEl.setAttribute("data-theme",t);setLbl(t);const mt=document.querySelector('meta[name="theme-color"]');if(mt)mt.setAttribute("content",t==="light"?"#fff7e6":"#050810");try{localStorage.setItem("cl-theme",t)}catch{}});
const closeDD=ex=>document.querySelectorAll("details.dd[open]").forEach(x=>{if(!ex||!x.contains(ex))x.open=false});
document.addEventListener("click",e=>closeDD(e.target));document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDD()});
addEventListener("keydown",e=>{if(e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName)){const q=document.getElementById("q");if(q){e.preventDefault();q.focus()}}});
const tt=document.getElementById("totop");tt.addEventListener("click",()=>scrollTo({top:0,behavior:RM?"auto":"smooth"}));addEventListener("scroll",()=>tt.classList.toggle("show",scrollY>600),{passive:true});
const mb=document.getElementById("menu"),nv=document.querySelector("nav");mb.addEventListener("click",()=>{const o=nv.classList.toggle("open");mb.setAttribute("aria-expanded",String(o))});nv.addEventListener("click",e=>{if(e.target.tagName==="A"){closeDD();nv.classList.remove("open");mb.setAttribute("aria-expanded","false")}});
Promise.all(["data/library.json","data/creator.json","data/ossu.json","data/curriculum.json","data/explore.json"].map(u=>fetch(u+"?v=17").then(r=>{if(!r.ok)throw new Error(u);return r.json()})).concat(fetch("data/link-status.json?v="+new Date().toISOString().slice(0,10)).then(r=>r.ok?r.json():{}).catch(()=>({}))))
.then(([d,c,o,cu,ex,ls])=>{LS=ls||{};D=d;C=c;D.ossu=o;D.cur=cu;D.explore=ex;let k=0;o.stages.forEach(t=>t.groups.forEach(g=>g.courses.forEach(c=>{c.key="ossu:"+k++})));D.resources=D.resources.filter(r=>r&&r.id&&r.title&&["English","Arabic","German"].includes(r.language||"English")&&!(LS[r.id]&&LS[r.id].status==="dead"));D.resources.forEach(r=>{r.stage=r.stage||["university"];r._h=(r.title+" "+(r.description||"")+" "+(r.tags||[]).join(" ")).toLowerCase()});addEventListener("hashchange",route);route()})
.catch(e=>{app.replaceChildren(el("p",{text:"Could not load the library data ("+e.message+"). Serve the folder with a static server, e.g. python3 -m http.server."}))});
})();
