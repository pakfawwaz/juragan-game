'use strict';
/* ============================================================
   BANKING · BPR branches, converting a BPR into a commercial bank, payroll banking
   ============================================================ */
for(const t of ['bpr_kc','bank','bank_kc']){ if(!SECTORS.bank.t.includes(t)) SECTORS.bank.t.push(t); SEC_OF[t]='bank'; }
// Monthly chance of a batch of bad loans, doubled in crisis years.
const BANKT={bpr:0.05,bpr_kc:0.05,bank:0.04,bank_kc:0.04};
const headsOf=(c,t)=>c.units.filter(u=>u.t===t);
const hasBank=c=>c.units.some(u=>u.t==='bank');
const hasBPR=c=>c.units.some(u=>u.t==='bpr');
function bprProvs(v){ return new Set(v.units.filter(u=>u.t==='bpr'||u.t==='bpr_kc').map(u=>provOf(u.reg))); }
// Share of client c's workers who live in a province where BPR company v has an office.
function bprReach(v,c){
  const ps=bprProvs(v); let inN=0, all=0;
  for(const u of c.units){ all+=u.w; if(ps.has(provOf(u.reg))) inN+=u.w; }
  const hq=(c.depts||[]).reduce((n,d)=>n+d.staff+(d.head?1:0),0); all+=hq; if(ps.has(provOf(c.reg))) inN+=hq;
  return all>0?inN/all:1;
}
// A branch whose head office has left the company (sold or spun off) runs at reduced strength.
function brF(c,u){ const p=BIZ[u.t].branchOf; return p&&!c.units.some(x=>x.t===p)?0.6:1; }
function bankGate(c,t,reg){
  const b=BIZ[t];
  if(b.convOnly) return 'A commercial bank licence is not granted from scratch here. Grow a BPR and convert it: the button sits on the BPR.';
  if(t==='bpr'){
    if(hasBank(c)) return `${coName(c)} is a commercial bank. It opens bank branches, not BPRs.`;
    if(hasBPR(c)) return `${coName(c)} already holds a BPR licence, and one PT holds one licence. Open a branch of it in the same province, or found a separate PT for a new BPR.`;
  }
  if(b.branchOf){
    const hs=headsOf(c,b.branchOf); if(!hs.length) return `A ${b.n.toLowerCase()} needs a ${BIZ[b.branchOf].n} in the same company to belong to.`;
    if(t==='bpr_kc'&&reg){ const ps=[...new Set(hs.map(u=>provOf(u.reg)))]; if(!ps.includes(provOf(reg))) return `A BPR may only open branches in the province of its head office (${ps.join(', ')}). For ${provOf(reg)}, found a separate PT with its own BPR licence.`; }
  }
  return null;
}

/* ---------- Capital rules for commercial banks */
function bankMinCap(h){ const k=keyH(h); return k<20110101?80e9:k<20201231?100e9:k<20211231?1e12:k<20221231?2e12:3e12; }
const bankReg=h=>keyH(h)<20140101?'Bank Indonesia':'OJK';
const bankCapLaw=h=>keyH(h)<20201231?'PBI 7/15/2005 on bank capital':'POJK 12/2020 on bank consolidation';
// Dividends may not take a bank's capital below the minimum.
function bankFree(c){ if(!hasBank(c)) return Infinity; return Math.max(0,equity(c)-bankMinCap(S.h)); }
function bankYear(c,y){
  if(!hasBank(c)) return; const m=bankMinCap(S.h), e=equity(c);
  if(e<m){ logm(`${coName(c)}: ${bankReg(S.h)} finds core capital of ${rp(e)} below the ${rp(m)} minimum (${bankCapLaw(S.h)}). No dividends until it is restored: inject capital or let profits build up.`,'bad'); toast('Bank capital short',`${coName(c)} is below the minimum capital for a bank.`); }
}

/* ---------- Converting a BPR into a Bank Umum */
function convPlan(c){
  const main=headsOf(c,'bpr').sort((a,b)=>b.lv-a.lv||b.book-a.book)[0]; if(!main) return null;
  const k=cpi(S.h), items=[{u:main,to:'bank',lv:0,refit:Math.max(0,(BIZ.bank.lv[0].setup-BIZ.bpr.lv[main.lv].setup)*k*landAdj(main.reg))}];
  for(const u of c.units) if((u.t==='bpr'||u.t==='bpr_kc')&&u!==main){ const lv=Math.min(u.lv,2); items.push({u,to:'bank_kc',lv,refit:Math.max(0,(BIZ.bank_kc.lv[lv].setup-BIZ[u.t].lv[u.lv].setup)*k*landAdj(u.reg))}); }
  const refit=items.reduce((s,x)=>s+x.refit,0), fee=Math.round(10e9*k+0.02*bankMinCap(S.h));
  return {main,items,refit,fee,cost:refit+fee,min:bankMinCap(S.h),months:(main.mh||[]).length};
}
function convChecks(c,P){
  return [
    ['Owned by a regular PT',c.form==='PT'&&!isOff(c)],
    ['At least 12 months of BPR results',P.months>=12,`${P.months} so far`],
    [`Usaha Menengah or bigger`,(c.level||0)>=2,'Usaha '+SZ(c).n],
    [`Core capital of at least ${rp(P.min)} (${bankCapLaw(S.h)})`,equity(c)>=P.min,`net assets ${rp(Math.max(0,equity(c)))}`],
    [`${rp(P.cost)} in the account for the conversion`,c.cash>=P.cost,`${rp(c.cash)} available`],
    ['No frozen licence',!frozenNow(c)],
  ];
}
function convertBank(c){
  const P=convPlan(c); if(!P) return `${coName(c)} has no BPR to convert.`;
  const miss=convChecks(c,P).find(x=>!x[1]); if(miss) return `Not yet. Needed: ${miss[0]}${miss[2]?` (${miss[2]})`:''}.`;
  c.cash-=P.cost; book(c,'opex',P.fee);
  for(const x of P.items){ const u=x.u, req=BIZ[x.to].lv[x.lv].staff; u.t=x.to; u.lv=x.lv; u.book+=x.refit; u.cap+=x.refit; u.sal=Math.max(u.sal,Math.round(umr(u.reg,S.h)*BIZ[x.to].wage/1000)*1000); u.w=Math.max(u.w,req); }
  const br=P.items.length-1;
  logm(`${coName(c)} is now a commercial bank (Bank Umum) with its head office in ${REG[P.main.reg].n}${br?` and ${br} branch${br>1?'es':''}`:''}. ${bankReg(S.h)} licence and conversion ${rp(P.fee)}, new head office${br?' and branch refits':''} ${rp(P.refit)}. It can now open branches anywhere in Indonesia and run payroll for employers in every province.`,'good');
  toast('Bank Umum',`${coName(c)} converted its BPR into a commercial bank.`);
  S.dirty=true; return null;
}
function bankModal(cid){
  const c=acct(cid), P=convPlan(c); if(!P) return err(`${coName(c)} has no BPR to convert.`);
  const ck=convChecks(c,P), ok=ck.every(x=>x[1]), br=P.items.length-1;
  openModal(`Convert to a commercial bank · ${coName(c)}`,`<div style="display:flex;flex-direction:column;gap:12px">
    <p class="note">A BPR may only take savings and time deposits and lend in its own province. A commercial bank (Bank Umum) offers current accounts and clearing, runs payroll for employers anywhere, and opens branches in any province. ${bankReg(S.h)} grants the licence when the bank has the minimum core capital, and the capital has to stay above that line: dividends stop while it is short.</p>
    <div class="rows">${ck.map(([k,v,n])=>`<div class="row"><span class="k">${esc(k)}${n?`<div class="muted" style="font-size:.75rem">${esc(n)}</div>`:''}</span><span class="v ${v?'up':'down'}">${v?'Yes':'Not yet'}</span></div>`).join('')}</div>
    <div class="rows">
      <div class="row"><span class="k">Licence, core banking system and advisers</span><span class="v">${rp(P.fee)}</span></div>
      <div class="row"><span class="k">New head office in ${esc(REG[P.main.reg].n)}${br?` and refitting ${br} branch${br>1?'es':''} as bank branches`:''}</span><span class="v">${rp(P.refit)}</span></div>
      <div class="row"><span class="k"><b>Total</b></span><span class="v"><b>${rp(P.cost)}</b></span></div>
    </div>
    <p class="note">The BPR becomes the bank's head office (${esc(BIZ.bank.lv[0].l)}, ${NF.format(BIZ.bank.lv[0].staff)} staff at ${String(BIZ.bank.wage).replace('.',',')}× UMR). Its branches become bank branches. Bad loans still come in waves.</p>
    <div class="btns"><button class="btn pri" id="bk-go" ${ok?'':'disabled'}>Convert for ${rp(P.cost)}</button><button class="btn" data-act="close">Cancel</button></div></div>`,el=>{
      el.querySelector('#bk-go').onclick=()=>{ if(err(convertBank(c))) return; closeModal(); render(); };
    });
}
ACT.tobank=d=>bankModal(d.id);

/* ---------- Payroll banking: wages paid through a group bank stay as cheap deposits for a while */
function payrollFloat(c,tot){
  const o=(c.outs||{}).payroll; if(!o||o.v==='X') return; const v=acct(o.v); if(!v) return;
  const kind=vendorKind('payroll',v); if(kind!=='bpr'&&kind!=='bank') return;
  const reach=kind==='bpr'?bprReach(v,c):1, inc=Math.round(tot*reach*0.35*(biRate(S.h)+0.03)/12/1000)*1000; o.flt=inc;
  if(inc<=0) return;
  const u=kindUnits(v,kind).sort((a,b)=>b.lv-a.lv)[0];
  v.cash+=inc; book(v,'rev',inc); um(u).rev+=inc; u.mrev=(u.mrev||0)+inc;
}
