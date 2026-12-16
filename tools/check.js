// Usage: node tools/check.js          validate data files
//        node tools/check.js --links  also test every external URL (needs Node 18+ and internet)
const fs=require("fs"),path=require("path"),R=path.join(__dirname,"..","data/");
const lib=JSON.parse(fs.readFileSync(R+"library.json","utf8")),LS=(()=>{try{return JSON.parse(fs.readFileSync(R+"link-status.json","utf8"))}catch{return{}}})(),oss=JSON.parse(fs.readFileSync(R+"ossu.json","utf8"));
JSON.parse(fs.readFileSync(R+"creator.json","utf8"));
const bad=[],ids=new Set(),sub=new Set(lib.subjects.map(s=>s.id)),urls=[];
const url=u=>{try{return/^https?:$/.test(new URL(u).protocol)}catch{return false}};
for(const r of lib.resources){for(const k of["id","title","type","subject","level","description","url","access"])if(!r[k])bad.push(r.id+": missing "+k);
if(!["English","Arabic","German"].includes(r.language||"English"))bad.push(r.id+": language must be English, Arabic or German (got "+r.language+")");if(ids.has(r.id))bad.push("duplicate id "+r.id);ids.add(r.id);if(!sub.has(r.subject))bad.push(r.id+": unknown subject");if(!url(r.url))bad.push(r.id+": bad url");urls.push([r.id,r.url])}
for(const s of lib.subjects)if(!lib.resources.some(r=>r.subject===s.id))bad.push("empty subject "+s.id);
for(const p of lib.pathways)for(const[i]of p.steps)if(!ids.has(i))bad.push("path "+p.id+": unknown "+i);
lib.resources=lib.resources.filter(r=>!(LS[r.id]&&LS[r.id].status==="dead"));
const cur=JSON.parse(fs.readFileSync(R+"curriculum.json","utf8")),hay=r=>(r.title+" "+(r.description||"")+" "+(r.tags||[]).join(" ")).toLowerCase(),lv=n=>n.c?n.c.flatMap(lv):[n];
for(const st of cur)for(const s of st.subjects)for(const t of s.t)for(const l of lv(t)){const ss=l.s||s.s;if(!lib.resources.some(r=>(r.stage||["university"]).includes(st.id)&&(!ss||ss.includes(r.subject))&&(l.k||[]).some(k=>hay(r).includes(k))))bad.push("empty topic: "+st.id+"/"+s.id+"/"+l.n)}
const ex=JSON.parse(fs.readFileSync(R+"explore.json","utf8"));for(const sec of ex.sections)for(const g of sec.groups)for(const i of g.ids)if(!ids.has(i))bad.push("explore: unknown "+i);
oss.stages.forEach(s=>s.groups.forEach(g=>g.courses.forEach(c=>{if(!url(c.url))bad.push("ossu bad url "+c.title);urls.push(["ossu:"+c.title,c.url])})));
console.log(lib.resources.length+" resources, "+lib.subjects.length+" subjects, "+lib.pathways.length+" paths, "+urls.length+" urls");
console.log(bad.length?"PROBLEMS:\n"+bad.join("\n"):"Data OK");
if(process.argv.includes("--links")){(async()=>{let i=0,fail=0;const work=async()=>{while(i<urls.length){const[id,u]=urls[i++];try{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
let r=await fetch(u,{method:"HEAD",redirect:"follow",signal:c.signal});if(r.status>=400)r=await fetch(u,{redirect:"follow",signal:c.signal});clearTimeout(t);if(r.status>=400){fail++;console.log(r.status,id,u)}}catch(e){fail++;console.log("ERR",id,u,e.message)}}};
await Promise.all(Array.from({length:8},work));console.log(fail?fail+" links need review (some sites block bots, so check by hand)":"All links responded")})()}
process.exitCode=bad.length?1:0;
