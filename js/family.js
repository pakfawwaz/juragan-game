'use strict';
/* ============================================================
   FAMILY · a fixed family tree. Relatives can be appointed to
   your companies, but each is one person with one life.
   ============================================================ */
const FAM_M=[...new Set([...MALE,'Slamet','Sutrisno','Haryanto','Darmawan','Eko','Bayu','Rizky','Ahmad','Hendro','Sugeng','Wawan','Arif','Dedi','Gilang','Reza','Taufik','Iwan','Yanto','Ilham','Yoga','Bagus','Fikri','Hari','Rahmat'])];
const FAM_F=[...new Set([...FEM,'Wulan','Endang','Yuni','Sari','Rini','Wati','Tuti','Nanik','Anisa','Dian','Novi','Larasati','Citra','Mega','Kartika','Ani','Ratih','Nining','Yanti','Eka','Retno'])];
const FAM_JOB_OLD=['Runs a rice mill','Retired schoolteacher','Market trader','Owns a batik shop','Building contractor','Retired army officer','Pharmacist','Village head','Runs a bus company','Doctor at the puskesmas','Owns a few hectares of rice fields','Retired bank officer','Imports motorcycle parts','Runs a printing shop','Lecturer at a state university'];
const FAM_JOB_YOUNG=['Accounting graduate','Works at a bank branch','Engineering graduate','Sells clothes online','Nurse','Sales at a car dealer','Law graduate','Teacher at a private school','Works at a coal contractor','Runs a café','Agriculture graduate','IT graduate','Works at a hotel','Freelance designer','Management graduate'];
const FAM_ADULT=21, FAM_PNS_RETIRE=58, FAM_EXEC_MAX=72, FAM_KOM_SEATS=3;
const EXEC_TIERS=new Set(['dir','vp','mgr','divhead','dhead']);

function genFamily(seed,startYear){
  const r=mulberry((hash3(seed>>>0,9001,startYear)*4294967296)|0), ri=(a,b)=>a+Math.floor(r()*(b-a+1));
  const usedM=new Set(), usedF=new Set(), nm=g=>{ const L=g==='m'?FAM_M:FAM_F, U=g==='m'?usedM:usedF; let n; for(let i=0;i<50;i++){ n=L[Math.floor(r()*L.length)]; if(!U.has(n)) break; } U.add(n); return n; };
  const me=startYear-26, out=[]; let id=1;
  const mk=(rel,g,born,side,par,elder)=>{ const p={id:'R'+(id++),given:nm(g),g,rel,side,par:par||null,born,
      skill:Math.round(clamp((elder?44:40)+gauss(r)*11,15,70)),integ:Math.round(clamp(78+gauss(r)*12,30,99)),pay:r(),pns:false,job:'',died:null};
    out.push(p); return p; };
  const dad=mk('father','m',me-28,null), mom=mk('mother','f',me-25,null);
  dad.skill=Math.round(clamp(52+gauss(r)*8,35,75)); mom.skill=40; mom.integ=90; dad.integ=Math.max(dad.integ,80);
  for(const off of [-3,4,9]) mk('sib',r()<0.5?'m':'f',me+off,null);
  for(const [side,par] of [['f',dad],['m',mom]]){
    const aunts=[]; for(let i=0;i<5;i++){ let b=par.born+ri(-12,12); if(b===par.born) b++; aunts.push(mk('uncle',r()<0.5?'m':'f',b,side,null,true)); }
    let left=10; aunts.forEach((a,i)=>{ const k=i===4?left:Math.min(left,ri(0,4)); left-=k;
      for(let j=0;j<k;j++) mk('cousin',r()<0.5?'m':'f',Math.min(startYear-1,a.born+ri(22,34)),side,a.id); });
  }
  for(const p of out){ const age=startYear-p.born;
    p.job=age>=45?FAM_JOB_OLD[Math.floor(r()*FAM_JOB_OLD.length)]:FAM_JOB_YOUNG[Math.floor(r()*FAM_JOB_YOUNG.length)];
    if(p.rel!=='mother'&&age>=FAM_ADULT&&age<FAM_PNS_RETIRE&&r()<0.18){ p.pns=true; p.job=age>=40?'Civil servant (PNS) at the regency office':'Civil servant (PNS), recently appointed'; } }
  // One gifted cousin and one you should not trust with the cash box.
  const cz=out.filter(p=>p.rel==='cousin'); if(cz.length){ const a=cz[Math.floor(r()*cz.length)]; a.skill=ri(70,80); a.job='Graduate of a top university, now at a big consulting firm'; a.pns=false;
    const b=cz.filter(x=>x!==a)[Math.floor(r()*(cz.length-1))]; if(b) b.integ=ri(30,42); }
  return {me,list:out};
}
const famList=()=>S.fam.list;
const famById=id=>S.fam.list.find(p=>p.id===id);
const famAge=(p,h)=>yearOf(h??S.h)-p.born;
function famTitle(p){
  if(p.rel==='father') return 'Bapak'; if(p.rel==='mother') return 'Ibu';
  if(p.rel==='sib') return p.born<S.fam.me?'Kakak':'Adik';
  if(p.rel==='uncle') return p.g==='m'?'Paman':'Bibi';
  if(p.rel==='inlaw') return 'Ipar';
  return 'Sepupu';
}
const famName=p=>famTitle(p)+' '+p.given;
function famRelText(p){
  const side=p.side==='f'?"father's side":"mother's side";
  if(p.rel==='father') return 'Your father'; if(p.rel==='mother') return 'Your mother';
  if(p.rel==='sib') return `Your ${p.born<S.fam.me?'older':'younger'} ${p.g==='m'?'brother':'sister'}`;
  if(p.rel==='uncle') return `Your ${p.g==='m'?'uncle':'aunt'}, ${side}`;
  if(p.rel==='inlaw') return 'Your in-law';
  const pa=famById(p.par); return `Your cousin, ${p.g==='m'?'son':'daughter'} of ${pa?famName(pa):'a relative'}`;
}
function famJob(p){ const a=famAge(p); if(p.died) return `Passed away in ${p.died}`; if(a<7) return 'Small child'; if(a<18) return 'At school'; if(a<FAM_ADULT) return 'University student';
  if(p.pns&&a<FAM_PNS_RETIRE) return p.job; if(p.pns) return 'Retired civil servant'; if(a>=70) return 'Retired'; return p.job; }
// Every post a relative holds right now, across the group.
function famPosts(p){ const out=[]; for(const c of S.C) for(const f of allPeople(c)) if(f.p.relId===p.id) out.push({c,f,exec:f.where!=='board'||f.p.role==='dir'}); return out; }
function famWhyNot(p,role){
  const a=famAge(p);
  if(p.died) return `${famName(p)} passed away in ${p.died}.`;
  if(a<FAM_ADULT) return `${famName(p)} is ${a} and still ${a<18?'at school':'studying'}.`;
  if(p.pns&&a<FAM_PNS_RETIRE) return `${famName(p)} is a civil servant. A PNS may not run or sit on the board of a private company until retiring at ${FAM_PNS_RETIRE} (${p.born+FAM_PNS_RETIRE}).`;
  const posts=famPosts(p);
  if(role==='kom'){ if(posts.filter(x=>!x.exec).length>=FAM_KOM_SEATS) return `${famName(p)} already sits on ${FAM_KOM_SEATS} boards of commissioners, as many as one person can follow properly.`; return null; }
  if(a>FAM_EXEC_MAX) return `${famName(p)} is ${a}. Too old for a full-time post, but still welcome as a commissioner.`;
  const ex=posts.find(x=>x.exec); if(ex) return `${famName(p)} already works full time as ${personTitle(ex.c,ex.f)} at ${coName(ex.c)}.`;
  return null;
}
// Family candidates for a post: every living, eligible relative, best first.
function famCandidates(c,role){
  if(!S.fam) return [];
  const here=c.board?allPeople(c):[];
  return famList().filter(p=>!famWhyNot(p,role)&&!here.some(f=>f.p.relId===p.id))
    .map(p=>({key:'R:'+p.id,relId:p.id,src:'fam',name:famName(p),bg:famRelText(p)+', '+famJob(p).toLowerCase(),skill:p.skill,integ:p.integ,sal:famPay(c,role,p.pay),fee:0}))
    .sort((a,b)=>b.skill-a.skill);
}
const famMother=()=>S.fam&&famList().find(p=>p.rel==='mother');

/* ---------- Time passes */
function famYear(y){
  if(!S.fam) return;
  for(const p of famList()){ if(p.died) continue; const a=y-p.born;
    const q=a<55?0.002:a<65?0.008:0.012*(a-60)/5;
    if(rnd()<q){ p.died=y; const posts=famPosts(p);
      for(const {c,f} of posts){ const t=personTitle(c,f); removePerson(c,f); logm(`${coName(c)}: ${t} ${f.p.name} has passed away. The post is vacant.`,'bad'); }
      logm(`Innalillahi wa inna ilaihi raji'un. ${famName(p)}, ${famRelText(p).toLowerCase()}, has passed away at ${a}.`,'news');
      toast('Duka cita',`${famName(p)} has passed away.`); S.dirty=true; continue; }
    if(p.pns&&a===FAM_PNS_RETIRE) logm(`${famName(p)} retires from the civil service and is free to join the family business.`);
    if(a===FAM_ADULT) logm(`${famName(p)} finishes studying and could now join the family business.`);
  }
  // Experience: relatives in a full-time post get a little better every year.
  for(const c of S.C) for(const {p,where} of allPeople(c)) if(p.relId&&(where!=='board'||p.role==='dir')){ const r=famById(p.relId); if(r&&famAge(r)<62){ r.skill=Math.min(85,r.skill+1); p.skill=r.skill; } }
}

/* ---------- Saves from before the family tree */
function famMigrate(){
  if(S.fam) return;
  S.fam=genFamily(S.seed,yearOf(S.start));
  const L=S.fam.list, mom=famMother(), taken=new Set();
  const want={Paman:p=>p.rel==='uncle'&&p.g==='m',Bibi:p=>p.rel==='uncle'&&p.g==='f',Sepupu:p=>p.rel==='cousin',Kakak:p=>p.rel==='sib'&&p.born<S.fam.me,Adik:p=>p.rel==='sib'&&p.born>S.fam.me};
  for(const c of S.C) for(const {p} of allPeople(c)){
    if(p.src!=='fam'||p.relId) continue;
    if(/Your mother/.test(p.bg||'')){ p.relId=mom.id; p.name=famName(mom); continue; }
    const [pre,...rest]=String(p.name).split(' '), given=rest.join(' ')||pre;
    let r=L.find(x=>!taken.has(x.id)&&want[pre]&&want[pre](x)&&x.given===given)||L.find(x=>!taken.has(x.id)&&want[pre]&&want[pre](x)&&famAge(x)>=FAM_ADULT&&!x.pns);
    if(!r){ r={id:'R'+(L.length+1),given,g:FAM_F.includes(given)?'f':'m',rel:pre==='Ipar'?'inlaw':pre==='Paman'||pre==='Bibi'?'uncle':pre==='Sepupu'?'cousin':'sib',side:'f',par:null,born:yearOf(S.start)-30,skill:p.skill,integ:p.integ,pay:0.5,pns:false,job:'Works in the family business',died:null}; L.push(r); }
    r.given=given; r.skill=p.skill; r.integ=p.integ; r.pns=false; if(famAge(r)<FAM_ADULT) r.born=yearOf(S.h)-FAM_ADULT-2; taken.add(r.id); p.relId=r.id; p.name=famName(r);
  }
}

/* ---------- Family page */
function vFamily(){
  if(!S.fam) return '<section class="panel"><div class="panel-b"><p class="note">No family record.</p></div></section>';
  const L=famList(), alive=L.filter(p=>!p.died), inBiz=alive.filter(p=>famPosts(p).length), free=alive.filter(p=>!famWhyNot(p,'dir'));
  const card=p=>{ const a=famAge(p), posts=famPosts(p), rb=refBand(p.integ), why=famWhyNot(p,'dir'), whyK=famWhyNot(p,'kom');
    return `<div class="fam ${p.died?'gone':''}"><div class="fam-h"><b>${esc(famName(p))}</b><span class="muted">${p.died?`${p.born}–${p.died}`:`${a} yrs`}</span></div>
      <div class="meta">${esc(famRelText(p))}</div><div class="meta">${esc(famJob(p))}</div>
      ${p.died||a<FAM_ADULT?'':`<div class="meta" style="display:flex;gap:8px;align-items:center">Skill <span class="prog" style="width:70px"><i style="width:${p.skill}%"></i></span> ${p.skill} <span class="chip ${rb[1]}">${rb[0]}</span></div>`}
      ${posts.length?`<div class="fam-posts">${posts.map(({c,f})=>`<span class="chip good">${esc(personTitle(c,f))} · ${esc(coName(c))}</span>`).join(' ')}</div>`:''}
      ${!p.died&&(!why||!whyK)?`<div><button class="btn sm" data-act="famappoint" data-v="${p.id}">Appoint…</button></div>`:''}</div>`; };
  const side=(s,lab)=>{ const us=L.filter(p=>p.rel==='uncle'&&p.side===s).sort((a,b)=>a.born-b.born);
    return `<section class="panel"><div class="panel-h"><h3>${lab}</h3><span class="eyebrow">${us.length} ${us.length===1?'sibling':'siblings'} · ${L.filter(p=>p.rel==='cousin'&&p.side===s).length} cousins</span></div>
      <div class="panel-b">${us.map(u=>{ const kids=L.filter(k=>k.par===u.id).sort((a,b)=>a.born-b.born); return `<div class="fam-branch">${card(u)}${kids.length?`<div class="fam-kids">${kids.map(card).join('')}</div>`:''}</div>`; }).join('')}</div></section>`; };
  return `<section class="panel"><div class="panel-h"><div><h2>Keluarga besar</h2><div class="note">Relatives work cheaply and tend to be loyal, but there are only so many of them. Each can hold one full-time post in the group and sit on up to ${FAM_KOM_SEATS} boards of commissioners. Children grow up, civil servants retire at ${FAM_PNS_RETIRE}, and everyone gets older.</div></div></div>
    <div class="panel-b"><div class="tiles sm">
      <div class="tile"><span class="eyebrow">Living relatives</span><b>${alive.length}</b></div>
      <div class="tile"><span class="eyebrow">In the business</span><b>${inBiz.length}</b></div>
      <div class="tile"><span class="eyebrow">Free for a full-time post</span><b>${free.length}</b></div>
      <div class="tile"><span class="eyebrow">Too young or in the civil service</span><b>${alive.filter(p=>famAge(p)<FAM_ADULT||(p.pns&&famAge(p)<FAM_PNS_RETIRE)).length}</b></div>
    </div></div></section>
  <section class="panel"><div class="panel-h"><h3>Your parents, you and your siblings</h3></div><div class="panel-b"><div class="fam-row">
    ${L.filter(p=>p.rel==='father'||p.rel==='mother').map(card).join('')}</div><div class="fam-row">
    <div class="fam me"><div class="fam-h"><b>${esc(S.name)}</b><span class="muted">${famAge({born:S.fam.me})} yrs</span></div><div class="meta">You</div></div>
    ${L.filter(p=>p.rel==='sib'||p.rel==='inlaw').sort((a,b)=>a.born-b.born).map(card).join('')}</div></div></section>
  <div class="grid2">${side('f',"Father's side")}${side('m',"Mother's side")}</div>`;
}
function famAppointModal(rid){
  const p=famById(rid); if(!p) return;
  const cos=S.C.filter(c=>!isOff(c));
  if(!cos.length) return err('Found a company first.');
  const st={c:cos[0].id,role:'dir'};
  const draw=el=>{
    const body=el.querySelector('#fa-body'), c=acct(st.c), pt=c.form==='PT'||c.form==='PTP';
    const roles=[['dir',pt?'Director':'Manager'],...(c.form==='PT'?[['kom','Commissioner']]:[])];
    if(!roles.some(x=>x[0]===st.role)) st.role='dir';
    const why=famWhyNot(p,st.role)||capErr(c,st.role)||(allPeople(c).some(f=>f.p.relId===p.id)?`${famName(p)} already serves ${coName(c)}. One person cannot be both director and commissioner of the same PT.`:null), sal=famPay(c,st.role,p.pay);
    body.innerHTML=`<p class="note">${esc(famRelText(p))}, ${famAge(p)}. ${esc(famJob(p))}. Skill ${p.skill}, ${refBand(p.integ)[0].toLowerCase()}.</p>
      <div class="fields"><label class="f">Company<select id="fa-c">${cos.map(x=>`<option value="${x.id}" ${x.id===st.c?'selected':''}>${esc(coName(x))}</option>`).join('')}</select></label>
      <label class="f">Post<select id="fa-r">${roles.map(([k,l])=>`<option value="${k}" ${k===st.role?'selected':''}>${l}</option>`).join('')}</select></label></div>
      <div class="rows"><div class="row"><span class="k">Monthly pay</span><span class="v">${rp(sal)}</span></div><div class="row"><span class="k">Headhunter fee</span><span class="v">None</span></div></div>
      <p class="note ${why?'down':''}">${why?esc(why):'Ready.'}</p>
      <div class="btns"><button class="btn pri" id="fa-go" ${why?'disabled':''}>Appoint ${esc(famName(p))}</button><button class="btn" data-act="close">Cancel</button></div>`;
    body.querySelector('#fa-c').onchange=e=>{ st.c=e.target.value; draw(el); };
    body.querySelector('#fa-r').onchange=e=>{ st.role=e.target.value; draw(el); };
    body.querySelector('#fa-go').onclick=()=>{ if(why) return; const b={id:nid('B'),who:'X',role:st.role,src:'fam',relId:p.id,name:famName(p),bg:famRelText(p),skill:p.skill,integ:p.integ,sal,mkt:0,since:S.h};
      if(st.role==='dir'&&!c.board.some(x=>x.role==='dir'&&x.fn==='ceo')) b.fn='ceo';
      c.board.push(b); logm(`${coName(c)} appointed ${b.name} as ${titleOf(c,b)} at ${rp(sal)} a month.`,'good'); closeModal(); render(); };
  };
  openModal(`Appoint ${famName(p)}`,'<div id="fa-body" style="display:flex;flex-direction:column;gap:12px"></div>',draw);
}
Object.assign(ACT,{ famappoint:d=>famAppointModal(d.v) });
// Why a relative picked for a board seat cannot take it (for the founding and spin-off forms).
function famPickErr(o){
  for(const [k,role] of [[o.dir,'dir'],[o.kom,'kom']]){ if(!k) continue;
    const id=k==='MOM'?famMother()?.id:String(k).startsWith('R:')?k.slice(2):null; if(!id) continue;
    const why=famWhyNot(famById(id),role); if(why) return why; }
  return null;
}
