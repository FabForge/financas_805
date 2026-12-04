// Finanças da Casa — app de controle financeiro de Fabiano e Mayara
{
const SUPA_URL='https://kxroxallbndfwontabqa.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt4cm94YWxsYm5kZndvbnRhYnFhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDM5OTMsImV4cCI6MjExMTkxOTk5M30._EeZ76JD1ZsWUV28mQAAGrjxWd9UvbbEBQkktjwSsCE';
const sb=window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{persistSession:true,autoRefreshToken:true}});

const NOMES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const GRUPOS=['Reserva','Renda fixa','Ações','Cripto','Outros'];
const INICIO={a:2026,m:12};
const $=id=>document.getElementById(id);
const brl=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const brl2=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=s=>parseFloat(String(s||'').replace(/\./g,'').replace(',','.'))||0;
const fmtIn=v=>Number(v||0).toFixed(2).replace('.',',');
const sumv=a=>a.reduce((s,x)=>s+Number(x.valor||x.saldo||0),0);
const dim=(a,m)=>new Date(a,m,0).getDate();
const pad=n=>String(n).padStart(2,'0');
const k=x=>x.a+'-'+x.m;
const cmp=(a,b)=>(a.a-b.a)*12+(a.m-b.m);
const ant=x=>x.m===1?{a:x.a-1,m:12}:{a:x.a,m:x.m-1};
const prox=x=>x.m===12?{a:x.a+1,m:1}:{a:x.a,m:x.m+1};
const nomeMes=x=>NOMES[x.m-1].toLowerCase();

const agora=new Date();
let hoje={a:agora.getFullYear(),m:agora.getMonth()+1,d:agora.getDate()};
let cur=cmp(hoje,INICIO)<0?{...INICIO}:{a:hoje.a,m:hoje.m};
let tab='inicio',diaSel=1,eu='',C=null,D=null,tema='auto';
try{tema=localStorage.getItem('fc-tema')||'auto'}catch(e){}
function aplicaTema(){if(tema==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',tema)}
aplicaTema();

const view=$('view'),sheet=$('sheet');
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2800)}
async function q(p){const{data,error}=await p;if(error){toast('Não foi possível salvar: '+error.message);throw error}return data}

const ehHoje=()=>cmp(cur,hoje)===0, ehPassado=()=>cmp(cur,hoje)<0;
const stOf=x=>x.pago?'pago':(ehPassado()||(ehHoje()&&x.dia&&x.dia<hoje.d))?'atr':'pend';
const stTxt={pago:'Pago',pend:'Pendente',atr:'Atrasado'};
const dt=d=>pad(d)+'/'+pad(cur.m);
const catNome=id=>(C.catsTodas.find(c=>c.id===id)||{}).nome||'—';
const ativoNome=id=>(C.ativosTodos.find(c=>c.id===id)||{}).nome||'—';

// ---------- carga de dados ----------
async function carregaCadastro(){
 const [cats,rec,ct,lem,at,ms]=await Promise.all([
  q(sb.from('categorias').select('*').order('ordem').order('id')),
  q(sb.from('molde_receitas').select('*').eq('ativo',true).order('ordem').order('id')),
  q(sb.from('molde_contas').select('*').eq('ativo',true).order('ordem').order('id')),
  q(sb.from('molde_lembretes').select('*').eq('ativo',true).order('dia')),
  q(sb.from('ativos').select('*').order('ordem').order('id')),
  q(sb.from('meses').select('ano,mes'))]);
 C={catsTodas:cats,cats:cats.filter(c=>c.ativo),rec,fixas:ct.filter(x=>x.tipo==='fixa'),cartoes:ct.filter(x=>x.tipo==='cartao'),lem,ativosTodos:at,ativos:at.filter(a=>a.ativo),meses:new Set(ms.map(x=>x.ano+'-'+x.mes))};
}
async function carregaMes(){
 if(!C.meses.has(k(cur))){D=null;return}
 const f=(t,...o)=>{let r=sb.from(t).select('*').eq('ano',cur.a).eq('mes',cur.m);o.forEach(c=>r=r.order(c));return q(r)};
 const p=ant(cur);
 const [rec,ct,g,ap,lem,gAnt]=await Promise.all([f('mes_receitas','id'),f('mes_contas','dia','id'),f('gastos','dia','id'),f('aportes','dia','id'),f('mes_lembretes','dia','id'),
  C.meses.has(k(p))?q(sb.from('gastos').select('categoria_id,valor').eq('ano',p.a).eq('mes',p.m)):Promise.resolve(null)]);
 D={rec,fixas:ct.filter(x=>x.tipo==='fixa'),cartoes:ct.filter(x=>x.tipo==='cartao'),gastos:g,aportes:ap,lem,gAnt};
}
async function recarrega(){await carregaCadastro();await carregaMes();render()}
let tRe=null;const recarregaLogo=()=>{clearTimeout(tRe);tRe=setTimeout(()=>{if(!sheet.innerHTML)recarrega().catch(()=>{})},500)};

async function garanteMeses(){
 if(cmp(hoje,INICIO)<0)return;
 // abre, em ordem, todo mês que falta entre o início do controle e hoje
 let m={...INICIO};
 const novos=[];
 while(cmp(m,hoje)<=0){if(!C.meses.has(k(m))){await q(sb.rpc('abrir_mes',{p_ano:m.a,p_mes:m.m}));C.meses.add(k(m));novos.push(m)}m=prox(m)}
 if(novos.length)toast(NOMES[novos[novos.length-1].m-1]+' aberto a partir do cadastro');
}

// ---------- telas ----------
const gastoCat=id=>D.gastos.filter(g=>g.categoria_id===id).reduce((s,g)=>s+Number(g.valor),0);
const refCat=id=>D.gAnt?D.gAnt.filter(g=>g.categoria_id===id).reduce((s,g)=>s+Number(g.valor),0):null;
const difTag=x=>Math.abs(Number(x.valor)-Number(x.previsto))>.009?`<span class="dif"> · previsto ${brl2(x.previsto)}</span>`:'';

function resumo(){const ab=[...D.fixas,...D.cartoes].filter(x=>!x.pago),fp=sumv(ab);
 return `<div class="res"><div><small>Despesas do mês</small><b>${brl(sumv(D.fixas)+sumv(D.cartoes)+sumv(D.gastos))}</b><span>contas, faturas e gastos</span></div><div><small>Falta pagar</small><b style="color:var(${fp?'--amber':'--green'})">${brl(fp)}</b><span>${ab.length?ab.length+(ab.length===1?' conta em aberto':' contas em aberto'):'tudo pago'}</span></div></div>`}

function comparacao(lim){
 const cats=C.catsTodas;
 if(!D.gAnt){const cs=cats.map(c=>({n:c.nome,g:gastoCat(c.id)})).filter(c=>c.g).sort((a,b)=>b.g-a.g).slice(0,lim||99);
  return `<p class="lead" style="margin:0 0 4px">Primeiro mês com o app. Os gastos de ${nomeMes(cur)} viram a referência de ${nomeMes(prox(cur))}.</p>`+(cs.length?cs.map(c=>`<div class="row"><div class="t">${esc(c.n)}</div><span class="v">${brl2(c.g)}</span></div>`).join(''):'')}
 const pm=nomeMes(ant(cur)),fechado=ehPassado();
 const cs=cats.map(c=>({n:c.nome,g:gastoCat(c.id),r:refCat(c.id)})).filter(c=>c.g||c.r).sort((a,b)=>(b.r?b.g/b.r:9)-(a.r?a.g/a.r:9)||b.r-a.r).slice(0,lim||99);
 if(!cs.length)return `<p class="lead" style="margin:0">Nenhum gasto em ${pm} nem neste mês.</p>`;
 return cs.map(c=>{const p=c.r?c.g/c.r:(c.g?2:0),over=c.g>c.r,col=over?'--red':(!fechado&&p>.8)?'--amber':'--green';
  const txt=over?'Gastou '+brl(c.g-c.r)+' a mais que em '+pm:fechado?'Economizou '+brl(c.r-c.g)+' em relação a '+pm:'Faltam '+brl(c.r-c.g)+' para igualar '+pm;
  return `<div class="meta"><div class="top"><span>${esc(c.n)}</span><span class="v">${brl(c.g)} <span style="color:var(--mute);font-weight:400">/ ${brl(c.r)} em ${pm}</span></span></div><div class="track"><span style="width:${Math.min(p,1)*100}%;background:var(${col})"></span></div><small style="color:var(${col});font-size:13px">${txt}</small></div>`}).join('');
}

function inicio(){
 const rec=sumv(D.rec),fx=sumv(D.fixas),ct=sumv(D.cartoes),va=sumv(D.gastos),inv=sumv(D.aportes),livre=rec-fx-ct-inv-va;
 const parts=[['Fixas',fx,'--c1'],['Cartões',ct,'--c3'],['Investimento',inv,'--c4'],['Gastos do mês',va,'--c2'],['Livre',Math.max(livre,0),'--green']];
 const contas=[...D.fixas,...D.cartoes.map(x=>({...x,descricao:'Fatura '+x.descricao}))];
 const atr=contas.filter(x=>stOf(x)==='atr');
 const estouro=C.catsTodas.filter(c=>{const r=refCat(c.id);return r!==null&&gastoCat(c.id)>r});
 const resto=dim(cur.a,cur.m)-hoje.d+1;
 const rotulo=ehHoje()?'Ainda livre para gastar em '+nomeMes(cur):ehPassado()?'Sobrou em '+nomeMes(cur):'Previsto para sobrar em '+nomeMes(cur);
 let lista;
 if(ehPassado()){const ab=contas.filter(x=>!x.pago);lista=`<h2>Ficou em aberto</h2>${ab.length?ab.map(x=>`<div class="row"><div class="t">${esc(x.descricao)}<small>venceu dia ${x.dia||'—'}</small></div><span class="v">${brl2(x.valor)}</span></div>`).join(''):'<p class="lead">Todas as contas do mês foram pagas.</p>'}`}
 else{const de=ehHoje()?hoje.d:1;const p=[...contas.filter(x=>!x.pago).map(x=>({...x,kk:x.tipo==='fixa'?'conta':'fatura'})),...D.lem.filter(l=>!l.feito).map(l=>({...l,kk:'lembrete'}))].filter(x=>x.dia&&x.dia>=de&&x.dia<=de+7).sort((a,b)=>a.dia-b.dia);
  lista=`<h2>${ehHoje()?'Próximos 7 dias':'Primeira semana'}</h2>${p.length?p.map(x=>`<div class="row"><div class="t">${esc(x.descricao)}<small>dia ${x.dia} · ${x.kk}</small></div><span class="v">${Number(x.valor)?brl2(x.valor):''}</span></div>`).join(''):'<p class="lead">Nada vencendo nesses dias.</p>'}`}
 const incompleto=[...D.fixas,...D.cartoes].filter(x=>!Number(x.valor)||!x.dia).length;
 return `${incompleto?`<div class="aviso">${incompleto} ${incompleto===1?'conta está':'contas estão'} sem valor ou vencimento neste mês. Toque nelas em Contas para completar.</div>`:''}
 <p class="lead">${rotulo}</p>
 <h1 style="color:${livre<0?'var(--red)':'var(--ink)'}">${brl(livre)}</h1>
 <p style="margin:2px 0 0;color:var(--mute);font-size:15px">de ${brl(rec)} de receita${ehHoje()&&livre>0?' · '+brl(livre/resto)+' por dia até o fim do mês':''}</p>
 <div class="bar" role="img" aria-label="Divisão da receita do mês">${parts.map(p=>p[1]>0?`<span style="flex:${p[1]};background:var(${p[2]})"></span>`:'').join('')||'<span style="flex:1;background:var(--soft)"></span>'}</div>
 <ul class="leg">${parts.map(p=>`<li><i style="background:var(${p[2]})"></i>${p[0]}<b>${brl(p[1])}</b></li>`).join('')}</ul>
 ${resumo()}
 ${atr.map(a=>`<div class="alert"><b>●</b><span><strong>${esc(a.descricao)}</strong> venceu dia ${a.dia} e não foi paga · ${brl2(a.valor)}</span></div>`).join('')}
 ${estouro.map(c=>`<div class="alert"><b>▲</b><span><strong>${esc(c.nome)}</strong> já passou de ${nomeMes(ant(cur))}: ${brl(gastoCat(c.id))} contra ${brl(refCat(c.id))}</span></div>`).join('')}
 ${lista}
 <h2>${D.gAnt?'Comparado a '+nomeMes(ant(cur)):'Gastos por categoria'}</h2>${comparacao(5)}
 ${D.gastos.length?`<h2>Últimos lançamentos</h2>${D.gastos.slice(-5).reverse().map(linhaGasto).join('')}`:'<p class="note">Nenhum gasto variável lançado ainda neste mês. Use o botão + para lançar.</p>'}`;
}
const linhaGasto=g=>`<div class="row" data-gasto="${g.id}" style="cursor:pointer"><div class="t">${esc(g.descricao)}<small>${dt(g.dia)} · ${esc(catNome(g.categoria_id))} · ${esc(g.lancado_por)}</small></div><span class="v">${brl2(g.valor)}</span></div>`;
function listaConta(arr){
 return arr.map(x=>{const s=stOf(x);return `<div class="row" data-ed="${x.id}"><div class="t">${esc(x.descricao)}<small>${x.dia?'vence dia '+x.dia:'sem vencimento'}${difTag(x)||(x.origem==='mes_anterior'?' · pago em '+nomeMes(ant(cur)):'')}</small></div><span class="v">${brl2(x.valor)}</span><button class="chip ${s}" data-st="${x.id}">${stTxt[s]}</button></div>`}).join('')||'<p class="lead">Nenhuma cadastrada. Inclua em Mais → Cadastro.</p>';
}
function contas(){
 return `${resumo()}<p class="lead" style="margin-top:14px">Toque no status para marcar como pago. Toque na conta para corrigir o valor deste mês.</p>
 <div class="pt" style="margin-top:28px"><h2 style="margin:0">Receitas</h2><button class="ghost" data-novarec>+ Receita</button></div>
 ${D.rec.map(r=>`<div class="row" data-rec="${r.id}" style="cursor:pointer"><div class="t">${esc(r.descricao)}${avulsa(r)?'<small>só neste mês</small>':difTag(r)?`<small>${difTag(r)}</small>`:''}</div><span class="v">${brl2(r.valor)}</span></div>`).join('')}
 <div class="pt" style="padding-top:10px"><span>Total</span><span class="v">${brl2(sumv(D.rec))}</span></div>
 <h2>Contas fixas</h2>${listaConta(D.fixas)}
 <h2>Cartões de crédito</h2>${listaConta(D.cartoes)}
 <div class="pt" style="margin-top:28px"><h2 style="margin:0">Investimentos do mês</h2><button class="ghost" data-aporte>+ Aporte</button></div>
 ${D.aportes.length?D.aportes.map(x=>`<div class="row" data-ap="${x.id}" style="cursor:pointer"><div class="t">${esc(ativoNome(x.ativo_id))}<small>${dt(x.dia)} · ${esc(x.lancado_por)}</small></div><span class="v">${brl2(x.valor)}</span></div>`).join('')+`<div class="pt" style="padding-top:10px"><span>Total aportado</span><span class="v">${brl2(sumv(D.aportes))}</span></div>`:'<p class="lead">Nenhum aporte neste mês.</p>'}
 <h2>Gastos variáveis</h2>${D.gastos.length?[...D.gastos].reverse().map(linhaGasto).join(''):'<p class="lead">Nenhum gasto lançado ainda.</p>'}`;
}
function eventosDia(d){
 const ev=[],cor=s=>s==='pago'?'--green':s==='atr'?'--red':'--amber';
 D.fixas.forEach(x=>x.dia===d&&ev.push({d:x.descricao,v:x.valor,tipo:'Conta fixa',cor:cor(stOf(x)),st:stTxt[stOf(x)]}));
 D.cartoes.forEach(x=>x.dia===d&&ev.push({d:'Fatura '+x.descricao,v:x.valor,tipo:'Cartão',cor:cor(stOf(x)),st:stTxt[stOf(x)]}));
 D.lem.forEach(l=>l.dia===d&&ev.push({d:l.descricao,v:l.valor,tipo:'Lembrete'+(l.repeticao!=='nao'?' · '+l.repeticao:''),cor:l.feito?'--green':'--c2',lem:l.id,feito:l.feito}));
 return ev;
}
function agenda(){
 const n=dim(cur.a,cur.m),ini=new Date(cur.a,cur.m-1,1).getDay();if(diaSel>n)diaSel=n;
 let cells=['D','S','T','Q','Q','S','S'].map(x=>`<div class="dow">${x}</div>`).join('')+'<div></div>'.repeat(ini);
 for(let d=1;d<=n;d++){const ev=eventosDia(d);cells+=`<button data-dia="${d}" class="${ehHoje()&&d===hoje.d?'hoje':''}" aria-pressed="${d===diaSel}">${d}<span class="dots">${ev.slice(0,3).map(e=>`<i style="background:var(${e.cor})"></i>`).join('')}</span></button>`}
 const ev=eventosDia(diaSel);
 return `<h2 style="margin-top:18px">Agenda de ${nomeMes(cur)}</h2><div class="cal">${cells}</div>
 <div class="pt" style="margin-top:22px"><h2 style="margin:0">Dia ${diaSel}</h2><button class="ghost" id="novoLem">+ Lembrete</button></div>
 ${ev.length?ev.map(e=>`<div class="row"${e.lem!=null?` data-lemed="${e.lem}" style="cursor:pointer"`:''}><i style="width:10px;height:10px;border-radius:50%;background:var(${e.cor});flex:none"></i><div class="t" style="${e.feito?'text-decoration:line-through;color:var(--mute)':''}">${esc(e.d)}<small>${e.tipo}${e.st?' · '+e.st:''}</small></div><span class="v">${Number(e.v)?brl2(e.v):''}</span>${e.lem!=null?`<button class="chip ${e.feito?'pago':'pend'}" data-lem="${e.lem}">${e.feito?'Feito':'A fazer'}</button>`:''}</div>`).join(''):'<p class="lead">Nada marcado neste dia.</p>'}
 <p class="note">Vencimentos das contas e faturas entram sozinhos. Lembretes mensais e anuais são recriados a cada mês novo.</p>`;
}
function futuro(){
 const nome=NOMES[cur.m-1],lem=C.lem.filter(l=>l.repeticao==='mensal'||l.mes===cur.m);
 const incompletas=[...C.fixas,...C.cartoes].filter(x=>!Number(x.valor)||!x.dia);
 const antecipar=cmp(cur,INICIO)===0&&cmp(hoje,INICIO)<0;
 return `<div class="virada"><h2 style="margin:0">${nome} ainda não começou</h2>
 <p style="margin:10px 0 0">No dia 1º o app abre o mês sozinho, a partir do cadastro. Ele vai criar:</p>
 <ol><li>${C.fixas.length} contas fixas e ${C.cartoes.length} ${C.cartoes.length===1?'fatura':'faturas'} de cartão, todas pendentes</li><li>${C.rec.length} receitas</li><li>${lem.length} ${lem.length===1?'lembrete recorrente':'lembretes recorrentes'}</li></ol>
 <p style="margin:12px 0 0;color:var(--mute);font-size:15px">O valor previsto de cada conta vem do que foi pago no mês anterior; quando não houver, vem do cadastro.</p>
 ${incompletas.length?`<div class="aviso">Antes disso, complete o cadastro em Mais: ${incompletas.length} ${incompletas.length===1?'conta está':'contas estão'} sem valor ou dia de vencimento (${incompletas.map(x=>esc(x.descricao)).join(', ')}).</div>`:''}
 ${antecipar?`<button class="go" id="abrirJa">Abrir ${nome.toLowerCase()} agora</button><p class="note" style="margin-top:8px">Use se quiserem começar a lançar antes do dia 1º.</p>`:''}</div>`;
}
function mais(){
 const tot=sumv(C.ativos.map(a=>({valor:a.saldo}))),cores=['--c1','--c2','--c3','--c4','--green'];
 const porG=g=>C.ativos.filter(a=>a.grupo===g).reduce((s,a)=>s+Number(a.saldo),0);
 return `${D?`<h2 style="margin-top:18px">${D.gAnt?'Categorias comparadas a '+nomeMes(ant(cur)):'Gastos por categoria'}</h2>${comparacao()}`:''}
 <div class="pt" style="margin-top:28px"><h2 style="margin:0">Patrimônio</h2><span style="display:flex;gap:6px"><button class="ghost" data-aporte>+ Aporte</button><button class="ghost" data-ativo="0">+ Ativo</button></span></div>
 <div class="total" style="margin-top:10px">${brl(tot)}</div>${D?`<p style="margin:2px 0 0;color:var(--mute);font-size:15px">${brl(sumv(D.aportes))} aportados em ${nomeMes(cur)}</p>`:''}
 ${tot>0?`<div class="bar">${GRUPOS.map((g,i)=>porG(g)>0?`<span style="flex:${porG(g)};background:var(${cores[i]})"></span>`:'').join('')}</div>
 <ul class="leg">${GRUPOS.map((g,i)=>`<li><i style="background:var(${cores[i]})"></i>${g}<b>${Math.round(porG(g)/tot*100)}%</b></li>`).join('')}</ul>`:''}
 <p class="lead" style="margin:14px 0 0">Toque num ativo para atualizar o saldo de hoje.</p>
 ${C.ativos.map(p=>`<div class="row" data-ativo="${p.id}" style="cursor:pointer"><div class="t">${esc(p.nome)}<small>${esc(p.grupo)}</small></div><span class="v">${brl2(p.saldo)}</span></div>`).join('')}
 <h2>Aparência</h2><div class="seg">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([v,t])=>`<button type="button" data-tema="${v}" aria-pressed="${tema===v}">${t}</button>`).join('')}</div>
 <p style="font-size:13px;color:var(--mute);margin:6px 0 0">Automático segue o tema do celular.</p>
 <h2>Cadastro</h2><p class="lead" style="margin:0 0 4px">É o molde dos meses. O que mudar aqui vale a partir do próximo mês que abrir.</p>
 <div class="row"><div class="t">Receitas<small>${C.rec.length} cadastradas</small></div><button class="ghost" data-cad="receitas">Editar</button></div>
 <div class="row"><div class="t">Contas fixas<small>${C.fixas.length} cadastradas, com dia de vencimento</small></div><button class="ghost" data-cad="fixa">Editar</button></div>
 <div class="row"><div class="t">Cartões<small>${C.cartoes.length} cadastrados</small></div><button class="ghost" data-cad="cartao">Editar</button></div>
 <div class="row"><div class="t">Categorias de gasto<small>${C.cats.length} categorias</small></div><button class="ghost" data-cad="cats">Editar</button></div>
 <div class="row"><div class="t">Lembretes recorrentes<small>${C.lem.length} cadastrados</small></div><button class="ghost" data-cad="lem">Editar</button></div>
 <h2>Conta</h2><div class="row"><div class="t">${esc(eu)}<small id="meuEmail"></small></div><button class="ghost" id="sair">Sair</button></div>`;
}
function render(){
 $('mes').textContent=NOMES[cur.m-1]+' '+cur.a;
 $('prev').disabled=!C.meses.has(k(ant(cur)));
 const lim=cmp(hoje,INICIO)<0?INICIO:hoje;
 $('next').disabled=cmp(cur,lim)>=1&&!C.meses.has(k(prox(cur)));
 view.innerHTML=(!D&&tab!=='mais')?futuro():{inicio,contas,agenda,mais}[tab]();
 document.querySelectorAll('nav.tabs [data-t]').forEach(b=>b.setAttribute('aria-current',b.dataset.t===tab));
 sb.auth.getUser().then(({data})=>{const e=$('meuEmail');if(e&&data.user)e.textContent=data.user.email});
}

// ---------- formulários ----------
const openSheet=h=>{sheet.innerHTML=`<div class="sheet" id="bg">${h}</div>`};
const closeSheet=()=>{sheet.innerHTML=''};
const head=t=>`<div class="pt" style="margin-bottom:6px"><h3>${t}</h3><button type="button" class="x" data-close aria-label="Fechar">×</button></div>`;
function seg(id,cb){$(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;cb(b);[...e.currentTarget.children].forEach(x=>x.setAttribute('aria-pressed',x===b))}}
async function salvar(form,fn,msg){const b=form.querySelector('.go');if(b)b.disabled=true;try{await fn();closeSheet();await recarrega();if(msg)toast(msg)}catch(e){if(b)b.disabled=false}}
const diaPadrao=()=>ehHoje()?hoje.d:1;

function formGasto(g){
 if(!D){toast(NOMES[cur.m-1]+' ainda não começou');return}
 if(!C.cats.length){toast('Cadastre uma categoria em Mais');return}
 let cat=g?g.categoria_id:C.cats[0].id;
 openSheet(`<form id="fg">${head(g?'Editar gasto':'Novo gasto')}
 <label for="gv">Valor</label><input id="gv" class="big" inputmode="decimal" placeholder="0,00" required value="${g?fmtIn(g.valor):''}">
 <label for="gd">Descrição</label><input id="gd" placeholder="Ex.: Mercado" required value="${g?esc(g.descricao):''}">
 <label>Categoria</label><div class="seg" id="gc">${C.cats.map(c=>`<button type="button" aria-pressed="${c.id===cat}" data-c="${c.id}">${esc(c.nome)}</button>`).join('')}</div>
 <label for="gdia">Dia de ${nomeMes(cur)}</label><input id="gdia" type="number" min="1" max="${dim(cur.a,cur.m)}" value="${g?g.dia:diaPadrao()}">
 <p style="font-size:14px;color:var(--mute);margin:12px 0 0">${g?'Lançado por '+esc(g.lancado_por):'Lançado por '+esc(eu)}</p>
 <button class="go">${g?'Salvar alteração':'Salvar gasto'}</button>${g?'<button type="button" class="ghost del" id="gdel" style="width:100%;margin-top:8px">Excluir gasto</button>':''}</form>`);
 if(!g)$('gv').focus();
 seg('gc',b=>cat=+b.dataset.c);
 const f=$('fg');
 if(g)$('gdel').onclick=()=>{if($('gdel').dataset.ok){salvar(f,()=>q(sb.from('gastos').delete().eq('id',g.id)),'Gasto excluído')}else{$('gdel').dataset.ok=1;$('gdel').textContent='Toque de novo para confirmar'}};
 f.onsubmit=e=>{e.preventDefault();const v=num($('gv').value);if(!(v>0))return;
  const o={dia:Math.min(dim(cur.a,cur.m),Math.max(1,+$('gdia').value||1)),descricao:$('gd').value.trim(),categoria_id:cat,valor:v};
  salvar(f,()=>g?q(sb.from('gastos').update(o).eq('id',g.id)):q(sb.from('gastos').insert({...o,ano:cur.a,mes:cur.m,lancado_por:eu})),g?'Gasto atualizado':'Gasto salvo')};
}
function formConta(x){
 let pago=x.pago;
 openSheet(`<form id="fe">${head(esc(x.descricao))}
 <label for="ev">Valor em ${nomeMes(cur)}</label><input id="ev" class="big" inputmode="decimal" value="${fmtIn(x.valor)}" required>
 <p style="font-size:14px;color:var(--mute);margin:6px 0 0">Previsto: ${brl2(x.previsto)} (${x.origem==='mes_anterior'?'pago em '+nomeMes(ant(cur)):'do cadastro'})</p>
 <label for="edia">Dia do vencimento neste mês</label><input id="edia" type="number" min="1" max="${dim(cur.a,cur.m)}" value="${x.dia||''}">
 <label>Situação</label><div class="seg" id="es"><button type="button" data-s="0" aria-pressed="${!pago}">Em aberto</button><button type="button" data-s="1" aria-pressed="${pago}">Pago</button></div>
 <button class="go">Salvar só neste mês</button>
 <p class="note" style="margin-top:12px">Para mudar o valor dos próximos meses, edite em Mais → Cadastro.</p></form>`);
 seg('es',b=>pago=b.dataset.s==='1');
 $('ev').select();
 const f=$('fe');f.onsubmit=e=>{e.preventDefault();
  salvar(f,()=>q(sb.from('mes_contas').update({valor:num($('ev').value),dia:+$('edia').value||null,pago,pago_em:pago?(x.pago_em||new Date().toISOString()):null,pago_por:pago?(x.pago_por||eu):null}).eq('id',x.id)),x.descricao+' atualizado')};
}
const avulsa=x=>!C.rec.some(r=>r.descricao===x.descricao);
function formReceita(x){
 const nova=!x,av=nova||avulsa(x);
 openSheet(`<form id="fr">${head(nova?'Nova receita do mês':esc(x.descricao))}
 <label for="rv">Valor em ${nomeMes(cur)}</label><input id="rv" class="big" inputmode="decimal" placeholder="0,00" value="${nova?'':fmtIn(x.valor)}" required>
 ${av?`<label for="rd">Descrição</label><input id="rd" required placeholder="Ex.: Venda, reembolso, 13º" value="${nova?'':esc(x.descricao)}">
 <p style="font-size:14px;color:var(--mute);margin:8px 0 0">Entra só em ${nomeMes(cur)}. Para uma receita de todo mês, use Mais → Cadastro → Receitas.</p>`:`<p style="font-size:14px;color:var(--mute);margin:6px 0 0">Previsto no cadastro: ${brl2(x.previsto)}</p>`}
 <button class="go">${nova?'Adicionar receita':'Salvar só neste mês'}</button>${nova?'':'<button type="button" class="ghost del" id="rdel" style="width:100%;margin-top:8px">Excluir deste mês</button>'}</form>`);
 $('rv').focus();
 const f=$('fr');
 if(!nova)$('rdel').onclick=()=>{if($('rdel').dataset.ok){salvar(f,()=>q(sb.from('mes_receitas').delete().eq('id',x.id)),'Receita excluída')}else{$('rdel').dataset.ok=1;$('rdel').textContent='Toque de novo para confirmar'}};
 f.onsubmit=e=>{e.preventDefault();const v=num($('rv').value);
  if(nova){if(!(v>0))return;salvar(f,()=>q(sb.from('mes_receitas').insert({ano:cur.a,mes:cur.m,descricao:$('rd').value.trim(),valor:v,previsto:0})),'Receita adicionada')}
  else salvar(f,()=>q(sb.from('mes_receitas').update(av?{valor:v,descricao:$('rd').value.trim()}:{valor:v}).eq('id',x.id)),'Receita atualizada')};
}
function formLembrete(){
 let rep='nao';
 openSheet(`<form id="flm">${head('Novo lembrete')}
 <label for="ld">O que lembrar</label><input id="ld" placeholder="Ex.: Pagar IPVA" required>
 <label for="ldia">Dia de ${nomeMes(cur)}</label><input id="ldia" type="number" min="1" max="${dim(cur.a,cur.m)}" value="${diaSel}">
 <label for="lv">Valor (opcional)</label><input id="lv" inputmode="decimal" placeholder="0,00">
 <label>Repetir</label><div class="seg" id="lr"><button type="button" aria-pressed="true" data-r="nao">Só desta vez</button><button type="button" aria-pressed="false" data-r="mensal">Todo mês</button><button type="button" aria-pressed="false" data-r="anual">Todo ano</button></div>
 <button class="go">Salvar lembrete</button></form>`);
 seg('lr',b=>rep=b.dataset.r);
 const f=$('flm');f.onsubmit=e=>{e.preventDefault();const dia=Math.min(dim(cur.a,cur.m),Math.max(1,+$('ldia').value||diaSel)),descricao=$('ld').value.trim(),valor=num($('lv').value);
  salvar(f,async()=>{await q(sb.from('mes_lembretes').insert({ano:cur.a,mes:cur.m,descricao,valor,dia,repeticao:rep}));
   if(rep!=='nao')await q(sb.from('molde_lembretes').insert({descricao,valor,dia,repeticao:rep,mes:rep==='anual'?cur.m:null}));diaSel=dia},
   rep==='nao'?'Lembrete criado':'Lembrete criado e repetido '+(rep==='mensal'?'todo mês':'todo ano'))};
}
function formLembreteEd(l){
 openSheet(`<div>${head(esc(l.descricao))}<p style="margin:0;color:var(--mute)">Dia ${l.dia}${Number(l.valor)?' · '+brl2(l.valor):''}${l.repeticao!=='nao'?' · repete '+(l.repeticao==='mensal'?'todo mês':'todo ano'):''}</p>
 <button type="button" class="ghost del" id="ldel" style="width:100%;margin-top:18px">Excluir deste mês</button>
 ${l.repeticao!=='nao'?'<p class="note" style="margin-top:10px">Para parar de repetir, exclua em Mais → Cadastro → Lembretes recorrentes.</p>':''}</div>`);
 $('ldel').onclick=async()=>{await q(sb.from('mes_lembretes').delete().eq('id',l.id));closeSheet();await recarrega();toast('Lembrete excluído')};
}
function formAtivo(x){
 let g=x?x.grupo:GRUPOS[0];
 openSheet(`<form id="fa">${head(x?esc(x.nome):'Novo ativo')}
 <label for="av">Saldo hoje</label><input id="av" class="big" inputmode="decimal" required value="${x?fmtIn(x.saldo):''}" placeholder="0,00">
 <label for="an">Nome</label><input id="an" required value="${x?esc(x.nome):''}" placeholder="Ex.: Tesouro IPCA 2035">
 <label>Grupo</label><div class="seg" id="ag">${GRUPOS.map(n=>`<button type="button" data-g="${n}" aria-pressed="${n===g}">${n}</button>`).join('')}</div>
 <button class="go">${x?'Atualizar':'Adicionar ativo'}</button>${x?'<button type="button" class="ghost del" id="adel" style="width:100%;margin-top:8px">Remover ativo</button>':''}
 <p class="note" style="margin-top:12px">Atualizar o saldo serve para rendimento e oscilação. Dinheiro novo entra por "+ Aporte".</p></form>`);
 seg('ag',b=>g=b.dataset.g);
 const f=$('fa');
 if(x)$('adel').onclick=()=>salvar(f,()=>q(sb.from('ativos').update({ativo:false}).eq('id',x.id)),'Ativo removido');
 f.onsubmit=e=>{e.preventDefault();const o={nome:$('an').value.trim(),grupo:g,saldo:num($('av').value)};
  salvar(f,()=>x?q(sb.from('ativos').update(o).eq('id',x.id)):q(sb.from('ativos').insert({...o,ordem:C.ativosTodos.length+1})),x?'Ativo atualizado':'Ativo adicionado')};
}
function formAporte(){
 if(!D){toast(NOMES[cur.m-1]+' ainda não começou');return}
 if(!C.ativos.length){formAtivo(null);return}
 let ai=C.ativos[0].id;
 openSheet(`<form id="fp">${head('Novo aporte')}
 <label for="pv">Valor</label><input id="pv" class="big" inputmode="decimal" placeholder="0,00" required>
 <label>Onde foi investido</label><div class="seg" id="pa">${C.ativos.map(p=>`<button type="button" data-i="${p.id}" aria-pressed="${p.id===ai}">${esc(p.nome)}</button>`).join('')}</div>
 <label for="pdia">Dia de ${nomeMes(cur)}</label><input id="pdia" type="number" min="1" max="${dim(cur.a,cur.m)}" value="${diaPadrao()}">
 <p style="font-size:14px;color:var(--mute);margin:12px 0 0">Soma no saldo do ativo e entra como investimento do mês.</p>
 <button class="go">Salvar aporte</button></form>`);
 $('pv').focus();seg('pa',b=>ai=+b.dataset.i);
 const f=$('fp');f.onsubmit=e=>{e.preventDefault();const v=num($('pv').value);if(!(v>0))return;
  salvar(f,()=>q(sb.from('aportes').insert({ano:cur.a,mes:cur.m,dia:Math.min(dim(cur.a,cur.m),Math.max(1,+$('pdia').value||1)),ativo_id:ai,valor:v,lancado_por:eu})),brl2(v)+' aportado em '+ativoNome(ai))};
}
function formAporteEd(x){
 openSheet(`<div>${head('Aporte de '+brl2(x.valor))}<p style="margin:0;color:var(--mute)">${esc(ativoNome(x.ativo_id))} · ${dt(x.dia)} · ${esc(x.lancado_por)}</p>
 <button type="button" class="ghost del" id="apdel" style="width:100%;margin-top:18px">Excluir aporte</button><p class="note" style="margin-top:10px">Excluir também desconta o valor do saldo do ativo.</p></div>`);
 $('apdel').onclick=async()=>{await q(sb.from('aportes').delete().eq('id',x.id));closeSheet();await recarrega();toast('Aporte excluído')};
}
function cadastro(tipo,edId){
 const T={receitas:'Receitas',fixa:'Contas fixas',cartao:'Cartões',cats:'Categorias de gasto',lem:'Lembretes recorrentes'}[tipo];
 const L=tipo==='receitas'?C.rec:tipo==='fixa'?C.fixas:tipo==='cartao'?C.cartoes:tipo==='cats'?C.cats:C.lem;
 const isCat=tipo==='cats',isLem=tipo==='lem',temDia=tipo==='fixa'||tipo==='cartao';
 const x=edId!=null?L.find(i=>i.id===edId):null;
 const nome=y=>y.descricao||y.nome;
 const sub=y=>isCat?'categoria':isLem?`dia ${y.dia} · ${y.repeticao==='mensal'?'todo mês':'todo ano, em '+NOMES[y.mes-1].toLowerCase()}${Number(y.valor)?' · '+brl2(y.valor):''}`:(temDia?(y.dia?'dia '+y.dia:'sem vencimento')+' · ':'')+(Number(y.valor)?brl2(y.valor):'sem valor');
 const linha=y=>`<div class="row" data-me="${y.id}" style="cursor:pointer"><div class="t">${esc(nome(y))}<small>${sub(y)}</small></div><button type="button" class="x" data-del="${y.id}" aria-label="Remover">×</button></div>`;
 const podeMes=D&&(tipo==='receitas'||temDia);
 openSheet(`<div>${head(T)}
 <p style="font-size:14px;color:var(--mute);margin:0">${isCat?'Toque numa categoria para renomear.':isLem?'Lembretes que se repetem. Para criar um novo, use + Lembrete na Agenda.':'Toque num item para editar. O valor previsto de cada mês vem do que foi pago no mês anterior; alterar aqui passa a valer no próximo mês que abrir.'}</p>
 <div id="cl">${L.map(linha).join('')||'<p class="lead">Nada cadastrado.</p>'}</div>
 ${isLem&&!x?'':`<form id="fc"><h2 style="font-size:20px;margin:20px 0 0">${x?'Editar '+esc(nome(x)):'Adicionar'}</h2>
 <label for="cn">Nome</label><input id="cn" required value="${x?esc(nome(x)):''}">
 ${isCat?'':`<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px"><div><label for="cv">${isLem?'Valor (opcional)':'Valor previsto'}</label><input id="cv" inputmode="decimal" value="${x?fmtIn(x.valor):''}"></div>${temDia||isLem?`<div><label for="cd">Dia do vencimento</label><input id="cd" type="number" min="1" max="31" required value="${x&&x.dia?x.dia:''}"></div>`:''}</div>`}
 ${podeMes?`<label class="chk"><input type="checkbox" id="cj" ${!x||!Number(x.valor)||(temDia&&!x.dia)?'checked':''}> Aplicar também em ${nomeMes(cur)}</label>`:''}
 <button class="go">${x?'Salvar alteração':'Adicionar'}</button>${x?'<button type="button" class="ghost" id="cancel" style="width:100%;margin-top:8px">Cancelar edição</button>':''}</form>`}</div>`);
 const tabela=tipo==='receitas'?'molde_receitas':temDia?'molde_contas':isCat?'categorias':'molde_lembretes';
 $('cl').onclick=async e=>{const d=e.target.closest('[data-del]');
  if(d){if(!d.dataset.ok){d.dataset.ok=1;d.textContent='✓';d.setAttribute('aria-label','Confirmar remoção');toast('Toque no ✓ para confirmar a remoção');return}
   await q(sb.from(tabela).update({ativo:false}).eq('id',+d.dataset.del));await recarrega();cadastro(tipo);return}
  const r=e.target.closest('[data-me]');if(r&&!isLem)cadastro(tipo,+r.dataset.me)};
 const c=$('cancel');if(c)c.onclick=()=>cadastro(tipo);
 const f=$('fc');if(!f)return;
 f.onsubmit=e=>{e.preventDefault();
  const n=$('cn').value.trim(),v=isCat?0:num($('cv').value),dia=$('cd')?Math.min(31,Math.max(1,+$('cd').value||1)):null;
  const b=f.querySelector('.go');b.disabled=true;
  (async()=>{
   let o=isCat?{nome:n}:tipo==='receitas'?{descricao:n,valor:v}:{descricao:n,valor:v,dia};
   if(temDia){o.tipo=tipo;if(x&&Number(x.valor)!==v)o.alterado=true}
   let id=x&&x.id;
   if(x)await q(sb.from(tabela).update(o).eq('id',x.id));
   else{const r=await q(sb.from(tabela).insert({...o,ordem:L.length+1}).select('id').single());id=r.id}
   const cj=$('cj');
   if(cj&&cj.checked){
    if(tipo==='receitas'){const ex=x&&D.rec.find(r=>r.descricao===x.descricao);
     if(ex)await q(sb.from('mes_receitas').update({descricao:n,valor:v,previsto:v}).eq('id',ex.id));else await q(sb.from('mes_receitas').insert({ano:cur.a,mes:cur.m,descricao:n,valor:v,previsto:v}))}
    else{const ex=[...D.fixas,...D.cartoes].find(r=>r.molde_id===id),dm=Math.min(dia,dim(cur.a,cur.m));
     if(ex)await q(sb.from('mes_contas').update({descricao:n,valor:v,previsto:v,dia:dm,origem:'cadastro'}).eq('id',ex.id));
     else await q(sb.from('mes_contas').insert({ano:cur.a,mes:cur.m,molde_id:id,tipo,descricao:n,valor:v,previsto:v,dia:dm}));
     if(o.alterado)await q(sb.from('molde_contas').update({alterado:false}).eq('id',id))}}
   await recarrega();cadastro(tipo);toast(x?'Cadastro atualizado':'Adicionado ao cadastro');
  })().catch(()=>{b.disabled=false});
 };
}

// ---------- eventos ----------
function irMes(dlt){cur=dlt<0?ant(cur):prox(cur);diaSel=ehHoje()?hoje.d:1;carregaMes().then(()=>{render();scrollTo(0,0)})}
$('prev').onclick=()=>irMes(-1);
$('next').onclick=()=>irMes(1);
$('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='plus'){formGasto();return}tab=b.dataset.t;render();scrollTo(0,0)};
view.onclick=async e=>{
 const t=e.target;
 if(t.closest('#abrirJa')){t.closest('#abrirJa').disabled=true;await q(sb.rpc('abrir_mes',{p_ano:cur.a,p_mes:cur.m}));await recarrega();toast(NOMES[cur.m-1]+' aberto');return}
 const st=t.closest('[data-st]');if(st){const x=[...D.fixas,...D.cartoes].find(i=>i.id===+st.dataset.st);const pago=!x.pago;x.pago=pago;render();
  await q(sb.from('mes_contas').update({pago,pago_em:pago?new Date().toISOString():null,pago_por:pago?eu:null}).eq('id',x.id));if(pago)toast(x.descricao+' marcada como paga');return}
 const ed=t.closest('[data-ed]');if(ed){formConta([...D.fixas,...D.cartoes].find(i=>i.id===+ed.dataset.ed));return}
 if(t.closest('[data-novarec]')){formReceita(null);return}
 const rc=t.closest('[data-rec]');if(rc){formReceita(D.rec.find(i=>i.id===+rc.dataset.rec));return}
 const gs=t.closest('[data-gasto]');if(gs){formGasto(D.gastos.find(i=>i.id===+gs.dataset.gasto));return}
 const ap=t.closest('[data-ap]');if(ap){formAporteEd(D.aportes.find(i=>i.id===+ap.dataset.ap));return}
 const d=t.closest('[data-dia]');if(d){diaSel=+d.dataset.dia;render();return}
 const l=t.closest('[data-lem]');if(l){const x=D.lem.find(i=>i.id===+l.dataset.lem);x.feito=!x.feito;render();await q(sb.from('mes_lembretes').update({feito:x.feito}).eq('id',x.id));return}
 const le=t.closest('[data-lemed]');if(le){formLembreteEd(D.lem.find(i=>i.id===+le.dataset.lemed));return}
 if(t.closest('#novoLem')){formLembrete();return}
 const tm=t.closest('[data-tema]');if(tm){tema=tm.dataset.tema;try{localStorage.setItem('fc-tema',tema)}catch(er){}aplicaTema();render();return}
 if(t.closest('[data-aporte]')){formAporte();return}
 const at=t.closest('[data-ativo]');if(at){const id=+at.dataset.ativo;formAtivo(id?C.ativos.find(a=>a.id===id):null);return}
 const c=t.closest('[data-cad]');if(c){cadastro(c.dataset.cad);return}
 if(t.closest('#sair')){await sb.auth.signOut();location.reload()}
};
sheet.onclick=e=>{if(e.target.id==='bg'||e.target.closest('[data-close]'))closeSheet()};

// ---------- login ----------
let criando=false;
$('ltroca').onclick=()=>{criando=!criando;$('lbtn').textContent=criando?'Criar senha e entrar':'Entrar';$('ltroca').textContent=criando?'Já tenho senha':'Primeiro acesso? Criar minha senha';$('ls').autocomplete=criando?'new-password':'current-password';$('lerro').hidden=true};
$('fl').onsubmit=async e=>{e.preventDefault();const email=$('le').value.trim().toLowerCase(),password=$('ls').value,err=$('lerro');err.hidden=true;$('lbtn').disabled=true;
 try{
  if(criando){const{error}=await sb.auth.signUp({email,password});
   if(error){err.textContent=/registered|already/i.test(error.message)?'Este e-mail já tem senha. Use "Já tenho senha".':/database|autoriz/i.test(error.message)?'Este e-mail não está liberado para o app.':error.message;err.hidden=false;return}}
  const{error}=await sb.auth.signInWithPassword({email,password});
  if(error){err.textContent=/invalid/i.test(error.message)?'E-mail ou senha incorretos.':error.message;err.hidden=false;return}
  await entrar();
 }finally{$('lbtn').disabled=false}
};
async function entrar(){
 $('carregando').hidden=false;
 try{
  const{data}=await sb.rpc('meu_nome');
  if(!data){await sb.auth.signOut();$('carregando').hidden=true;$('login').hidden=false;$('lerro').textContent='Este e-mail não está liberado para o app.';$('lerro').hidden=false;return}
  eu=data;$('eu').textContent=eu;
  await carregaCadastro();await garanteMeses();await carregaMes();
  diaSel=ehHoje()?hoje.d:1;
  $('login').hidden=true;$('app').hidden=false;$('tabs').hidden=false;render();
  sb.channel('casa').on('postgres_changes',{event:'*',schema:'public'},recarregaLogo).subscribe();
 }finally{$('carregando').hidden=true}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&C){const n=new Date();hoje={a:n.getFullYear(),m:n.getMonth()+1,d:n.getDate()};garanteMeses().then(recarrega).catch(()=>{})}});
sb.auth.getSession().then(({data})=>{if(data.session)entrar();else{$('carregando').hidden=true;$('login').hidden=false}});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
