'use strict';
/* ============================================================
   OFFSHORE · companies in Hong Kong, Singapore, the BVI and
   Bermuda, tax treaties, CFC rules, and what happens to money
   that is kept out of sight. Rates approximate, by date.
   ============================================================ */
const OFFJ={
  HK:{n:'Hong Kong',form:'Private company limited by shares',suffix:'Limited',setup:1500,annual:2500,subst:40000,
    rate:y=>y<2003?0.16:y<2008?0.175:0.165,treatyFrom:20130101,div:p=>p>=0.25?0.05:0.10,port:0.10,
    note:'Territorial tax: profits sourced outside Hong Kong, dividends included, are not taxed there. A tax treaty with Indonesia applies from 2013.'},
  SG:{n:'Singapore',form:'Private limited company',suffix:'Pte. Ltd.',setup:2500,annual:4500,subst:60000,
    rate:y=>y<=2000?0.255:y===2001?0.245:y<=2004?0.22:y<=2007?0.20:y<=2009?0.18:0.17,treatyFrom:19920101,div:p=>p>=0.25?0.10:0.15,port:0.15,
    note:'Foreign dividends are exempt; fees and other income pay corporate tax. The law requires a resident director, supplied by the corporate service firm. Tax treaty with Indonesia.'},
  BVI:{n:'British Virgin Islands',form:'BVI Business Company',suffix:'Ltd.',setup:1500,annual:1500,subst:0,
    rate:()=>0,treatyFrom:null,note:'No tax on profits, no public register of owners, cheap to run. No tax treaty: Indonesia withholds the full 20% on what flows here.'},
  BM:{n:'Bermuda',form:'Exempted company',suffix:'Ltd.',setup:8000,annual:9000,subst:0,
    rate:()=>0,treatyFrom:null,note:'No tax on profits and a respected legal system, at a price. No tax treaty with Indonesia: 20% withholding.'},
};
for(const k in OFFJ) FORMS[k]={n:`${OFFJ[k].form} (${OFFJ[k].n})`,short:'',suffix:OFFJ[k].suffix,fee:0,legal:true};
const isOff=a=>!!(a&&OFFJ[a.form]);
const offUsd=(usdAmt,h)=>Math.round(usdAmt*usd(h??S.h)/1000)*1000;
const offFormName=(c,h)=>c.form==='BVI'&&keyH(h??S.h)<20050101?'International Business Company (IBC)':OFFJ[c.form].form;
const coPlace=c=>isOff(c)?OFFJ[c.form].n:REG[c.reg].n;
// What a dollar account abroad pays (approximate US deposit rates).
function offRate(h){ const y=yearOf(h); return y<2001?0.055:y===2001?0.035:y<2005?0.012:y===2005?0.03:y<2008?0.045:y===2008?0.02:y<2016?0.002:y<2018?0.006:y<2020?0.018:y<2022?0.002:y===2022?0.02:0.045; }
const hasTreaty=(c,h)=>{ const J=OFFJ[c.form]; return !!(J&&J.treatyFrom&&keyH(h??S.h)>=J.treatyFrom); };
const boRules=h=>keyH(h??S.h)>=20100101; // beneficial-owner test (PER-62/PJ/2009)
const PPH26=0.20;

/* ---------- Withholding when money leaves Indonesia */
function treatyDiv(off,pct,payer,g){
  if(!hasTreaty(off)) return PPH26;
  const r=payer?OFFJ[off.form].div(pct):OFFJ[off.form].port;
  if(payer&&g>0&&boRules()&&!off.subst){ const t=off.tr||(off.tr={by:{}}); t.by[payer.id]=(t.by[payer.id]||0)+g*(PPH26-r); }
  return r;
}
// Management fees are business profits: no Indonesian tax under a treaty when the payee has no office here.
function feeWht(off,payer,amt){
  if(!hasTreaty(off)) return PPH26;
  if(boRules()&&!off.subst){ const t=off.tr||(off.tr={by:{}}); t.by[payer.id]=(t.by[payer.id]||0)+amt*PPH26; }
  return 0;
}
// Dividend tax for a payout, by who pays and who receives.
function divRate(c,k,pct,g){
  if(c.form==='CV') return 0;
  const r=k==='P'||k==='F'||k==='PUB'?null:acct(k);
  if(isOff(c)){
    c.divY=(c.divY||0)+g;
    if(k==='P') return offDivToMe(c,g);
    if(r&&!isOff(r)) return citRate(yearOf(S.h))||0.30; // foreign dividend is ordinary income for an Indonesian PT
    return 0;
  }
  if(r&&isOff(r)) return treatyDiv(r,pct,c,g);
  return (k==='P'||k==='F'||k==='PUB')?divTaxIndiv(S.h):divTaxCorp(S.h,pct);
}
function offDivToMe(c,g){
  if(!c.declared){ c.hidOut=(c.hidOut||0)+g; return 0; }
  const free=Math.min(g,c.deemed||0); c.deemed=(c.deemed||0)-free;
  const taxable=g-free; return taxable>0?pit(yearOf(S.h),taxable)/g:0;
}
function chargeP(amt){ S.P.cash-=amt; expAdd('tax',amt); }

/* ---------- Monthly: dollars, interest and the service firm's bill */
function offMonthAcct(a,h){
  const r=usd(h)/(a.fxLast||usd(h)); a.fxLast=usd(h);
  if(a.cash>0&&r!==1){ const g=a.cash*(r-1); a.cash+=g; book(a,'other',g); srcAdd(a,'fx',g); }
  if(a.cash>0){ const i=a.cash*offRate(h)/12; a.cash+=i; book(a,'other',i); srcAdd(a,'int',i); }
  else if(a.cash<0){ const od=-a.cash*0.01; a.cash-=od; book(a,'intx',od); }
  const J=OFFJ[a.form], fee=offUsd(J.annual/12,h)+(a.subst?offUsd(J.subst/12,h):0);
  a.cash-=fee; book(a,'opex',fee);
}

/* ---------- Year end */
function residentShare(c,depth=0){
  let s=0; for(const [k,v] of Object.entries(c.own)){ if(!(v>0)) continue; const f=v/c.shares;
    if(k==='P'||k==='F') s+=f; else if(k!=='PUB'){ const o=acct(k); if(o) s+=isOff(o)?(depth<5?f*residentShare(o,depth+1):0):f; } }
  return s;
}
function hideRisk(c,y){ return y<2016?0.02:y===2016?(c.form==='BVI'||c.form==='BM'?0.2:0.08):y===2017?0.06:0.25; }
function offYearClose(c,y){
  const J=OFFJ[c.form], h=S.h;
  // Local tax: only Hong Kong and Singapore tax anything, and only the fees.
  const base=Math.max(0,c.ytd.mfi-(c.ytd.opex+c.ytd.wage+c.ytd.intx+(c.ytd.mon||0)));
  const tax=Math.round(base*J.rate(y));
  if(tax>0){ c.taxDue=(c.taxDue||0)+tax; c.retained-=tax; c.ytd.tax+=tax; const last=c.hist[c.hist.length-1]; if(last){ last.net-=tax; last.tax+=tax; }
    logm(`${coName(c)}: ${J.n} tax of ${pc(J.rate(y),1)} on ${rp(base)} of fee income for ${y}: ${rp(tax)}, due in April.`); }
  // The tax office may deny treaty rates to a company with no real presence abroad.
  const by=(c.tr&&c.tr.by)||{}, claimed=Object.values(by).reduce((s,v)=>s+v,0);
  if(claimed>0&&!c.subst&&rnd()<0.3){
    for(const [pid,v] of Object.entries(by)){ const p=acct(pid); if(!p) continue; const amt=Math.round(v*1.24); p.cash-=amt; book(p,'fine',amt);
      logm(`${coName(p)}: the tax office audited payments to ${coName(c)} for ${y}. With no office or staff in ${J.n} it is not the beneficial owner, so the treaty rate is denied: ${rp(v)} of under-withheld PPh 26 plus 24% interest, ${rp(amt)} in all.`,'bad'); }
    toast('Treaty benefit denied',`${coName(c)} failed the beneficial-owner test.`);
  }
  // Profits kept abroad: CFC rules (declared) or a growing secret (undeclared).
  const net=netOf(c.ytd), keep=Math.max(0,net-(c.divY||0)), pS=(c.own.P||0)/c.shares;
  if(c.declared){
    if(y>=2009&&keep>0&&residentShare(c)>=0.5){
      const dP=keep*pS; if(dP>0){ const t=Math.round(pit(y,dP)); chargeP(t); c.deemed=(c.deemed||0)+dP;
        logm(`CFC rule (PMK 256/2008): ${rp(dP)} of profit kept in ${coName(c)} counts as a deemed dividend to you for ${y}. Personal income tax ${rp(t)}. Paying it out later is not taxed again.`,'bad'); }
      for(const [k,v] of Object.entries(c.own)){ if(k==='P'||k==='F'||k==='PUB') continue; const o=acct(k); if(!o||isOff(o)||!(v>0)) continue; const d=keep*v/c.shares, t=Math.round(d*(citRate(y)||0.3)); o.cash-=t; book(o,'tax',t);
        logm(`CFC rule: ${coName(o)} is taxed on ${rp(d)} deemed dividend from ${coName(c)} for ${y}: ${rp(t)}.`,'bad'); }
    }
  } else {
    c.hidBase=(c.hidBase||0)+Math.max(0,net)*pS;
    if((c.hidBase+(c.hidOut||0))>0&&rnd()<hideRisk(c,y)) offCaught(c,y);
  }
  c.divY=0; c.tr={by:{}};
  c.prevTurnover=c.ytd.rev; c.ytdPrev={...c.ytd,y}; c.ytd=blankPL();
}
function hiddenAssets(c){ return Math.max(0,((c.own.P||0)/c.shares)*equity(c))+(c.hidOut||0); }
function offCaught(c,y){
  const why=y>=2018?'Automatic exchange of information: the bank abroad reported you to the Indonesian tax office.':y===2016?'Your name turns up in the Panama Papers.':'A tax audit traces transfers to the account abroad.';
  let amt, how;
  if(c.hidSince!=null&&keyH(c.hidSince)<20160701&&y>=2017&&!c.amnesty){ amt=Math.round(hiddenAssets(c)*0.3*3); how=`It was hidden through the 2016–17 tax amnesty, so PP 36/2017 applies: 30% tax on ${rp(hiddenAssets(c))} of undeclared assets plus a 200% penalty.`; }
  else { const t=0.3*((c.hidBase||0)+(c.hidOut||0)), yrs=Math.max(1,y-yearOf(c.hidSince??S.h)+1), i=Math.min(0.48,0.24*yrs); amt=Math.round(t*(2+i)); how=`Tax on ${rp((c.hidBase||0)+(c.hidOut||0))} of undeclared income, ${pc(i,0)} interest and a 100% penalty.`; }
  chargeP(amt); c.declared=true; c.hidBase=0; c.hidOut=0; c.hidSince=null;
  logm(`${why} ${coName(c)} was never declared in your SPT. ${how} You pay ${rp(amt)}.`,'bad');
  toast('Caught by the tax office',`${rp(amt)} for ${coName(c)}.`); S.dirty=true;
}
const amnestyOpen=h=>{ const k=keyH(h??S.h); return k>=20160701&&k<=20170331; };
function amnestyRates(h){ const k=keyH(h??S.h); return k<=20160930?{dec:0.04,rep:0.02}:k<=20161231?{dec:0.06,rep:0.03}:{dec:0.10,rep:0.05}; }
function amnesty(c,repat){
  if(!amnestyOpen()) return 'The tax amnesty runs from July 2016 to March 2017 only.';
  if(c.declared) return `${coName(c)} is already declared.`;
  const R=amnestyRates(), base=hiddenAssets(c), fee=Math.round(base*(repat?R.rep:R.dec));
  if(repat){ const move=Math.max(0,Math.min(c.cash,c.cash*((c.own.P||0)/c.shares))); c.cash-=move; c.retained-=move; S.P.cash+=move; srcAdd(S.P,'div:'+c.id,move);
    logm(`${coName(c)} repatriated ${rp(move)} to your account in Indonesia under the amnesty; it must stay in the country for three years.`); }
  chargeP(fee); c.declared=true; c.amnesty=true; c.hidBase=0; c.hidOut=0; c.hidSince=null;
  logm(`Tax amnesty (UU 11/2016): you declared ${coName(c)} and ${rp(base)} of assets abroad, paying a ${pc(repat?R.rep:R.dec,0)} ransom of ${rp(fee)}. Its past is forgiven.`,'good');
  S.dirty=true; return null;
}
// Coming clean on your own: back tax and 2% a month interest (KUP Art. 8), but no penalty.
function voluntaryCost(c){ const t=0.3*((c.hidBase||0)+(c.hidOut||0)), yrs=Math.max(1,yearOf(S.h)-yearOf(c.hidSince??S.h)+1); return Math.round(t*(1+Math.min(0.48,0.24*yrs))); }
function setDeclared(c,on){
  if(on===!!c.declared) return null;
  if(!on){ c.declared=false; c.hidSince=S.h; logm(`You leave ${coName(c)} out of your SPT. Its profits will not be taxed in Indonesia, as long as nobody finds out.`,'bad'); S.dirty=true; return null; }
  const cost=voluntaryCost(c); chargeP(cost); c.declared=true; c.hidBase=0; c.hidOut=0; c.hidSince=null;
  logm(`You disclosed ${coName(c)} in a corrected SPT (pembetulan): ${rp(cost)} in back tax and interest.`,'good'); S.dirty=true; return null;
}

/* ---------- Setting one up */
function foundOffshore(o){
  const J=OFFJ[o.j], h=S.h, src=acct(o.owner);
  if(!J) return 'Choose a jurisdiction.';
  const name=(o.name||'').trim(); if(!name) return 'Give the company a name.';
  if(S.C.some(x=>x.name.toLowerCase()===name.toLowerCase())) return `You already have a company called ${name}.`;
  if(!src) return 'Choose who owns it.';
  if(o.owner!=='P'&&src.form!=='PT'&&!isOff(src)) return 'Only you, a regular PT or another offshore company can own it.';
  const cap=Math.max(0,+o.cap||0), fee=offUsd(J.setup,h); if(cap<offUsd(1000,h)) return `Put in at least ${rp(offUsd(1000,h))} (about US$ 1.000) of capital.`;
  if(src.cash<cap+fee) return `${acctName(o.owner)} needs ${rp(cap+fee)} (capital ${rp(cap)} plus ${rp(fee)} to the corporate service firm) and holds ${rp(src.cash)}.`;
  src.cash-=cap+fee; if(o.owner!=='P') book(src,'opex',fee); else expAdd('other',fee);
  const shares=Math.max(1,Math.round(cap/1000));
  const c=Object.assign(newAcct(),{id:nid('C'),name,form:o.j,reg:S.home,parent:o.owner,own:{[o.owner]:shares},shares,paidIn:cap,retained:0,dir:0,autoUMR:false,units:[],mon:blankPL(),ytd:blankPL(),hist:[],taxDue:0,prevTurnover:null,founded:h,hired:[],
    depts:[],divs:[],pay:PAY_DEF(),mfees:{},outs:{},rups:{month:5,pay:0,res:3,auto:true},level:0,declared:o.declared!==false,subst:false,fxLast:usd(h),tr:{by:{}},deemed:0,hidBase:0,hidOut:0,hidSince:o.declared===false?h:null});
  c.cash=cap; c.board=[{id:nid('B'),who:'P',role:'dir',src:'self',skill:0,integ:100,sal:0,since:h}];
  S.C.push(c); S.sel.co=c.id; S.sel.cotab='money';
  logm(`${coName(c)} incorporated in ${J.n} as a ${offFormName(c).toLowerCase()} by ${acctName(o.owner)}, with ${rp(cap)} of capital held in US dollars. Set-up ${rp(fee)}; the corporate service firm charges about ${rp(offUsd(J.annual,h))} a year.${c.declared?'':' You do not report it in your SPT.'}`,'good');
  return null;
}
function offModal(){
  const owners=[{id:'P'},...S.C.filter(c=>c.form==='PT'||isOff(c))];
  const st={j:'SG',owner:'P',name:'',cap:offUsd(50000),declared:true};
  const draw=el=>{
    const body=el.querySelector('#of-body'), J=OFFJ[st.j], h=S.h, y=yearOf(h);
    body.innerHTML=`<p class="note">An offshore company holds money in dollars, can own your Indonesian PTs and bill them management fees, and keeps profits outside Indonesia's tax net. Indonesian law still taxes you on it: from 2009 the CFC rule treats profit kept in a company you control as paid out to you. Leaving it out of your SPT is tax evasion, and gets riskier every year.</p>
      <div class="biz-pick" role="group" aria-label="Jurisdiction">${Object.entries(OFFJ).map(([k,x])=>`<button type="button" data-j="${k}" aria-pressed="${k===st.j}"><b>${x.n}</b><span>${x.rate(y)?pc(x.rate(y),1)+' on fees':'0% tax'} · ${hasTreaty({form:k})?'tax treaty':'no treaty'} · about US$ ${NF.format(x.annual)} a year</span></button>`).join('')}</div>
      <p class="note">${esc(offFormName({form:st.j}))}. ${esc(J.note)}</p>
      <label class="f">Owner<select id="of-own">${owners.map(o=>`<option value="${o.id}" ${o.id===st.owner?'selected':''}>${esc(acctName(o.id))} · account ${rp(acct(o.id).cash)}</option>`).join('')}</select></label>
      <div class="fields"><label class="f">Name<input type="text" id="of-name" maxlength="40" value="${esc(st.name)}" placeholder="Nusantara Holdings"></label>
        <label class="f">Capital (Rp, held in US$)<input type="number" id="of-cap" min="0" step="1000000" value="${st.cap}"></label></div>
      <label class="check"><input type="checkbox" id="of-dec" ${st.declared?'checked':''}> Report it in my SPT and pay tax under the CFC rules</label>
      <div class="rows">
        <div class="row"><span class="k">Corporate service firm, set-up</span><span class="v">${rp(offUsd(J.setup))}</span></div>
        <div class="row"><span class="k">Registered office, filings${st.j==='SG'?', resident director':''} and audit</span><span class="v">${rp(offUsd(J.annual))} a year</span></div>
        <div class="row"><span class="k">Dividends from your PT to it</span><span class="v">${hasTreaty({form:st.j})?`${pc(J.div(0.25),0)} withholding (treaty)`:'20% withholding'}</span></div>
        <div class="row"><span class="k">Management fees from your PT to it</span><span class="v">${hasTreaty({form:st.j})?'0% withholding (treaty), deductible for the PT':'20% withholding, deductible for the PT'}</span></div>
      </div>
      <p class="note" id="of-chk"></p>
      <div class="btns"><button class="btn pri" id="of-go">Incorporate</button><button class="btn" data-act="close">Cancel</button></div>`;
    const keep=()=>{ st.owner=body.querySelector('#of-own').value; st.name=body.querySelector('#of-name').value; st.cap=+body.querySelector('#of-cap').value||0; st.declared=body.querySelector('#of-dec').checked; };
    body.querySelectorAll('[data-j]').forEach(b=>b.onclick=()=>{ keep(); st.j=b.dataset.j; draw(el); });
    body.querySelector('#of-own').onchange=()=>{ keep(); draw(el); };
    body.querySelector('#of-go').onclick=()=>{ keep(); if(err(foundOffshore(st))) return; closeModal(); S.tab='biz'; render(); };
  };
  openModal('Set up an offshore company','<div id="of-body" style="display:flex;flex-direction:column;gap:12px"></div>',draw);
}

/* ---------- Company page panel */
function offPanel(c){
  if(!isOff(c)) return '';
  const J=OFFJ[c.form], y=yearOf(S.h), t=hasTreaty(c), by=(c.tr&&c.tr.by)||{}, claimed=Object.values(by).reduce((s,v)=>s+v,0), subs=S.C.filter(s=>s.own[c.id]>0);
  return `<section class="panel"><div class="panel-h"><div><h3>${esc(J.n)}</h3><div class="note">${esc(offFormName(c))} · cash held in US dollars · ${c.declared?'declared in your SPT':'<b class="down">not declared</b>'}</div></div></div>
    <div class="panel-b"><div class="rows">
      <div class="row"><span class="k">Local tax</span><span class="v">${J.rate(y)?pc(J.rate(y),1)+' on fee income':'None'}</span></div>
      <div class="row"><span class="k">Tax treaty with Indonesia</span><span class="v">${t?`Yes · dividends ${pc(J.div(0.25),0)} (25%+ stake) · fees 0%`:J.treatyFrom?`From ${fkey(J.treatyFrom)}; until then 20%`:'None · 20% withholding on everything'}</span></div>
      <div class="row"><span class="k">Dollar deposit rate</span><span class="v">${pc(offRate(S.h),1)}, untaxed</span></div>
      <div class="row"><span class="k">Service firm${c.subst?' + local office':''}</span><span class="v">${rp(offUsd(J.annual)+(c.subst?offUsd(J.subst):0))} a year</span></div>
      <div class="row"><span class="k">Indonesian companies it owns</span><span class="v wrap">${subs.length?subs.map(s=>esc(coName(s))+' '+pc(ownPct(s,c.id),0)).join(', '):'none yet: found a PT with it as owner, or transfer shares to it'}</span></div>
      ${t&&boRules()?`<div class="row"><span class="k">Treaty savings this year at risk</span><span class="v ${claimed>0&&!c.subst?'down':''}">${c.subst?'none: it has real substance':rp(claimed)}</span></div>`:''}
      ${!c.declared?`<div class="row"><span class="k">Undeclared income and assets</span><span class="v down">${rp((c.hidBase||0)+(c.hidOut||0))} income · ${rp(hiddenAssets(c))} assets</span></div><div class="row"><span class="k">Chance of discovery this year</span><span class="v down">${pc(hideRisk(c,y),0)}</span></div>`:''}
    </div>
    ${J.subst?`<label class="check"><input type="checkbox" data-chg="offsubst" data-id="${c.id}" ${c.subst?'checked':''}> Real substance: rent an office and employ local staff (${rp(offUsd(J.subst))} a year). From 2010 the tax office grants treaty rates only to companies that are more than a letterbox.</label>`:''}
    <label class="check"><input type="checkbox" data-chg="offdecl" data-id="${c.id}" ${c.declared?'checked':''}> Declared in my SPT</label>
    ${amnestyOpen()&&!c.declared?`<div class="callout"><b>Tax amnesty is open</b> until 31 March 2017. Declare ${rp(hiddenAssets(c))} of assets for a ${pc(amnestyRates().dec,0)} ransom, or ${pc(amnestyRates().rep,0)} if you bring the cash home.
      <div class="btns" style="margin-top:8px"><button class="btn sm pri" data-act="amnesty" data-id="${c.id}" data-v="rep">Declare and repatriate (${rp(hiddenAssets(c)*amnestyRates().rep)})</button><button class="btn sm" data-act="amnesty" data-id="${c.id}" data-v="dec">Declare only (${rp(hiddenAssets(c)*amnestyRates().dec)})</button></div></div>`:''}
    <p class="note">Money leaves Indonesia as dividends or management fees from your PTs; Indonesia withholds PPh 26 at 20%, or the treaty rate. Paying it on to you is foreign income in your SPT${c.declared?', except what the CFC rule already taxed':''}. ${c.declared?'':'Undeclared, nothing is taxed until the tax office finds out. Before 2016 that rarely happened; the Panama Papers, the 2016–17 amnesty and automatic exchange of bank data from 2018 change the odds, and whatever was still hidden after the amnesty is taxed at 30% plus a 200% penalty.'}</p>
    </div></section>`;
}
function offLaw(){
  const h=S.h, y=yearOf(h), r=(k,v)=>`<div class="row"><span class="k">${k}</span><span class="v" style="white-space:normal">${v}</span></div>`;
  return `<div style="margin-top:20px"><h3>Offshore and tax treaties</h3><div class="grid2"><div class="rows">
    ${Object.entries(OFFJ).map(([k,J])=>r(J.n,`${J.rate(y)?pc(J.rate(y),1)+' corporate tax':'No corporate tax'} · ${hasTreaty({form:k})?`treaty: dividends ${pc(J.div(0.25),0)}/${pc(J.div(0),0)}, fees 0%`:'no treaty: 20% withholding'}`)).join('')}
  </div><div class="rows">
    ${r('PPh 26 withholding','20% on dividends, interest, royalties and fees paid abroad, unless a treaty lowers it')}
    ${r('Beneficial owner',boRules()?'Treaty rates only for a real business abroad, not a letterbox (PER-62/PJ/2009)':'Not yet tested: a certificate of domicile is enough')}
    ${r('CFC rule',y>=2009?'Profit kept in a foreign company that Indonesians control is taxed as a deemed dividend (PMK 256/2008)':'Applies only to a short list of countries (KMK 650/1994)')}
    ${r('Information exchange',keyH(h)>=20180901?'Automatic: banks abroad report Indonesian account holders':keyH(h)>=20170508?'Coming in 2018 (Perppu 1/2017)':'On request only')}
  </div></div></div>`;
}
{ const _lt=lawTables; lawTables=function(){ return _lt()+offLaw(); }; }

/* ---------- Saves from before offshore companies existed */
function offMigrate(){ for(const c of S.C) if(isOff(c)){ c.tr=c.tr||{by:{}}; c.fxLast=c.fxLast||usd(S.h); } }

Object.assign(ACT,{
  offnew:()=>offModal(),
  amnesty:d=>{ const c=acct(d.id); if(!c) return; const R=amnestyRates(), base=hiddenAssets(c), rep=d.v==='rep';
    askConfirm(`Declare ${esc(coName(c))} under the tax amnesty? You pay ${rp(base*(rep?R.rep:R.dec))}${rep?' and its cash comes home to your personal account':''}.`,'Declare',()=>{ if(err(amnesty(c,rep))) return; render(); }); },
});
Object.assign(CHG,{
  offsubst:(d,el)=>{ const c=acct(d.id); c.subst=el.checked; logm(`${coName(c)} ${c.subst?'rents an office and hires local staff in '+OFFJ[c.form].n:'gives up its office and staff; it is a letterbox again'}.`); render(); },
  offdecl:(d,el)=>{ const c=acct(d.id);
    if(el.checked){ const cost=voluntaryCost(c); el.checked=false; askConfirm(`Disclose ${esc(coName(c))} in a corrected SPT? Back tax and interest on ${rp((c.hidBase||0)+(c.hidOut||0))} of undeclared income come to ${rp(cost)}.`,'Disclose',()=>{ setDeclared(c,true); render(); }); }
    else { el.checked=true; askConfirm(`Leave ${esc(coName(c))} out of your SPT? That is tax evasion. Its profits escape Indonesian tax until the tax office finds out, and then you pay the tax, interest and a penalty at least as large.`,'Hide it',()=>{ setDeclared(c,false); render(); }); } },
});
