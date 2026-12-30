'use strict';
/* ============================================================
   SUPPLY CHAIN · who supplies each good, how much of the local market you hold, exports
   ============================================================ */
// Goods a business buys. src: business types in your group that can supply it; conv: how much of their output counts
// (leather is a by-product of cattle). px: what moves the market price: a commodity, the dollar (imports) or nothing.
const GOODS={
  beras:{n:'Rice',src:['padi'],px:'padi'},
  sapi:{n:'Beef',src:['sapi'],px:'sapi'},
  ayam:{n:'Chicken and eggs',src:['ayam'],px:'ayam'},
  ikan:{n:'Fish',src:['lele','bandeng','tangkap'],px:'lele'},
  udang:{n:'Shrimp',src:['udang'],px:'udang'},
  cabai:{n:'Chillies',src:['cabai'],px:'cabai'},
  bawang:{n:'Shallots',src:['bawang'],px:'bawang'},
  minyak:{n:'Cooking oil',src:['sawit'],px:'sawit'},
  kopi:{n:'Coffee beans',src:['kopi'],px:'kopi'},
  tembakau:{n:'Tobacco leaf',src:['tembakau'],px:'tembakau'},
  cengkeh:{n:'Cloves',src:['cengkeh'],px:'cengkeh'},
  karet:{n:'Rubber',src:['karet'],px:'karet'},
  kulit:{n:'Leather',src:['sapi'],conv:0.12,px:'sapi'},
  rokok:{n:'Cigarettes',src:['rokok'],px:'flat'},
  roti:{n:'Bread',src:['roti'],px:'flat'},
  tahu:{n:'Tofu and tempe',src:['tahu'],px:'flat'},
  kain:{n:'Fabric',src:[],px:'flat'},
  kedelai:{n:'Soybeans (imported)',src:[],px:'usd'},
  tepung:{n:'Wheat flour (imported)',src:[],px:'usd'},
  kayu:{n:'Timber',src:[],px:'flat'},
  kertas:{n:'Paper',src:[],px:'usd'},
  resin:{n:'Plastic resin',src:[],px:'minyak'},
  komponen:{n:'Electronic components (imported)',src:[],px:'usd'},
};
// What each business spends its cost of goods on (shares add up to 1; the rest is "other supplies" from the market).
const RECIPE={
  warung:{beras:0.15,minyak:0.1,rokok:0.3,roti:0.05,tahu:0.05},
  kuliner:{beras:0.2,sapi:0.12,ayam:0.15,ikan:0.1,cabai:0.08,bawang:0.06,tahu:0.04,minyak:0.05},
  wisata:{beras:0.1,ayam:0.1,ikan:0.05,kopi:0.03},
  tahu:{kedelai:0.7},
  roti:{tepung:0.5,ayam:0.12,minyak:0.08},
  konveksi:{kain:0.75},
  batik:{kain:0.65},
  mebel:{kayu:0.75},
  percetakan:{kertas:0.65},
  sepatu:{kulit:0.4,karet:0.15},
  plastik:{resin:0.8},
  elektronik:{komponen:0.85},
  rokok:{tembakau:0.4,cengkeh:0.3,kertas:0.08},
};
// Farm goods bought straight from your own farm skip the middlemen (tengkulak): the buyer pays 8% under wholesale
// and the farm earns 12% over farm-gate. Factory goods: 5% each way.
const FARM_DISC=0.08, FARM_GAIN=0.12, MFG_DISC=0.05, MFG_GAIN=0.05;
// Local market: people living there × monthly spend per head on this kind of goods (2005 rupiah).
// Shops and food sell to their regency; factories to their province.
const MKT={warung:[60e3,'reg'],kuliner:[25e3,'reg'],wisata:[6e3,'reg'],tahu:[5e3,'reg'],roti:[4e3,'reg'],percetakan:[3e3,'reg'],bata:[4e3,'reg'],
  konveksi:[10e3,'prov'],batik:[3e3,'prov'],mebel:[4e3,'prov'],sepatu:[4e3,'prov'],plastik:[6e3,'prov'],elektronik:[8e3,'prov'],rokok:[25e3,'prov']};
const POP={M:1.0e6,K:0.3e6,B:1.0e6,R:0.35e6};
// How much of each factory's output can go abroad.
const EXPMAX={konveksi:0.6,batik:0.5,mebel:0.7,sepatu:0.8,plastik:0.3,elektronik:1,rokok:0.3};
const isMfg=t=>SEC_OF[t]==='craft';
const uExp=u=>u.exp??(BIZ[u.t].exp||0);
const hasRecipe=t=>!!RECIPE[t];

/* ---------- Prices */
function gPrice(g,h){ const p=GOODS[g].px; if(p==='flat') return 1; if(p==='usd') return usd(h)*Math.pow(1.02,yfrac(h)-2005); return commodityPrice(p,h); }
// Today's price against its average over the past twelve months.
function pxRatio(g){ const a=(S.pxh||{})[g]; if(!a||a.length<2) return 1; const avg=a.reduce((s,x)=>s+x,0)/a.length; return avg>0?a[a.length-1]/avg:1; }
// Demand abroad: the 2009 crash, the 2015 slowdown and the 2020 pandemic.
function worldF(h){ const k=keyH(h); return k>=20081001&&k<20091001?0.8:k>=20150101&&k<20160101?0.93:k>=20200401&&k<20201001?0.75:1; }
const expCost=c=>0.05*(1-0.4*jobQ(c,'logi'));

/* ---------- Market size and share */
const mktRegs=(t,reg)=>MKT[t][1]==='reg'?[reg]:Object.keys(REG).filter(k=>regOpen(k)&&provOf(k)===provOf(reg));
function regOpen(k){ return !REG[k].from||keyH(S.h)>=REG[k].from; }
function marketSize(t,reg,h){ if(!MKT[t]) return 0; let s=0; for(const k of mktRegs(t,reg)){ const r=REG[k]; s+=POP[r.type]*r.dem; } return s*MKT[t][0]*sidx(h); }
const mktName=(t,reg)=>MKT[t]&&MKT[t][1]==='prov'?provOf(reg):REG[reg].n;
// Group sales into one market last month, home sales only.
function groupShare(t,reg){
  if(!MKT[t]) return 0; const regs=new Set(mktRegs(t,reg)); let s=0;
  for(const c of S.C) for(const u of c.units) if(u.t===t&&regs.has(u.reg)) s+=(u.lmr||0)*(1-uExp(u));
  const m=marketSize(t,reg,S.h); return m>0?s/m:0;
}
// Past 30% of a market, each extra rupiah of sales gets harder to find.
const satOf=sh=>sh<=0.3?1:Math.sqrt(0.3/sh);

/* ---------- Supply capacity of a group company for a good, per month at wholesale value */
// One unit's output of good g a month, at wholesale value: farms average their last twelve harvests, factories use last month's home sales.
function unitCap(u,g){ const G=GOODS[g]; if(!G.src.includes(u.t)) return 0;
  if(BIZ[u.t].kind==='cycle'){ const a=u.hv||[]; return (a.length?a.reduce((x,y)=>x+y,0)/a.length:0)*1.25*(G.conv||1); }
  return (u.lmr||0)*(1-uExp(u))*(G.conv||1); }
function supCap(v,g){ return v.units.reduce((s,u)=>s+unitCap(u,g),0); }
// What a buyer does with the part of its needs the group supplier cannot cover.
const REST_OPTS=[['pasar','Pasar induk'],['kontrak','Supply contract']];
const contractFee=c=>0.03*(1-0.5*jobQ(c,'proc'));
const suppliersOf=g=>GOODS[g].src.length?S.C.filter(v=>!isOff(v)&&v.units.some(u=>GOODS[g].src.includes(u.t))):[];
function goodsOf(c){ const o={}; for(const u of c.units){ const r=RECIPE[u.t]; if(r) for(const g in r) o[g]=1; } return Object.keys(o); }

/* ---------- Monthly settlement (runs on the 1st, before unit results close) */
function chainMonth(){
  const h=S.h; S.pxh=S.pxh||{};
  for(const g in GOODS){ const a=S.pxh[g]||(S.pxh[g]=[]); a.push(gPrice(g,h)); if(a.length>12) a.shift(); }
  // 1. spend per buyer and good
  const spend=[]; // {c,g,amt,units:[[u,amt]]}
  for(const c of S.C){ const by={}; for(const u of c.units){ const r=RECIPE[u.t]; if(!r||!u.mcg) continue; for(const g in r){ const a=u.mcg*r[g]; (by[g]||(by[g]={c,g,amt:0,units:[]})).amt+=a; by[g].units.push([u,a]); } } spend.push(...Object.values(by)); }
  // 2. demand per supplier, then share out its capacity
  const dem={}; for(const x of spend){ const s=(x.c.sup||{})[x.g]; if(s&&s!=='pasar'&&s!=='kontrak') dem[s+'|'+x.g]=(dem[s+'|'+x.g]||0)+x.amt; }
  const cap={}; for(const key in dem){ const [vid,g]=key.split('|'), v=acct(vid); cap[key]=v&&!isOff(v)?supCap(v,g):0; }
  for(const c of S.C) c.chain={};
  for(const x of spend){
    const c=x.c, s=(c.sup||{})[x.g]||'pasar', rest=(c.supRest||{})[x.g]||'pasar', rt=pxRatio(x.g); let extra=0, matched=0, restCost=0, d=0, cp=0;
    const buy=(amt,how)=>amt*(how==='kontrak'?contractFee(c):rt-1);
    if(s==='kontrak'||s==='pasar') extra=buy(x.amt,s);
    else { const key=s+'|'+x.g; d=dem[key]; cp=cap[key]||0; const k=d>0?Math.min(1,cp/d):0; matched=x.amt*k;
      // The group supplier covers what it can; the rest is bought outside, at the market or under contract.
      const farm=GOODS[x.g].px!=='flat', v=acct(s); restCost=buy(x.amt-matched,rest); extra=-matched*(farm?FARM_DISC:MFG_DISC)+restCost;
      if(v&&matched>0){ const gain=matched*(farm?FARM_GAIN:MFG_GAIN), us=v.units.filter(u=>GOODS[x.g].src.includes(u.t)), tot=us.reduce((a,u)=>a+unitCap(u,x.g),0);
        v.cash+=gain; book(v,'rev',gain);
        for(const u of us){ const w=tot>0?unitCap(u,x.g)/tot:1/us.length; um(u).rev+=gain*w; const gs=u.gs||(u.gs={}), o=gs[x.g]||(gs[x.g]={}); o[c.id]=(o[c.id]||0)+matched*w; }
        v.chainSold=v.chainSold||{}; v.chainSold[x.g]=(v.chainSold[x.g]||0)+matched; } }
    extra=Math.round(extra); if(extra){ c.cash-=extra; book(c,'cogs',extra); for(const [u,a] of x.units) um(u).cost+=extra*a/x.amt; }
    c.chain[x.g]={spend:x.amt,sup:s,matched,extra,rt,rest,restCost:Math.round(restCost),dem:d,cap:cp};
  }
  // 3. market shares for next month's sales, and reset the month's counters
  for(const c of S.C) for(const u of c.units){ if(BIZ[u.t].kind==='retail'){ u.lmr=u.mrev||0; } if(BIZ[u.t].kind==='cycle'){ (u.hv||(u.hv=[])).push(u.hvm||0); if(u.hv.length>12) u.hv.shift(); u.hvm=0; } u.mcg=0; u.lgs=u.gs||{}; u.gs={}; }
  for(const c of S.C) for(const u of c.units) if(MKT[u.t]){ u.share=groupShare(u.t,u.reg); u.sat=satOf(u.share); }
  for(const c of S.C){ c.chainSoldL=c.chainSold||{}; c.chainSold={}; }
}

/* ---------- Kretek towns */
for(const n of ['Kab. Kudus','Kota Kediri','Kab. Kediri','Kota Malang','Kab. Malang','Kota Surabaya']){ const id=Object.keys(REG).find(k=>REG[k].n===n); if(id&&!REG[id].boost.includes('rokok')) REG[id].boost.push('rokok'); }

/* ---------- Screen */
function supLabel(c,s){ if(s==='pasar') return 'Pasar induk'; if(s==='kontrak') return 'Supply contract'; const v=acct(s); return v?(v===c?'This company':coName(v)):'—'; }
function chainPanel(c){
  const gs=goodsOf(c), sells=c.units.filter(u=>MKT[u.t]);
  const lastSpend=g=>(c.chain||{})[g];
  // How much of last month's need the group supplier covered, and where the rest came from.
  const covCell=L=>{ const k=L.spend>0?L.matched/L.spend:0, rl=REST_OPTS.find(o=>o[0]===L.rest)[1].toLowerCase();
    return `<span style="display:inline-flex;gap:8px;align-items:center"><span class="prog" style="width:70px"><i style="width:${Math.round(k*100)}%"></i></span><b>${pc(k,0)}</b> covered by the group</span>
      <div class="muted" style="font-size:.72rem">${rp(L.matched)} from the group${k<0.999?` · ${rp(L.spend-L.matched)} from ${rl}`:''}</div>
      ${k<0.999?`<div class="${k<0.5?'warn':'muted'}" style="font-size:.72rem">${L.cap>0?`Supplier makes about ${rp(L.cap)}/mo; group buyers asked ${rp(L.dem)}`:'Supplier had no output yet'}</div>`:''}`; };
  const goodsRows=gs.map(g=>{ const G=GOODS[g], L=lastSpend(g), cur=(c.sup||{})[g]||'pasar', rest=(c.supRest||{})[g]||'pasar', grp=cur!=='pasar'&&cur!=='kontrak', Lg=L&&L.sup===cur, rt=pxRatio(g), sups=suppliersOf(g);
    const share=c.units.filter(u=>RECIPE[u.t]&&RECIPE[u.t][g]).map(u=>RECIPE[u.t][g]); const avgSh=share.reduce((a,b)=>a+b,0)/share.length;
    const opts=[['pasar','Pasar induk · market price'],['kontrak',`Supply contract · 12-month average +${(3*(1-0.5*jobQ(c,'proc'))).toFixed(1).replace('.',',')}%`],...sups.map(v=>[v.id,`${v===c?'This company':coName(v)} · own ${v.units.filter(u=>G.src.includes(u.t)).map(u=>BIZ[u.t].n).filter((x,i,a)=>a.indexOf(x)===i).join(', ')} · up to ${rp(supCap(v,g))}/mo`])];
    if(cur!=='pasar'&&cur!=='kontrak'&&!sups.some(v=>v.id===cur)) opts.push([cur,`${supLabel(c,cur)} · no longer produces it`]);
    return `<tr><td><b>${esc(G.n)}</b><div class="muted" style="font-size:.75rem">${pc(avgSh,0)} of purchases${G.src.length?'':' · no group company can make this'}</div></td>
      <td class="n">${L?rp(L.spend):'—'}</td>
      <td class="n"><span class="${rt>1.03?'down':rt<0.97?'up':''}">${G.px==='flat'?'steady':(rt>=1?'+':'')+pc(rt-1,1)}</span></td>
      <td><select data-chg="sup" data-id="${c.id}" data-g="${g}" aria-label="Supplier for ${esc(G.n)}" style="width:100%;min-width:200px;max-width:300px">${opts.map(([k,l])=>`<option value="${k}" ${k===cur?'selected':''}>${esc(l)}</option>`).join('')}</select>
        ${grp?`<div style="margin-top:6px">${Lg?covCell(L):`<span class="muted" style="font-size:.75rem">Group cover shows after the 1st · supplier makes about ${rp(supCap(acct(cur)||{units:[]},g))}/mo</span>`}</div>
        <div style="margin-top:4px;font-size:.75rem" class="muted">Rest from <select data-chg="suprest" data-id="${c.id}" data-g="${g}" aria-label="Where to buy what the group cannot cover">${REST_OPTS.map(([k,l])=>`<option value="${k}" ${k===rest?'selected':''}>${l}</option>`).join('')}</select></div>`:''}</td>
      <td class="n">${L?`<span class="${L.extra>0?'down':L.extra<0?'up':''}">${L.extra>0?'+':L.extra<0?'−':''}${rp(Math.abs(L.extra))}</span>`:'—'}</td></tr>`; }).join('');
  const sold=Object.entries(c.chainSoldL||{}).filter(([,v])=>v>0);
  // What a unit sold to group companies last month, and to whom.
  const goodsFrom=t=>Object.keys(GOODS).filter(g=>GOODS[g].src.includes(t));
  const toGroup=u=>{ let s=0; const who={}; for(const g in u.lgs||{}) for(const id in u.lgs[g]){ s+=u.lgs[g][id]; who[id]=(who[id]||0)+u.lgs[g][id]; } return {s,who}; };
  const toCell=u=>{ const gf=goodsFrom(u.t); if(!gf.length) return '<span class="muted">No group business buys this</span>'; const T=toGroup(u);
    if(!T.s) return `<span class="muted">Nothing yet</span><div class="muted" style="font-size:.72rem">can supply ${esc(gf.map(g=>GOODS[g].n.toLowerCase()).join(', '))}</div>`;
    return `<b>${rp(T.s)}</b><div class="muted" style="font-size:.72rem">${Object.entries(T.who).sort((a,b)=>b[1]-a[1]).map(([id,v])=>`${esc(acct(id)?coName(acct(id)):'—')} ${rp(v)}`).join(' · ')}</div>`; };
  const ups=c.units.filter(u=>BIZ[u.t].kind==='cycle');
  const upRows=ups.map(u=>{ const b=BIZ[u.t], a=u.hv||[], out=(a.length?a.reduce((x,y)=>x+y,0)/a.length:0)*1.25, T=toGroup(u), k=out>0?Math.min(1,T.s/out):0;
    return `<tr><td><b>${esc(b.n)}</b><div class="muted" style="font-size:.75rem">${esc(REG[u.reg].n)} · ${esc(b.lv[u.lv].l)}</div></td>
      <td class="n">${a.length?rp(out):'<span class="muted">No harvest yet</span>'}</td>
      <td>${toCell(u)}${T.s&&out?`<div style="margin-top:3px;display:inline-flex;gap:8px;align-items:center"><span class="prog" style="width:70px"><i style="width:${Math.round(k*100)}%"></i></span>${pc(k,0)} of output</div>`:''}</td>
      <td>${pc(1-k,0)} <span class="muted">to traders at market price</span></td></tr>`; }).join('');
  const sellRows=sells.map(u=>{ const b=BIZ[u.t], mx=EXPMAX[u.t]||0, e=uExp(u), sh=u.share||0, ms=marketSize(u.t,u.reg,S.h);
    return `<tr><td><b>${esc(b.n)}</b><div class="muted" style="font-size:.75rem">${esc(REG[u.reg].n)} · ${esc(b.lv[u.lv].l)}</div></td>
      <td>${esc(mktName(u.t,u.reg))}<div class="muted" style="font-size:.75rem">about ${rp(ms)} a month</div></td>
      <td class="n"><span style="display:inline-flex;gap:8px;align-items:center"><span class="prog" style="width:70px"><i style="width:${Math.min(100,Math.round(sh*100/0.6))}%"></i></span>${sh<0.001?'<0,1%':pc(sh,1)}</span>${sh>0.3?`<div class="warn" style="font-size:.72rem">Crowded: sales ×${(u.sat||1).toFixed(2).replace('.',',')}</div>`:''}</td>
      <td>${goodsFrom(u.t).length?toCell(u):'<span class="muted">—</span>'}</td>
      <td>${mx?((c.level||0)<1?'<span class="muted">From Usaha Kecil</span>':`<select data-chg="uexp" data-id="${c.id}" data-u="${u.id}" aria-label="Export share">${[0,0.25,0.5,0.75,1].filter(x=>x<=mx+1e-9).map(x=>`<option value="${x}" ${Math.abs(x-e)<0.01?'selected':''}>${pc(x,0)} exported</option>`).join('')}${[0,0.25,0.5,0.75,1].some(x=>Math.abs(x-e)<0.01)?'':`<option selected value="${e}">${pc(e,0)} exported</option>`}</select>`):'<span class="muted">Home market only</span>'}</td></tr>`; }).join('');
  const k=dOf(S.h), y5=hOf(2005,0,3,0), exRow=sells.some(u=>EXPMAX[u.t])?`<p class="note">Export price now ${pc(usd(S.h)/usd(y5)*Math.pow(1.07,yfrac(S.h)-2005)/sidx(S.h),0)} of the home price level, world demand ×${worldF(S.h).toFixed(2).replace('.',',')}, shipping and paperwork ${pc(expCost(c),1)} of export sales${jobQ(c,'logi')?'':' (a logistics team cuts this)'}. A weak rupiah makes exporting pay; exports never crowd the home market.</p>`:'';
  return `<section class="panel"><div class="panel-h"><div><h3>Suppliers</h3><div class="note">Each good the company buys, what it spent last month, the market price against its 12-month average, and who supplies it; the last column is what the choice added to or saved on costs last month. A group supplier only covers what it produces; the rest is bought outside, at the market or under contract. Buying from your own farm skips the middlemen: you pay 8% under wholesale and the farm earns 12% more. Factories in the group sell to you at 5% off and earn 5% more.</div></div></div>
    <div class="panel-b">${gs.length?`<div class="tbl-wrap"><table><thead><tr><th>Good</th><th class="n">Spent</th><th class="n">Price vs year</th><th>Supplier and group cover</th><th class="n">Cost effect</th></tr></thead><tbody>${goodsRows}</tbody></table></div>`:'<p class="note">None of this company\'s businesses buy goods that can be sourced. Shops, restaurants and factories do.</p>'}
    ${sold.length?`<p class="note">Sold to group companies last month: ${sold.map(([g,v])=>`${esc(GOODS[g].n.toLowerCase())} ${rp(v)}`).join(', ')}.</p>`:''}</div></section>
  <section class="panel"><div class="panel-h"><div><h3>Markets</h3><div class="note">Shops and food sell to their regency, factories to their province, farms and mines to your own businesses first and traders after. Share is your whole group's home sales in that market last month. Past 30% of a market, extra sales come harder.</div></div></div>
    <div class="panel-b">${sells.length?`<div class="tbl-wrap"><table><thead><tr><th>Business</th><th>Market</th><th class="n">Group share</th><th>To group last month</th><th>Exports</th></tr></thead><tbody>${sellRows}</tbody></table></div>${exRow}`:''}
    ${ups.length?`<div class="eyebrow" style="margin-top:${sells.length?14:0}px">Farms, fisheries and mines</div><div class="tbl-wrap"><table><thead><tr><th>Business</th><th class="n">Output a month</th><th>To group last month</th><th>Rest of output</th></tr></thead><tbody>${upRows}</tbody></table></div>
      <p class="note">Output is the average of the last twelve harvests at wholesale value. What your own businesses buy is sold to them at 12% over farm-gate; the rest goes to traders at the market price.</p>`:''}
    ${!sells.length&&!ups.length?'<p class="note">No shops, restaurants, factories or farms in this company.</p>':''}</div></section>`;
}
CHG.sup=(d,el)=>{ const c=acct(d.id); (c.sup||(c.sup={}))[d.g]=el.value; logm(`${coName(c)} now buys ${GOODS[d.g].n.toLowerCase()} from ${supLabel(c,el.value)}.`); S.dirty=true; render(); };
CHG.uexp=(d,el)=>{ const c=acct(d.id), u=c.units.find(x=>x.id===d.u); u.exp=clamp(+el.value,0,EXPMAX[u.t]||0); logm(`${coName(c)} · ${BIZ[u.t].n} in ${REG[u.reg].n} now exports ${pc(u.exp,0)} of its output.`); S.dirty=true; render(); };

CHG.suprest=(d,el)=>{ const c=acct(d.id); (c.supRest||(c.supRest={}))[d.g]=el.value; logm(`${coName(c)} now buys the ${GOODS[d.g].n.toLowerCase()} its group supplier cannot cover from ${REST_OPTS.find(o=>o[0]===el.value)[1].toLowerCase()}.`); S.dirty=true; render(); };
