/* ===== Tursan · base comum dos dois arquivos (painel e app de lançamento) =====
   Os dados ficam no banco online (Supabase). Com "?demo" no endereço, abre com números fictícios e não grava nada. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const UN=['Paciência','Curicica','Resende'];
const UC={'Paciência':'#8FB000','Curicica':'#FF6E00','Resende':'#5E6B62'};
const MOTIVOS=['Trânsito','Quebra do veículo','Falta ou atraso do motorista','Acidente','Chuva ou alagamento','Desvio ou obra na via','Atraso na liberação da garagem','Pedido do cliente','Outros'];
const TIPOS_OC=['Acidente','Quebra ou socorro na rota','Reclamação do cliente','Avaria no veículo','Passageiro passou mal','Assalto ou segurança','Outros'];
const TIPOS_CH=['Reclamação','Mudança de rota ou ponto','Viagem extra','Dúvida','Documento ou fatura','Objeto perdido','Elogio','Outros'];
const PRIOR=['Urgente','Alta','Normal','Baixa'];
const DEF_PRAZOS={Urgente:4,Alta:24,Normal:48,Baixa:120}; // horas corridas até resolver
const TIPOS_MU=['Trânsito','Contratual (cliente)','Órgão fiscalizador','Outros'];
const TURNOS=['Manhã','Tarde','Noite','Madrugada'];
const slug=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
const pad=n=>String(n).padStart(2,'0');
const ds=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const today=()=>ds(new Date());
const ndays=(a,b)=>Math.round((pd(b)-pd(a))/864e5)+1;
const nf=(n,d=0)=>Number(n||0).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const brl=(n,d=0)=>'R$ '+nf(n,d);
const fd=s=>s?s.slice(8,10)+'/'+s.slice(5,7):'';
const wd=s=>['dom','seg','ter','qua','qui','sex','sáb'][pd(s).getDay()];
const num=v=>{if(v==null||v==='')return 0;if(typeof v==='number')return v;let t=String(v).trim().replace(/\s|R\$/g,'');if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');const n=parseFloat(t);return isFinite(n)?n:0};
const blank=v=>v==null||String(v).trim()==='';
const agora=()=>{const n=new Date();return`${ds(n)}T${pad(n.getHours())}:${pad(n.getMinutes())}`};
const DEF_METAS={pontualidade:97,contratos_sla:100,multas_mes:2500,he_mes:2400,revisoes_vencidas:0,custo_km:0.45,nao_realizadas:0,faltas_pct:3,km_l:2.5,atend_prazo:null};
const DEMO=/[?&]demo\b/.test(location.search);
const fdh=s=>s?`${s.slice(8,10)}/${s.slice(5,7)} ${s.slice(11,16)}`:'';
const maisH=(s,h)=>{const d=new Date(s);d.setMinutes(d.getMinutes()+Math.round(h*60));return`${ds(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const horas=(a,b)=>(new Date(b)-new Date(a))/36e5;
const durTxt=h=>h==null?'—':h<1?Math.round(h*60)+' min':h<48?nf(h,h<10?1:0)+' h':nf(h/24,1)+' dias';
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

/* ===== Conexão com o banco online (Supabase) ===== */
const CFG={url:'https://nnfnmrptukcczbzshfub.supabase.co',chave:'sb_publishable_VXK4uFlwv-wRjHt8FSD5Nw_KJYtTLi3'};

/* aviso no canto da tela */
function aviso(msg,tipo='ok'){let w=$('#avisos');if(!w){w=document.createElement('div');w.id='avisos';w.setAttribute('role','status');document.body.append(w)}
 const d=document.createElement('div');d.className='aviso '+tipo;d.textContent=msg;w.append(d);setTimeout(()=>d.classList.add('sai'),tipo==='bad'?6500:3500);setTimeout(()=>d.remove(),tipo==='bad'?7000:4000)}

const Dados=(()=>{
 const COLS=['lancamentos','multas','frota','programacao','atrasos','ocorrencias','chamados','acoes','reunioes','transcricoes','importacoes'];
 const vazio=()=>({...Object.fromEntries(COLS.map(c=>[c,{}])),contratos:[],metas:{...DEF_METAS},metas_hist:[],prazos:{...DEF_PRAZOS}});
 let db=vazio(),perfil=null,canal=null,conectado=false;
 const SB=window.supabase.createClient(CFG.url,CFG.chave,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'tursan-sessao'}});
 const ouv=new Set(),ouvEst=new Set();const avisa=()=>ouv.forEach(f=>{try{f()}catch(e){console.error(e)}});
 const estado=st=>{conectado=st;ouvEst.forEach(f=>f(st))};
 const traduz=e=>{const m=String(e?.message||e||'');if(/row-level security|permission denied|violates/i.test(m))return'Você não tem permissão para gravar isso (confira a garagem).';if(/Failed to fetch|NetworkError|network/i.test(m))return'Sem internet agora. Confira a conexão e tente de novo.';if(/JWT|expired|session/i.test(m))return'Sua sessão expirou. Saia e entre de novo.';return m||'Erro desconhecido.'};
 async function carregar(){
  const n=vazio();
  for(let de=0;;de+=1000){const{data,error}=await SB.from('tursan_dados').select('colecao,id,doc').order('colecao').order('id').range(de,de+999);if(error)throw error;for(const r of data)if(n[r.colecao])n[r.colecao][r.id]=r.doc;if(data.length<1000)break}
  const{data:cf,error:e2}=await SB.from('tursan_config').select('chave,valor');if(e2)throw e2;
  for(const r of cf){if(r.chave==='metas')n.metas={...DEF_METAS,...r.valor};else if(r.valor!=null)n[r.chave]=r.valor}
  db=n;avisa()}
 function aoVivo(){if(canal)SB.removeChannel(canal);
  canal=SB.channel('tursan-'+Math.random().toString(36).slice(2))
   .on('postgres_changes',{event:'*',schema:'public',table:'tursan_dados'},p=>{if(p.eventType==='DELETE'){const o=p.old||{};if(db[o.colecao])delete db[o.colecao][o.id]}else{const r=p.new;if(db[r.colecao])db[r.colecao][r.id]=r.doc}avisa()})
   .on('postgres_changes',{event:'*',schema:'public',table:'tursan_config'},p=>{const r=p.new;if(r?.chave==='metas')db.metas={...DEF_METAS,...r.valor};else if(r?.chave)db[r.chave]=r.valor;avisa()})
   .subscribe(st=>estado(st==='SUBSCRIBED'))}
 // grava no banco; a tela já mostra na hora e, se der erro, avisa e recarrega o que está no banco
 async function fila(fn){if(DEMO)return true;try{await fn();return true}catch(e){aviso(traduz(e),'bad');try{await carregar()}catch(e2){}return false}}
 const gar=doc=>doc.unidade||doc.garagem||'Geral';
 const grava=(c,id,doc)=>fila(async()=>{const{error}=await SB.from('tursan_dados').upsert({colecao:c,id,garagem:gar(doc),doc});if(error)throw error});
 async function carregarPerfil(){const{data:{session}}=await SB.auth.getSession();if(!session){perfil=null;return null}
  const{data,error}=await SB.from('tursan_perfis').select('user_id,nome,email,garagem,papel').eq('user_id',session.user.id).maybeSingle();if(error)throw error;perfil=data||null;
  if(perfil)SB.rpc('tursan_registrar_acesso').then(()=>{},()=>{});return perfil}
 SB.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'){perfil=null;db=vazio();avisa()}});
 return{
  SB,traduz,
  lista:c=>Object.entries(db[c]||{}),
  pega:(c,id)=>db[c]?.[id],
  config:k=>db[k],
  salva:(c,id,doc)=>{db[c][id]=doc;avisa();return grava(c,id,doc)},
  atualiza:(c,id,parte)=>{const doc={...(db[c][id]||{}),...parte};db[c][id]=doc;avisa();return grava(c,id,doc)},
  apaga:(c,id)=>{delete db[c][id];avisa();return fila(async()=>{const{error}=await SB.from('tursan_dados').delete().eq('colecao',c).eq('id',id);if(error)throw error})},
  novo:(c,doc)=>{const id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);const p=Dados.salva(c,id,doc);p.id=id;return p},
  /* vários de uma vez (importação de planilha) */
  salvaVarios:(c,itens)=>{for(const[id,doc]of itens)db[c][id]=doc;avisa();return fila(async()=>{for(let i=0;i<itens.length;i+=200){const{error}=await SB.from('tursan_dados').upsert(itens.slice(i,i+200).map(([id,doc])=>({colecao:c,id,garagem:gar(doc),doc})));if(error)throw error}})},
  salvaConfig:(k,v)=>{if(k==='metas')db.metas={...DEF_METAS,...v};else db[k]=v;avisa();return fila(async()=>{const{error}=await SB.from('tursan_config').upsert({chave:k,valor:v});if(error)throw error})},
  aoMudar:f=>ouv.add(f),
  aoConectar:f=>ouvEst.add(f),
  conectado:()=>conectado,
  perfil:()=>perfil,
  ehAdmin:()=>perfil?.papel==='admin',
  recarregar:carregar,
  /* entrada */
  async iniciar(){if(DEMO){perfil={user_id:'demo',nome:'Demonstração',email:'demo@exemplo',garagem:null,papel:'admin'};db={...vazio(),...gerarDemo()};conectado=true;setTimeout(avisa,0);return perfil}
   const p=await carregarPerfil();if(p){await carregar();aoVivo()}return p},
  async entrar(email,senha){const{error}=await SB.auth.signInWithPassword({email:email.trim().toLowerCase(),password:senha});
   if(error)throw new Error(/invalid/i.test(error.message)?'E-mail ou senha não conferem.':/confirm/i.test(error.message)?'Esse e-mail ainda não foi confirmado.':traduz(error));
   const p=await carregarPerfil();if(!p){await SB.auth.signOut();throw new Error('Essa conta não tem acesso ao painel da Tursan. Peça para a diretoria liberar.')}
   await carregar();aoVivo();return p},
  async sair(){if(DEMO){location.search='';return new Promise(()=>{})}if(canal)SB.removeChannel(canal);canal=null;await SB.auth.signOut();perfil=null;db=vazio()},
  async trocarMinhaSenha(s){const{error}=await SB.auth.updateUser({password:s});if(error)throw new Error(traduz(error))},
  async existeAdmin(){const{data,error}=await SB.rpc('tursan_existe_admin');if(error)throw new Error(traduz(error));return !!data},
  /* cadastro de acessos (função no servidor) */
  async acessos(corpo){if(DEMO){if(corpo.acao==='listar')return{perfis:[{user_id:'demo',nome:'Diretoria',email:'diretoria@exemplo',papel:'admin',conta_criada_aqui:true},...UN.map((u,i)=>({user_id:'g'+i,nome:'Gerente '+u,email:slug(u)+'@exemplo',papel:'gerente',garagem:u,conta_criada_aqui:true,ultimo_acesso:new Date().toISOString()}))]};throw new Error('Na demonstração os acessos não mudam.')}
   const{data:{session}}=await SB.auth.getSession();let r,j;
   try{r=await fetch(CFG.url+'/functions/v1/tursan-gerentes',{method:'POST',headers:{'Content-Type':'application/json',apikey:CFG.chave,...(session?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify(corpo)})}catch(e){throw new Error(traduz(e))}
   j=await r.json().catch(()=>({erro:'Resposta inválida do servidor.'}));if(!r.ok||j.erro)throw new Error(j.erro||'Erro '+r.status);return j},
  copia:()=>JSON.stringify(db,null,1)
 }})();

/* contas e cálculos usados pelos dois arquivos */
/* metas com data de início: metas('2026-12-10') devolve as que valiam naquele dia */
const metas=d=>{const h=[...(Dados.config('metas_hist')||[])].sort((a,b)=>a.desde.localeCompare(b.desde));let m=null;const dia=d||today();for(const x of h)if(x.desde<=dia)m=x.valores;return{...DEF_METAS,...(m||Dados.config('metas')||{})}};
const prazos=()=>({...DEF_PRAZOS,...(Dados.config('prazos')||{})});
/* situação de um chamado: ok (encerrado no prazo), fora (encerrado fora), v (vencido), h (vence em 24 h), a (aberto no prazo) */
function chamSt(c){if(c.encerramento)return!c.prazo||c.encerramento<=c.prazo?'ok':'fora';const n=agora();if(c.prazo&&c.prazo<n)return'v';if(c.prazo&&horas(n,c.prazo)<=24)return'h';return'a'}
const chamTx={ok:['ok','Encerrado no prazo'],fora:['att','Encerrado fora do prazo'],v:['bad','Vencido'],h:['att','Vence em 24 h'],a:['neu','No prazo']};
const contratos=()=>(Dados.config('contratos')||[]).filter(c=>c&&c.id);
function ctsOf(u){const c=contratos().filter(c=>c.unidade===u);return c.length?c:[{id:'GERAL',segmento:'Todas as viagens da garagem',unidade:u}]}
function frotaStatus(f){const desde=num(f.km_atual)-num(f.km_ultima_revisao),int=num(f.intervalo_km)||10000,falta=int-desde;return{desde,falta,st:desde>=int?'v':falta<1000?'p':'e'}}
const stTxt={v:'Vencida',p:'Próxima',e:'Em dia'};
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});
