import { useState, useEffect, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const MN=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const brl=v=>(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dfmt=d=>d.toLocaleDateString('pt-BR');
const num=v=>parseFloat(v)||0;
const mk=()=>({fixo:6800,vari:245,das:91,net:249,ret:5000,extras:[],paid:{}});
const init=()=>({cfg:{teto:110000,lim:60000,pres:32,dDas:20,dNet:10,dTr:5,sim:''},m:Array.from({length:12},mk),anual:{}});
const KEY='mei2027';
function lastBiz(mi){let d=new Date(2027,mi+1,0);while(d.getDay()==0||d.getDay()==6)d.setDate(d.getDate()-1);return d}
function clampDay(mi,d){return new Date(2027,mi,Math.min(d,new Date(2027,mi+1,0).getDate()))}
const Inp=({v,on,w='w-24',t='number'})=><input type={t} value={v} onChange={e=>on(t=='number'?e.target.value:e.target.value)} className={`${w} border rounded px-1 py-0.5 text-right text-sm`}/>;
const Kpi=({l,v,sub,c='text-slate-800'})=><div className="bg-white rounded-xl shadow p-4"><div className="text-xs text-slate-500">{l}</div><div className={`text-xl font-bold ${c}`}>{v}</div>{sub&&<div className="text-xs text-slate-500">{sub}</div>}</div>;
const Bar=({p,c})=><div className="h-3 bg-slate-200 rounded-full overflow-hidden"><div className={`h-3 ${c}`} style={{width:Math.min(100,p)+'%'}}/></div>;
const native=Capacitor.isNativePlatform();
async function agendar(list){
 if(!native)return;
 try{
  let p=await LocalNotifications.checkPermissions();
  if(p.display!=='granted')p=await LocalNotifications.requestPermissions();
  if(p.display!=='granted')return;
  const pend=await LocalNotifications.getPending();
  if(pend.notifications.length)await LocalNotifications.cancel({notifications:pend.notifications});
  const now=Date.now(),out=[];let id=1;
  list.filter(t=>!t.p).forEach(t=>[0,3].forEach(b=>{
   const at=new Date(t.d.getFullYear(),t.d.getMonth(),t.d.getDate()-b,9,0,0);
   if(at.getTime()>now)out.push({id:id++,title:t.l+(t.i>=0?' · '+MN[t.i]:''),body:b?`Vence em ${b} dias (${dfmt(t.d)})`:`Vence hoje (${dfmt(t.d)})`,schedule:{at,allowWhileIdle:true}});
  }));
  if(out.length)await LocalNotifications.schedule({notifications:out});
 }catch(e){console.error(e)}
}
function App(){
 const [s,setS]=useState(()=>{try{const r=localStorage.getItem(KEY);if(r)return JSON.parse(r)}catch(e){}return init()});
 const [sel,setSel]=useState(0);
 const [x,setX]=useState({n:'',v:'',d:''});
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}},[s]);
 const {cfg}=s;
 const today=cfg.sim?new Date(cfg.sim+'T00:00:00'):(t=>new Date(t.getFullYear(),t.getMonth(),t.getDate()))(new Date());
 const upd=(fn)=>setS(p=>{const n=JSON.parse(JSON.stringify(p));fn(n);return n});
 const setM=(i,k,v)=>upd(n=>{n.m[i][k]=v});
 const setC=(k,v)=>upd(n=>{n.cfg[k]=v});
 const setPaid=(i,k,v)=>upd(n=>{if(k[0]=='x'){n.m[i].extras[+k.slice(1)].paid=v}else n.m[i].paid[k]=v});
 const items=i=>{const m=s.m[i];const r=[
  {k:'net',l:'Internet (NF no CNPJ)',d:clampDay(i,cfg.dNet),p:!!m.paid.net},
  {k:'das',l:'Guia DAS-MEI',d:clampDay(i,cfg.dDas),p:!!m.paid.das},
  {k:'tr',l:'Transferir lucro PJ → PF',d:cfg.dTr==0?lastBiz(i):clampDay(i,cfg.dTr),p:!!m.paid.tr}];
  m.extras.forEach((e,j)=>e.d&&r.push({k:'x'+j,l:e.n||'Conta avulsa',d:new Date(e.d+'T00:00:00'),p:!!e.paid}));return r};
 const all=useMemo(()=>{let a=[];for(let i=0;i<12;i++)items(i).forEach(t=>a.push({...t,i}));
  [['dasn','Declaração Anual MEI (DASN-SIMEI)'],['irpf','Declaração de IRPF']].forEach(([k,l])=>a.push({k,l,d:new Date(2027,4,31),p:!!s.anual[k],i:-1}));return a},[s,today.getTime()]);
 const sig=all.map(t=>t.i+t.k+t.d.getTime()+t.p).join('|');
 useEffect(()=>{const h=setTimeout(()=>agendar(all),1000);return()=>clearTimeout(h)},[sig]);
 const testar=async()=>{try{await LocalNotifications.requestPermissions();await LocalNotifications.schedule({notifications:[{id:99999,title:'Teste de lembrete',body:'Os lembretes estão funcionando.',schedule:{at:new Date(Date.now()+5000)}}]});alert('Teste agendado: aparece em 5 segundos. Saia do app para ver.')}catch(e){alert('Erro: '+e)}};
 const diff=d=>Math.round((d-today)/864e5);
 const st=t=>{if(t.p)return 'ok';const n=diff(t.d);return n<0?'red':n<=5?'amb':'ok'};
 const alerts=all.filter(t=>!t.p&&diff(t.d)<=5).sort((a,b)=>a.d-b.d);
 const mark=t=>t.i<0?upd(n=>{n.anual[t.k]=true}):setPaid(t.i,t.k,true);
 const calc=m=>{const fat=num(m.fixo)+num(m.vari);const des=num(m.das)+num(m.net)+m.extras.reduce((a,e)=>a+num(e.v),0);const luc=fat-des;return{fat,des,luc,ret:num(m.ret),sobra:luc-num(m.ret)}};
 const rows=s.m.map(calc);
 const T=rows.reduce((a,r)=>({fat:a.fat+r.fat,des:a.des+r.des,luc:a.luc+r.luc,ret:a.ret+r.ret,sobra:a.sobra+r.sobra}),{fat:0,des:0,luc:0,ret:0,sobra:0});
 const isenta=Math.min(T.fat*cfg.pres/100,T.ret), trib=Math.max(0,T.ret-isenta);
 const pT=T.fat/cfg.teto*100, pI=trib/cfg.lim*100, devido=trib<=cfg.lim;
 const maxB=Math.max(1,...rows.map(r=>r.des+r.ret+Math.max(0,r.sobra)));
 const down=(n,c,t)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([c],{type:t}));a.download=n;a.click()};
 const csv=()=>down('mei-2027.csv','Mês;Fat. Fixo;Fat. Variável;Fat. Total;Despesas;Lucro Líquido;Retirada PF;Sobra PJ\n'+rows.map((r,i)=>[MN[i],s.m[i].fixo,s.m[i].vari,r.fat,r.des,r.luc,r.ret,r.sobra].join(';')).join('\n'),'text/csv');
 const imp=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{setS(JSON.parse(t))}catch(_){alert('Arquivo inválido')}})};
 const cp=v=>{try{navigator.clipboard.writeText(v.toFixed(2).replace('.',','))}catch(e){}};
 const col={red:'bg-red-50 border-red-400 text-red-800',amb:'bg-amber-50 border-amber-400 text-amber-800',ok:'bg-emerald-50 border-emerald-400 text-emerald-800'};
 const label=t=>{const n=diff(t.d);return t.p?'Pago':n<0?'ATRASADO':n==0?'Vence hoje':`Vence em ${n} dia${n>1?'s':''}`};
 const tc=pT>=95?'bg-red-500':pT>=80?'bg-amber-500':'bg-emerald-500';
 const mi=sel,its=items(mi);
 return <div className="max-w-6xl mx-auto p-3 space-y-4">
  <header className="bg-blue-950 text-white rounded-xl p-4 flex flex-wrap gap-3 justify-between items-center">
   <div><h1 className="text-xl font-bold">Controle MEI 2027</h1><p className="text-xs text-blue-200">Hoje no sistema: {dfmt(today)}</p></div>
   <label className="text-xs">Simular data <input type="date" value={cfg.sim} onChange={e=>setC('sim',e.target.value)} className="text-slate-800 rounded px-1 ml-1"/></label>
  </header>

  <section>
   <h2 className="font-bold text-blue-950 mb-2">Central de Alertas {alerts.length>0&&<span className="text-xs bg-red-600 text-white rounded-full px-2">{alerts.length}</span>}</h2>
   {alerts.length==0?<div className={`border-l-4 rounded p-3 ${col.ok}`}>Nenhum vencimento pendente nos próximos 5 dias. 🎉</div>:
   <div className="grid gap-2 md:grid-cols-2">{alerts.map(t=><div key={t.i+t.k} className={`border-l-4 rounded p-3 flex justify-between items-center gap-2 ${col[st(t)]}`}>
    <div><div className="font-semibold text-sm">{t.l}{t.i>=0&&` · ${MN[t.i]}`}</div><div className="text-xs">{dfmt(t.d)} — <b>{label(t)}</b> {st(t)=='red'&&<span className="bg-red-600 text-white rounded px-1">ATRASADO</span>}</div></div>
    <button onClick={()=>mark(t)} className="bg-blue-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap">Marcar como Pago</button></div>)}</div>}
  </section>

  <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
   <Kpi l="Faturamento acumulado" v={brl(T.fat)} sub={`${pT.toFixed(1)}% do teto ${brl(cfg.teto)}`} c={pT>=95?'text-red-600':pT>=80?'text-amber-600':'text-emerald-600'}/>
   <Kpi l="Caixa retido na PJ" v={brl(T.sobra)} c="text-blue-900"/>
   <Kpi l="Transferido para PF" v={brl(T.ret)}/>
   <Kpi l="IRPF" v={devido?'Isento':'Há imposto'} sub={`Isenta ${brl(isenta)} · Tributável ${brl(trib)}`} c={devido?'text-emerald-600':'text-red-600'}/>
  </section>
  <section className="bg-white rounded-xl shadow p-4 space-y-3">
   <div><div className="text-sm flex justify-between"><span>Teto anual do MEI</span><span>{pT.toFixed(1)}%</span></div><Bar p={pT} c={tc}/>{pT>=80&&<p className={`text-xs mt-1 ${pT>=95?'text-red-600':'text-amber-600'}`}>⚠ Faturamento atingiu {pT>=95?'95%':'80%'} do teto.</p>}</div>
   <div><div className="text-sm flex justify-between"><span>Parcela tributável vs. limite de isenção ({brl(cfg.lim)})</span><span>faltam {brl(Math.max(0,cfg.lim-trib))}</span></div><Bar p={pI} c={devido?'bg-emerald-500':'bg-red-500'}/></div>
  </section>

  <section className="bg-white rounded-xl shadow p-4">
   <h2 className="font-bold text-blue-950 mb-2">Mês a mês</h2>
   <div className="flex items-end gap-1 h-32">{rows.map((r,i)=><div key={i} className="flex-1 flex flex-col justify-end h-full cursor-pointer" onClick={()=>setSel(i)} title={MN[i]}>
    <div className="bg-emerald-500" style={{height:Math.max(0,r.sobra)/maxB*100+'%'}}/><div className="bg-blue-800" style={{height:r.ret/maxB*100+'%'}}/><div className="bg-amber-400" style={{height:r.des/maxB*100+'%'}}/><div className={`text-[10px] text-center ${i==sel?'font-bold':''}`}>{MN[i].slice(0,3)}</div></div>)}</div>
   <div className="text-xs flex gap-3 mt-1"><span><i className="inline-block w-2 h-2 bg-amber-400"/> Despesas PJ</span><span><i className="inline-block w-2 h-2 bg-blue-800"/> Retirada PF</span><span><i className="inline-block w-2 h-2 bg-emerald-500"/> Sobra PJ</span></div>
  </section>

  <section className="bg-white rounded-xl shadow p-4 overflow-x-auto">
   <h2 className="font-bold text-blue-950 mb-2">Tabela de controle</h2>
   <table className="text-sm w-full min-w-[900px]"><thead className="text-xs text-slate-500"><tr>{['Mês','Fat. fixo','Fat. variável','Fat. total','Despesas','Lucro líquido','Retirada PF','Sobra PJ','Pagos'].map(h=><th key={h} className="text-right first:text-left p-1">{h}</th>)}</tr></thead><tbody>
   {s.m.map((m,i)=>{const r=rows[i],it=items(i),pg=it.filter(t=>t.p).length;return <tr key={i} className={`border-t ${i==sel?'bg-blue-50':''}`}>
    <td className="p-1"><button onClick={()=>setSel(i)} className="font-medium text-blue-900">{MN[i]}</button></td>
    <td className="p-1 text-right"><Inp v={m.fixo} on={v=>setM(i,'fixo',v)}/></td><td className="p-1 text-right"><Inp v={m.vari} on={v=>setM(i,'vari',v)}/></td>
    <td className="p-1 text-right">{brl(r.fat)}</td><td className="p-1 text-right">{brl(r.des)}</td><td className="p-1 text-right">{brl(r.luc)}</td>
    <td className="p-1 text-right"><Inp v={m.ret} on={v=>setM(i,'ret',v)}/></td><td className={`p-1 text-right ${r.sobra<0?'text-red-600':'text-emerald-700'}`}>{brl(r.sobra)}</td>
    <td className="p-1 text-right"><span className={`rounded px-1 ${it.some(t=>st(t)=='red')?'bg-red-100 text-red-700':pg==it.length?'bg-emerald-100 text-emerald-700':'bg-slate-100'}`}>{pg}/{it.length}</span></td></tr>})}
   <tr className="border-t-2 font-bold"><td className="p-1">Total</td><td/><td/><td className="text-right p-1">{brl(T.fat)}</td><td className="text-right p-1">{brl(T.des)}</td><td className="text-right p-1">{brl(T.luc)}</td><td className="text-right p-1">{brl(T.ret)}</td><td className="text-right p-1">{brl(T.sobra)}</td><td/></tr></tbody></table>
  </section>

  <section className="bg-white rounded-xl shadow p-4">
   <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="font-bold text-blue-950">Checklist de {MN[mi]}</h2>
    <select value={mi} onChange={e=>setSel(+e.target.value)} className="border rounded text-sm">{MN.map((n,i)=><option key={i} value={i}>{n}</option>)}</select></div>
   <label className="flex items-center gap-2 text-sm mb-2"><input type="checkbox" checked={!!s.m[mi].paid.nf} onChange={e=>setPaid(mi,'nf',e.target.checked)}/>Emitir NF de serviços</label>
   {its.map(t=><div key={t.k} className={`flex items-center gap-2 border-l-4 rounded p-2 mb-1 text-sm ${col[st(t)]}`}>
    <input type="checkbox" checked={t.p} onChange={e=>setPaid(mi,t.k,e.target.checked)}/><span className="flex-1">{t.l} — {dfmt(t.d)}</span><b className="text-xs">{label(t)}</b></div>)}
   <div className="grid grid-cols-3 gap-2 text-xs mt-3">
    <label>Dia internet<Inp w="w-full" v={cfg.dNet} on={v=>setC('dNet',num(v))}/></label><label>Dia DAS<Inp w="w-full" v={cfg.dDas} on={v=>setC('dDas',num(v))}/></label><label>Dia transf. (0 = últ. dia útil)<Inp w="w-full" v={cfg.dTr} on={v=>setC('dTr',num(v))}/></label></div>
   <div className="flex flex-wrap gap-2 mt-3 text-sm items-center"><b>Despesa avulsa:</b>
    <input placeholder="Descrição" value={x.n} onChange={e=>setX({...x,n:e.target.value})} className="border rounded px-1 w-32"/>
    <input placeholder="Valor" type="number" value={x.v} onChange={e=>setX({...x,v:e.target.value})} className="border rounded px-1 w-24"/>
    <input type="date" value={x.d} onChange={e=>setX({...x,d:e.target.value})} className="border rounded px-1"/>
    <button className="bg-emerald-600 text-white rounded px-2" onClick={()=>{if(!x.n&&!x.v)return;upd(n=>{n.m[mi].extras.push({n:x.n,v:num(x.v),d:x.d,paid:false})});setX({n:'',v:'',d:''})}}>Adicionar</button></div>
   {s.m[mi].extras.map((e,j)=><div key={j} className="text-xs text-slate-600 mt-1">• {e.n} — {brl(e.v)} <button className="text-red-600 ml-1" onClick={()=>upd(n=>{n.m[mi].extras.splice(j,1)})}>remover</button></div>)}
  </section>

  <section className="bg-white rounded-xl shadow p-4">
   <h2 className="font-bold text-blue-950 mb-2">Lembretes anuais</h2>
   {all.filter(t=>t.i<0).map(t=><label key={t.k} className={`flex items-center gap-2 border-l-4 rounded p-2 mb-1 text-sm ${col[st(t)]}`}><input type="checkbox" checked={t.p} onChange={e=>upd(n=>{n.anual[t.k]=e.target.checked})}/>{t.l} — até {dfmt(t.d)} <b className="ml-auto text-xs">{label(t)}</b></label>)}
  </section>

  <section className="bg-white rounded-xl shadow p-4">
   <h2 className="font-bold text-blue-950 mb-2">Relatório para o IRPF</h2>
   {[['Rendimentos Isentos e Não Tributáveis (código 13)',isenta],['Rendimentos Tributáveis Recebidos de Pessoa Jurídica',trib]].map(([l,v])=><div key={l} className="flex justify-between items-center border-b py-2 text-sm gap-2"><span>{l}</span><span className="font-bold whitespace-nowrap">{brl(v)} <button onClick={()=>cp(v)} className="ml-2 text-xs bg-blue-900 text-white rounded px-2 py-0.5">Copiar</button></span></div>)}
   <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
    <label>Presunção %<Inp w="w-16" v={cfg.pres} on={v=>setC('pres',num(v))}/></label><label>Teto MEI<Inp w="w-24" v={cfg.teto} on={v=>setC('teto',num(v))}/></label><label>Limite isenção<Inp w="w-24" v={cfg.lim} on={v=>setC('lim',num(v))}/></label></div>
   <p className="text-xs text-slate-500 mt-2">Parâmetros fiscais seguem o seu roteiro e são editáveis acima. Confirme limites e regras com um contador antes de declarar.</p>
  </section>

  <footer className="flex flex-wrap gap-2 pb-6">
   <button className="bg-blue-900 text-white rounded px-3 py-1 text-sm" onClick={()=>down('mei-2027-backup.json',JSON.stringify(s),'application/json')}>Exportar JSON</button>
   <label className="bg-slate-200 rounded px-3 py-1 text-sm cursor-pointer">Importar JSON<input type="file" accept=".json" className="hidden" onChange={imp}/></label>
   <button className="bg-emerald-600 text-white rounded px-3 py-1 text-sm" onClick={csv}>Exportar CSV</button>
   {native&&<button className="bg-slate-200 rounded px-3 py-1 text-sm" onClick={testar}>Testar lembrete</button>}
   <button className="text-red-600 text-sm ml-auto" onClick={()=>{if(confirm('Restaurar dados iniciais?'))setS(init())}}>Restaurar padrão</button>
  </footer>
 </div>;
}

export default App;
