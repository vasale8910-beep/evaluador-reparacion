/* Evaluador de Reparación — versión para GitHub Pages.
   Los datos (equipos, piezas y precios) se leen de datos/equipos.json.
   Para cambiar precios, edita ese archivo; no hace falta tocar este código. */
(function(){
const $=id=>document.getElementById(id);
const VKEY='evalrep.gh.v1';
function n(v){const x=parseFloat(v);return isFinite(x)?x:0}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function money(v,cur){try{return new Intl.NumberFormat('es-CO',{style:'currency',currency:cur||'COP',maximumFractionDigits:0}).format(v)}catch(e){return Math.round(v).toLocaleString('es')}}
const ls={get(k){try{const r=localStorage.getItem(k);return r?JSON.parse(r):null}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let V=Object.assign({current:null,model:{},sel:{},sortBy:'tag',zoom:1},ls.get(VKEY)||{});
const saveV=()=>ls.set(VKEY,V);
const shortName=t=>String(t||'').replace(/\s*\[[^\]]*\]/g,'').replace(/\s+No\s?\d+\b/gi,'').replace(/\s+/g,' ').trim()||String(t||'');
let DATA=null,BUB=null;const AR={};
window.__ar=(im,k)=>{if(!AR[k]&&im.naturalHeight){AR[k]=im.naturalWidth/im.naturalHeight;if(innerWidth>900&&V.zoom<=1)renderStage()}};
addEventListener('resize',()=>{clearTimeout(window.__rt);window.__rt=setTimeout(()=>{if(DATA)renderStage()},150)});

const eq=()=>DATA.equipos.find(e=>e.id===V.current)||DATA.equipos[0];
const modelOf=e=>e.modelos?(V.model[e.id]&&e.modelos.includes(V.model[e.id])?V.model[e.id]:e.modelo):null;
function qtyOf(p,e){const m=modelOf(e);return (m&&p.cantidadPorModelo)?n(p.cantidadPorModelo[m]):n(p.cantidad)}
function inModel(p,e){const m=modelOf(e);return !(m&&p.cantidadPorModelo)||n(p.cantidadPorModelo[m])>0}
function visible(e){
  const v=e.piezas.filter(p=>inModel(p,e)&&n(p.precio)>0);
  const t=p=>{const x=parseFloat(p.plano);return isFinite(x)?x:1e9};
  const c=p=>String(p.codigo||'').replace(/^REF\s*/,'');
  return v.slice().sort(V.sortBy==='code'?(a,b)=>codeKey(a).localeCompare(codeKey(b),'es',{numeric:true})
    :V.sortBy==='price'?(a,b)=>n(b.precio)-n(a.precio):(a,b)=>t(a)-t(b));
}
/* Código principal de la pieza: el primer número largo (SAP); si no hay, el número REF */
function codeKey(p){const c=String(p.codigo||'');const m=c.match(/\d{6,}/);if(m)return m[0];const r=c.replace(/^REF\s*/,'').split(/[\s·]/)[0];return r||'~'}
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let Q='';
function listed(e){
  let v=visible(e);
  if(V.only==='sel')v=v.filter(isSel);
  const q=norm(Q).trim();if(!q)return v;
  const words=q.split(/\s+/);
  return v.filter(p=>{const hay=norm(p.nombre+' '+p.codigo+' '+codeKey(p));
    return words.every(w=>hay.includes(w)||(/^\d+$/.test(w)&&String(p.plano)===w))});
}
function hl(text){const q=norm(Q).trim();if(!q)return esc(text);let out=esc(text);
  q.split(/\s+/).filter(w=>w.length>1).forEach(w=>{const i=norm(text).indexOf(w);if(i>=0){const raw=String(text).substr(i,w.length);out=out.replace(esc(raw),'<mark>'+esc(raw)+'</mark>')}});return out}
const isSel=p=>!!V.sel[p.id];
function toggleSel(p){if(isSel(p))delete V.sel[p.id];else V.sel[p.id]=true;saveV();renderStage();renderParts();renderVerdict()}
/* Cantidad a reemplazar: por defecto todas las que lleva la máquina; el usuario la puede bajar (mín. 1) */
function selQty(p,e){const max=qtyOf(p,e),v=V.sel[p.id];return typeof v==='number'?Math.max(1,Math.min(max,v)):max}
function setQty(p,d){const e=eq(),max=qtyOf(p,e);if(!isSel(p))return;const q=Math.max(1,Math.min(max,selQty(p,e)+d));V.sel[p.id]=q===max?true:q;saveV();renderStage();renderParts();renderVerdict()}
const stepper=(p,e)=>{const q=selQty(p,e),max=qtyOf(p,e);return max>1?`<span class="qstep" data-qid="${esc(p.id)}"><button type="button" data-qd="-1" ${q<=1?'disabled':''} aria-label="Una menos">−</button><b class="num">${q}</b><button type="button" data-qd="1" ${q>=max?'disabled':''} aria-label="Una más">+</button><span class="muted">de ${max}</span></span>`:''};

function compute(e){
  const vis=visible(e).filter(isSel);
  const repair=vis.reduce((s,p)=>s+n(p.precio)*selQty(p,e),0);
  const nv=n(e.valorReposicion), th=n(e.umbral)||60;
  const ratio=nv>0?repair/nv*100:null;
  let v='warn',label='Falta valor del equipo';
  if(ratio!==null){if(ratio<=th*0.75){v='ok';label='Viable'}else if(ratio<=th){v='warn';label='Evaluar'}else{v='bad';label='No viable'}}
  if(repair===0){v='warn';label='Elige piezas'}
  return {count:vis.length,repair,nv,th,ratio,v,label};
}

function renderEqSelect(){$('eqSelect').innerHTML=DATA.equipos.map(e=>`<option value="${esc(e.id)}" ${e.id===eq().id?'selected':''}>${esc(e.nombre)}</option>`).join('')}
function renderInfo(){
  const e=eq(),m=modelOf(e);
  $('modelWrap').hidden=!e.modelos;
  if(e.modelos)$('eqModel').innerHTML=e.modelos.map(x=>`<option ${x===m?'selected':''}>${esc(x)}</option>`).join('');
  const item=(k,v)=>`<div class="kv"><span>${k}</span><b class="num">${v}</b></div>`;
  $('infoView').innerHTML=item('Valor reposición',e.valorReposicion?money(n(e.valorReposicion),e.moneda):'Pendiente')+item('Umbral de reparación',(n(e.umbral)||60)+'%')+(e.ubicacion?item('Ubicación',esc(e.ubicacion)):'');
}
function renderStage(){
  const e=eq(),st=$('stage');
  $('zLbl').textContent=Math.round(V.zoom*100)+'%';
  if(!e.plano){st.innerHTML='<div class="empty-stage">Este equipo aún no tiene plano.</div>';return}
  const pins=visible(e).map(p=>p.x==null?'':`<button class="pin ${isSel(p)?'a-rep':'a-ok'}${p.id===BUB?' sel':''}" style="left:${n(p.x)}%;top:${n(p.y)}%" data-id="${esc(p.id)}" aria-label="${esc(p.plano)} ${esc(p.nombre)}">${esc(p.plano||'•')}</button>`).join('');
  const ar=AR[e.plano],cw=V.zoom>1?V.zoom*100+'%':(ar&&innerWidth>900?`min(100%,calc((100vh - 190px)*${ar.toFixed(4)}))`:'100%');
  st.innerHTML=`<div class="canvas" style="width:${cw}"><img src="${esc(e.plano)}" onerror="if(!this.dataset.f){this.dataset.f=1;this.src=this.getAttribute('src').split('/').pop()}" onload="window.__ar&&window.__ar(this,'${esc(e.plano)}')" alt="Plano de ${esc(e.nombre)}" draggable="false">${pins}</div>`;
  renderBub();
}
/* Burbuja con los datos de la pieza al tocar un número del plano */
function renderBub(){
  const b=$('bub');if(!b)return;const e=eq(),p=BUB&&visible(e).find(x=>x.id===BUB);
  if(!p||p.x==null){b.hidden=true;return}
  const on=isSel(p),q=on?selQty(p,e):qtyOf(p,e),max=qtyOf(p,e);
  b.innerHTML=`<div class="bub-h"><span class="badge${on?' on':''}">${esc(p.plano||'·')}</span><b>${esc(shortName(p.nombre))}</b><button type="button" class="bub-x" data-bx aria-label="Cerrar">×</button></div>
    <div class="bub-s num">${p.codigo?esc(p.codigo)+' · ':''}Lleva ${max}</div>${on&&max>1?'<div class="bub-q">Cambiar '+stepper(p,e)+'</div>':''}
    <div class="bub-c num">${money(n(p.precio)*q,e.moneda)}</div>
    <button type="button" class="bub-t${on?' on':''}" data-bt>${on?'✓ Se reemplaza · quitar':'Marcar para reemplazar'}</button>`;
  b.hidden=false;placeBub();
}
function placeBub(){
  const b=$('bub');if(!b||b.hidden)return;
  const docked=innerWidth<=900;b.classList.toggle('docked',docked);
  if(docked){b.style.left=b.style.top='';return}
  const pe=$('stage').querySelector(`.pin[data-id="${CSS.escape(BUB)}"]`);if(!pe){b.hidden=true;return}
  const r=pe.getBoundingClientRect(),w=b.parentElement.getBoundingClientRect(),s=$('stage').getBoundingClientRect();
  if(r.bottom<s.top||r.top>s.bottom||r.right<s.left||r.left>s.right){b.style.visibility='hidden';return}
  b.style.visibility='';const bw=b.offsetWidth,bh=b.offsetHeight,cx=r.left+r.width/2-w.left,top=r.top-w.top;
  b.style.left=Math.max(4,Math.min(w.width-bw-4,cx-bw/2))+'px';
  b.style.top=(top-bh-12>=0?top-bh-12:top+r.height+12)+'px';
}
function renderParts(){
  const e=eq(),all=visible(e),vis=listed(e),cur=e.moneda;
  [...$('sortSeg').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===V.sortBy));
  [...$('viewSeg').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===(V.only||'all')));
  $('qClear').hidden=!Q;
  const sel=all.filter(isSel).length;
  $('partCount').textContent=all.length?`${sel} de ${all.length} a reemplazar`+(vis.length!==all.length?` · mostrando ${vis.length}`:''):'';
  $('btnClearSel').hidden=!sel;
  if(!all.length){$('partRows').innerHTML='<tr><td colspan="4" class="muted" style="padding:18px 6px">Este equipo aún no tiene piezas con precio.</td></tr>';return}
  if(!vis.length){$('partRows').innerHTML=`<tr><td colspan="4" class="muted" style="padding:18px 6px">${V.only==='sel'&&!Q?'Aún no marcas piezas para reemplazar.':'Ningún repuesto coincide con «'+esc(Q)+'».'}</td></tr>`;return}
  let lastG=null;
  $('partRows').innerHTML=vis.map(p=>{const on=isSel(p),max=qtyOf(p,e),q=on?selQty(p,e):max,pr=n(p.precio);
    const cost=on?'<b>'+money(pr*q,cur)+'</b>':'<span class="muted">'+money(pr*q,cur)+'</span>';
    let head='';
    if(V.sortBy==='code'){const g=codeKey(p).slice(0,4);if(g!==lastG){lastG=g;const cnt=vis.filter(x=>codeKey(x).slice(0,4)===g).length;head=`<tr class="grp"><td colspan="4">Código ${esc(g)}… · ${cnt} ${cnt===1?'pieza':'piezas'}</td></tr>`}}
    return head+`<tr class="part${on?' on':''}" data-id="${esc(p.id)}" title="${esc(p.nombre)}">
      <td class="cnum"><span class="badge" style="border-color:var(--line)">${esc(p.plano||'·')}</span></td>
      <td class="cname"><div class="pname one">${hl(shortName(p.nombre))}</div><div class="psub one">Cant. ${max}${p.codigo?' · '+hl(p.codigo):''}</div>${on&&max>1?'<div class="qline">Cambiar '+stepper(p,e)+'</div>':''}</td>
      <td class="ccost num">${cost}</td>
      <td class="cchk"><span class="chk" data-tog="${esc(p.id)}" role="checkbox" aria-checked="${on}" aria-label="Reemplazar ${esc(p.nombre)}">${on?'✓':''}</span></td></tr>`}).join('');
}
function renderVerdict(){
  const e=eq(),r=compute(e),cur=e.moneda,pct=r.ratio===null?0:Math.min(r.ratio,100);
  const ok=r.ratio===null?null:r.ratio<=r.th;
  $('verdict').className='verdict '+r.v;
  $('verdict').innerHTML=`
    <div class="v-head"><span class="v-label">${r.label}</span><span class="v-total">${money(r.repair,cur)}</span></div>
    <div class="hint" style="margin-top:-6px">Costo de repuestos a reemplazar · ${esc(e.nombre)}</div>
    <div>
      <div class="meter" role="img" aria-label="La reparación equivale al ${r.ratio===null?'—':r.ratio.toFixed(0)}% del valor de reposición">
        <div class="fill" style="width:${pct}%"></div><div class="th" style="left:${Math.min(r.th,100)}%"></div>
      </div>
      <div class="meter-lbl" style="margin-top:4px;position:relative"><span>0%</span><span class="th-lbl" style="left:${Math.min(r.th,100)}%">Umbral ${r.th}%</span><span>100%</span></div>
      ${r.ratio!==null&&r.ratio>100?'<div class="hint fail">La reparación supera el valor del equipo nuevo.</div>':''}
    </div>
    <div class="checks"><div><b class="${ok===null?'muted':ok?'pass':'fail'}">${ok===null?'–':ok?'✓':'✗'}</b><span>${r.ratio===null?'Falta el valor del equipo nuevo para comparar.':`La reparación cuesta el <b class="num" style="min-width:0">${r.ratio.toFixed(1)}%</b> del equipo nuevo. Tope: ${money(r.nv*r.th/100,cur)}.`}</span></div></div>
    ${r.ratio!==null&&r.repair>0?`<div class="margin ${r.v}">${ok?`<span>Margen disponible antes del tope</span><b class="num">${money(r.nv*r.th/100-r.repair,cur)}</b>`:`<span>Supera el tope por</span><b class="num">${money(r.repair-r.nv*r.th/100,cur)}</b>`}</div>`:''}
    ${r.label==='Evaluar'?'<div class="hint">Está cerca del tope: más del 75% del umbral permitido.</div>':''}
    <div class="breakdown">
      <div><span>Piezas a reemplazar</span><span>${r.count}</span></div>
      <div class="tot"><span>Total repuestos</span><span>${money(r.repair,cur)}</span></div>
      <div><span class="muted">Valor reposición</span><span class="muted">${r.nv?money(r.nv,cur):'Pendiente'}</span></div>
    </div>`;
  $('dock').innerHTML=`<div class="verdict ${r.v}" style="padding:0;border:0;background:none"><span class="v-label">${r.label}</span></div>
    <div style="text-align:right"><div class="num" style="font-weight:600">${money(r.repair,cur)}</div><div class="hint num">${r.ratio===null?'—':r.ratio.toFixed(0)+'% de reposición'}</div></div>`;
  if(DATA&&$('invSum'))renderInvSum();
}
function renderAll(){renderEqSelect();renderInfo();renderStage();renderParts();renderVerdict();renderReg();renderInv()}

/* ---------- Historial de reparaciones (Google Sheets vía Apps Script) ---------- */
const HURL=()=>String(DATA.historialURL||'').trim();
const CENTROS=()=>(Array.isArray(DATA.centros)&&DATA.centros.length)?DATA.centros:['Mina Providencia','Mina Sandra K','Mina Silencio'];
function renderReg(){
  const on=!!HURL();$('expPanel').hidden=!on;if(!on){$('histPanel').hidden=true;return}
  const xc=$('xCentro').value,xe=$('xEquipo').value;
  $('xCentro').innerHTML='<option value="">Todos</option>'+CENTROS().map(c=>`<option ${c===xc?'selected':''}>${esc(c)}</option>`).join('');
  $('xEquipo').innerHTML='<option value="">Todos</option>'+DATA.equipos.map(e=>`<option value="${esc(e.id)}" ${e.id===xe?'selected':''}>${esc(e.nombre)}</option>`).join('');
}
/* Clave del historial de una máquina: N° de activo SAP si se escribió; si no, el N° de máquina */
const histKey=()=>($('iActivo').value.trim()||$('iNum').value.trim()).toUpperCase();
async function loadHist(){
  const a=histKey();if(!a){imsg('Escribe el N° de máquina o el N° de activo.',true);return}
  $('histPanel').hidden=false;$('histTitle').textContent=a;$('histRows').innerHTML='<tr><td colspan="3" class="muted">Cargando…</td></tr>';$('histSum').innerHTML='';
  try{
    const r=await fetch(HURL()+(HURL().includes('?')?'&':'?')+'activo='+encodeURIComponent(a),{cache:'no-store'});
    const d=await r.json();const rows=d.rows||[];const e=eq(),cur=e.moneda;
    if(!rows.length){$('histRows').innerHTML='<tr><td colspan="3" class="muted">Este activo aún no tiene reparaciones registradas.</td></tr>';return}
    const tot=rows.reduce((s,x)=>s+n(x.total),0),yr=Date.now()-365*864e5;
    const tot12=rows.filter(x=>new Date(x.fecha).getTime()>=yr).reduce((s,x)=>s+n(x.total),0);
    const nv=n(e.valorReposicion);
    $('histSum').innerHTML=`<div><span>Reparaciones registradas</span><span>${rows.length}</span></div>
      <div><span>Gastado últimos 12 meses</span><span>${money(tot12,cur)}${nv?' · '+(tot12/nv*100).toFixed(0)+'%':''}</span></div>
      <div class="tot"><span>Gastado en total</span><span>${money(tot,cur)}${nv?' · '+(tot/nv*100).toFixed(0)+'% del equipo nuevo':''}</span></div>`;
    $('histRows').innerHTML=rows.map(x=>{const f=new Date(x.fecha);return `<tr><td class="num" style="white-space:nowrap">${isNaN(f)?esc(x.fecha):f.toLocaleDateString('es-CO')}</td>
      <td><div class="pname">${esc(x.decision||'')} · ${esc(x.dictamen||'')}</div><div class="psub">${x.centro?esc(x.centro)+' · ':''}${x.ot?'OT '+esc(x.ot)+' · ':''}${esc(x.responsable||'')}</div><div class="psub">${esc(x.piezas||'')}</div>${x.observaciones?`<div class="hint">${esc(x.observaciones)}</div>`:''}</td>
      <td class="num" style="text-align:right;white-space:nowrap">${money(n(x.total),cur)}</td></tr>`}).join('');
  }catch(err){$('histRows').innerHTML='<tr><td colspan="3" class="muted">No se pudo leer el historial. Revisa la conexión.</td></tr>'}
}
/* ---------- Inventario de máquinas (Google Sheets vía Apps Script, pestaña «Inventario») ---------- */
/* Cada organización es una mina: «02 - Mina Silencio» → código 02, mina Mina Silencio */
const ORG_DEF=['02 - Mina Silencio','04 - Mina Providencia','05 - Mina Sandra K'];
const ORGS=()=>((Array.isArray(DATA.organizaciones)&&DATA.organizaciones.length)?DATA.organizaciones:ORG_DEF).map(t=>{const m=String(t).match(/^\s*([^-–·]+?)\s*[-–·]\s*(.+)$/);
  return m?{code:m[1].trim(),name:m[2].trim(),label:m[1].trim()+' · '+m[2].trim()}:{code:String(t).trim(),name:String(t).trim(),label:String(t).trim()}});
const RKEY='evalrep.inv.recent';
const recent=()=>ls.get(RKEY)||[];
function orgOpts(cur,all){return (all?'<option value="">'+all+'</option>':'')+ORGS().map(o=>`<option value="${esc(o.code)}" ${o.code===cur?'selected':''}>${esc(o.label)}</option>`).join('')}
function renderInv(){
  const on=!!HURL();$('invOff').hidden=on;$('btnInv').disabled=!on;$('btnRep').disabled=!on;
  if(!ORGS().some(o=>o.code===V.org))V.org=ORGS()[0].code;
  $('iOrg').innerHTML=orgOpts(V.org);renderActivos();
  const po=$('pOrg').value;$('pOrg').innerHTML=orgOpts(po,'Todas');
  const pe=$('pEq').value;$('pEq').innerHTML='<option value="">Todos</option>'+DATA.equipos.map(e=>`<option value="${esc(e.id)}" ${e.id===pe?'selected':''}>${esc(e.nombre)}</option>`).join('');
  if(!$('iResp').value)$('iResp').value=V.resp||'';
  renderInvSum();renderRecent();
}
function renderActivos(){const e=eq(),og=ORGS().find(o=>o.code===$('iOrg').value)||ORGS()[0];
  $('activosList').innerHTML=(e.activos||[]).filter(a=>!a.centro||a.centro===og.name).map(a=>`<option value="${esc(a.numero)}">${esc(a.descripcion||'')}</option>`).join('')}
function renderInvSum(){
  const e=eq(),r=compute(e);
  const dec=$('iDec');if(r.count>0&&dec.value==='Sin intervención')dec.value='Reparar';else if(!r.count&&dec.value==='Reparar')dec.value='Sin intervención';
  $('invSum').innerHTML=`<div><span>Equipo</span><b>${esc(e.nombre)}${modelOf(e)?' · modelo '+esc(modelOf(e)):''}</b></div>
    <div><span>Repuestos a cambiar</span><b class="num">${r.count} · ${money(r.repair,e.moneda)}</b></div>
    <div><span>Dictamen</span><b class="v-${r.repair>0?r.v:'none'}">${r.repair>0?esc(r.label):'Sin repuestos'}</b></div>`;
}
function renderRecent(){
  const R=recent();$('invCount').textContent=R.length?R.length+' en este dispositivo':'';
  $('invRecent').innerHTML=R.length?`<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span class="hint" style="flex:1">Últimas registradas desde aquí</span><button class="btn sm" id="btnRecClr" title="Solo borra esta lista y el contador de este dispositivo; no toca la hoja de Google">Poner en cero</button></div><div class="tablewrap"><table><tbody>${R.slice(0,8).map(x=>`<tr><td class="num"><b>${esc(x.num)}</b></td><td><div class="pname one">${esc(x.equipo)}</div><div class="psub one">${esc(x.org)} · ${esc(x.centro)}</div></td><td class="ccost num">${money(n(x.total),'COP')}</td></tr>`).join('')}</tbody></table></div>`:'';
  /* Poner en cero: dos toques para evitar borrarlo por accidente. Solo afecta este dispositivo */
  const b=$('btnRecClr');if(b)b.onclick=()=>{if(!b.dataset.ok){b.dataset.ok='1';b.textContent='¿Seguro? Toca otra vez';setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent='Poner en cero'}},4000);return}
    ls.set(RKEY,[]);renderRecent();imsg('Contador en cero en este dispositivo. Los registros de la hoja no se borraron.')};
}
function imsg(t,bad){$('iMsg').textContent=t;$('iMsg').style.color=bad?'var(--bad)':''}
async function saveInv(){
  const e=eq(),r=compute(e),sel=visible(e).filter(isSel);
  const num=$('iNum').value.trim();
  if(!/^\d{4}$/.test(num)){imsg('El N° de máquina debe tener 4 dígitos.',true);$('iNum').focus();return}
  const resp=$('iResp').value.trim();if(!resp){imsg('Escribe quién registra.',true);$('iResp').focus();return}
  const og=ORGS().find(o=>o.code===$('iOrg').value)||ORGS()[0];
  const activo=$('iActivo').value.trim().toUpperCase(),ot=$('iOT').value.trim(),decision=$('iDec').value;
  const d={tipo:'inventario',numero:num,organizacion:og.code,centro:og.name,activo,ot,decision,equipo:e.nombre,equipoId:e.id,modelo:modelOf(e)||'',
    responsable:resp,estado:$('iEstado').value,dictamen:r.repair>0?r.label:'Sin repuestos',total:Math.round(r.repair),valorReposicion:r.nv,
    pct:r.ratio===null||!r.repair?'':+r.ratio.toFixed(1),umbral:r.th,moneda:e.moneda||'COP',
    piezas:sel.map(p=>`${p.plano} ${shortName(p.nombre)} x${selQty(p,e)}`).join('; '),
    piezasJSON:JSON.stringify(sel.map(p=>({n:p.plano,nombre:shortName(p.nombre),codigo:p.codigo||'',cant:selQty(p,e),precio:n(p.precio)}))),
    observaciones:$('iObs').value.trim()};
  const dup=recent().find(x=>x.num===num&&x.org===d.organizacion&&x.equipoId===e.id);
  if(dup&&!confirm(`La máquina ${num} (${d.organizacion}) ya se registró desde aquí el ${new Date(dup.fecha).toLocaleDateString('es-CO')}. ¿Registrarla otra vez? En el informe queda la más reciente.`))return;
  V.resp=resp;V.org=d.organizacion;saveV();
  $('btnInv').disabled=true;imsg('Guardando…');
  const body=JSON.stringify(d);
  try{await fetch(HURL(),{method:'POST',body,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
  catch(err){try{await fetch(HURL(),{method:'POST',body,mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'}})}catch(e2){$('btnInv').disabled=false;imsg('No se pudo guardar. Revisa la conexión e inténtalo de nuevo.',true);return}}
  /* Si lleva repuestos, también queda en el historial de reparaciones (pestaña Historial) */
  if(r.repair>0){
    const h=JSON.stringify({centro:og.name,activo:activo||num,equipo:e.nombre,equipoId:e.id,ot,responsable:resp,decision,dictamen:r.label,total:Math.round(r.repair),
      valorReposicion:r.nv,pct:r.ratio===null?'':+r.ratio.toFixed(1),umbral:r.th,piezas:d.piezas,observaciones:'Máquina '+num+(d.observaciones?' · '+d.observaciones:'')});
    try{await fetch(HURL(),{method:'POST',body:h,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
    catch(err){try{await fetch(HURL(),{method:'POST',body:h,mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'}})}catch(e2){}}
  }
  const R=recent();R.unshift({num,org:d.organizacion,centro:d.centro,equipo:e.nombre,equipoId:e.id,total:d.total,dictamen:d.dictamen,fecha:new Date().toISOString()});ls.set(RKEY,R.slice(0,200));
  $('btnInv').disabled=false;imsg(`Máquina ${num} registrada${r.repair>0?' en el inventario y en el historial de reparaciones':''}. Lista para la siguiente.`);
  $('iNum').value='';$('iObs').value='';$('iActivo').value='';$('iOT').value='';$('iEstado').selectedIndex=0;$('iDec').selectedIndex=0;$('histPanel').hidden=true;
  e.piezas.forEach(p=>delete V.sel[p.id]);BUB=null;saveV();renderStage();renderParts();renderVerdict();renderRecent();$('iNum').focus();
}
/* Filtros del informe. El buscador acepta varios valores separados por coma o espacio y busca en N° de máquina, activo y OT */
function repFilters(){
  const q=$('pQ').value,o=$('pOrg').value,eqId=$('pEq').value,est=$('pEst').value,dec=$('pDec').value,de=$('pDesde').value,ha=$('pHasta').value,solo=$('pSolo').checked;
  const og=ORGS().find(x=>x.code===o),e=DATA.equipos.find(x=>x.id===eqId);
  const toks=q.split(/[,;\s]+/).map(t=>t.trim().toUpperCase()).filter(Boolean);
  const hit=vals=>!toks.length||toks.some(t=>vals.some(v=>String(v??'').toUpperCase().includes(t)));
  const inDate=x=>{const f=String(x.fecha).slice(0,10);return (!de||f>=de)&&(!ha||f<=ha)};
  const fd=s=>new Date(s+'T12:00').toLocaleDateString('es-CO');
  const label=[toks.length?'Búsqueda: '+toks.join(', '):'',og?'Organización: '+og.label:'Todas las organizaciones',e?'Equipo: '+e.nombre:'',est?'Estado: '+est:'',dec?'Decisión: '+dec:'',
    (de||ha)?`Fechas: ${de?fd(de):'inicio'} a ${ha?fd(ha):'hoy'}`:'Todas las fechas',solo?'Solo con repuestos':''].filter(Boolean);
  return {label,inDate,
    inv:x=>(!o||x.organizacion===o)&&(!eqId||x.equipoId===eqId)&&(!est||x.estado===est)&&(!dec||x.decision===dec)&&(!solo||n(x.total)>0)&&hit([x.numero,x.activo,x.ot]),
    rep:x=>inDate(x)&&(!og||x.centro===og.name)&&(!e||x.equipoId===eqId||x.equipo===e.nombre)&&(!dec||x.decision===dec)&&(!solo||n(x.total)>0)
      &&hit([x.activo,x.ot,(String(x.observaciones||'').match(/M[aá]quina (\d+)/)||[])[1]])};
}
function pmsg(t,bad){$('pMsg').textContent=t;$('pMsg').style.color=bad?'var(--bad)':''}
async function openReport(){
  pmsg('Leyendo inventario…');$('btnRep').disabled=true;
  try{
    const r=await fetch(HURL()+(HURL().includes('?')?'&':'?')+'inventario=1',{cache:'no-store'});const d=await r.json();
    if(!d.inventario){pmsg('Actualiza el código de Apps Script a la versión nueva para ver el inventario.',true);return}
    const F=repFilters();
    /* Fechas primero; luego el registro más reciente de cada máquina; luego el resto de filtros (así el estado es el actual) */
    let rows=(d.rows||[]).filter(F.inDate);
    const last={};rows.forEach(x=>{const k=x.organizacion+'|'+x.numero+'|'+x.equipoId;if(!last[k]||new Date(x.fecha)>new Date(last[k].fecha))last[k]=x});
    const dupN=rows.length-Object.keys(last).length;rows=Object.values(last).filter(F.inv);
    /* Reparaciones registradas (pestaña Historial) con los mismos filtros */
    let reps=[];
    try{const r2=await fetch(HURL()+(HURL().includes('?')?'&':'?')+'todos=1',{cache:'no-store'});const d2=await r2.json();reps=(d2.rows||[]).filter(F.rep)}catch(e){}
    if(!rows.length&&!reps.length){pmsg('No hay máquinas ni reparaciones con esos filtros.',true);return}
    showReport(rows,{label:F.label,dupN,reps});pmsg(`${rows.length} máquina${rows.length===1?'':'s'}${reps.length?` y ${reps.length} reparaci${reps.length===1?'ón':'ones'}`:''}.`);
  }catch(err){pmsg('No se pudo leer el inventario. Revisa la conexión.',true)}
  finally{$('btnRep').disabled=!HURL()}
}
function showReport(rows,f){
  const M=v=>money(n(v),'COP'),fd=x=>{const t=new Date(x);return isNaN(t)?esc(x):t.toLocaleDateString('es-CO')};
  rows.sort((a,b)=>(a.organizacion||'').localeCompare(b.organizacion||'')||(a.centro||'').localeCompare(b.centro||'')||String(a.numero).localeCompare(String(b.numero)));
  const tot=rows.reduce((s,x)=>s+n(x.total),0),cnt=k=>rows.filter(x=>x.estado===k).length,dic=k=>rows.filter(x=>x.dictamen===k).length;
  const grp={};rows.forEach(x=>{const k=(x.organizacion||'—')+'|'+(x.centro||'—');const g=grp[k]||(grp[k]={org:x.organizacion||'—',centro:x.centro||'—',m:0,op:0,rep:0,fs:0,t:0});g.m++;g.t+=n(x.total);if(x.estado==='Operativa')g.op++;else if(x.estado==='En reparación')g.rep++;else if(x.estado==='Fuera de servicio')g.fs++});
  const filt=f.label.map(esc).join(' · ');
  const det=rows.filter(x=>n(x.total)>0).map(x=>{let ps=[];try{ps=JSON.parse(x.piezasJSON||'[]')}catch(e){}
    const body=ps.length?ps.map(p=>`<tr><td class="c">${esc(p.n)}</td><td>${esc(p.nombre)}</td><td class="m">${esc(p.codigo)}</td><td class="c">${esc(p.cant)}</td><td class="r">${M(n(p.precio)*n(p.cant))}</td></tr>`).join(''):`<tr><td colspan="5">${esc(x.piezas||'')}</td></tr>`;
    return `<div class="rp-det"><h4>Máquina ${esc(x.numero)} · ${esc(x.equipo)} <span>${esc(x.organizacion)} · ${esc(x.centro)} · ${esc(x.dictamen)}</span></h4>
      <table><thead><tr><th class="c">N°</th><th>Repuesto</th><th>Código</th><th class="c">Cant.</th><th class="r">Costo</th></tr></thead><tbody>${body}</tbody>
      <tfoot><tr><td colspan="4">Total repuestos${x.pct!==''&&x.pct!=null?' · '+n(x.pct).toFixed(1)+'% del equipo nuevo':''}</td><td class="r">${M(x.total)}</td></tr></tfoot></table></div>`}).join('');
  $('report').innerHTML=`<div class="rp-bar"><b>Informe de inventario</b><span class="rp-sp"></span><button class="btn primary" id="rpPrint">Imprimir o guardar PDF</button><button class="btn" id="rpClose">Cerrar</button></div>
  <div class="rp-doc">
    <header class="rp-h"><div><h1>Informe de inventario de máquinas</h1><p>${filt}</p></div><div class="rp-meta">Generado el ${new Date().toLocaleString('es-CO',{dateStyle:'long',timeStyle:'short'})}</div></header>
    <section class="rp-kpi">
      <div><span>Máquinas inventariadas</span><b>${rows.length}</b></div>
      <div><span>Operativas</span><b>${cnt('Operativa')}</b></div>
      <div><span>En reparación</span><b>${cnt('En reparación')}</b></div>
      <div><span>Fuera de servicio</span><b>${cnt('Fuera de servicio')}</b></div>
      <div><span>Total repuestos</span><b>${M(tot)}</b></div>
    </section>
    <p class="rp-note">Dictamen: ${dic('Viable')} ${dic('Viable')===1?'viable':'viables'} · ${dic('Evaluar')} para evaluar · ${dic('No viable')} no ${dic('No viable')===1?'viable':'viables'} · ${dic('Sin repuestos')} sin repuestos.${f.dupN?(f.dupN===1?' Una máquina se registró más de una vez; se muestra su registro más reciente.':` ${f.dupN} máquinas se registraron más de una vez; se muestra el registro más reciente de cada una.`):''}</p>
    <h3>Resumen por organización / mina</h3>
    <table><thead><tr><th>Organización / mina</th><th class="c">Máquinas</th><th class="c">Operativas</th><th class="c">En reparación</th><th class="c">Fuera de servicio</th><th class="r">Total repuestos</th></tr></thead>
    <tbody>${Object.values(grp).map(g=>`<tr><td>${esc(g.org)} · ${esc(g.centro)}</td><td class="c">${g.m}</td><td class="c">${g.op}</td><td class="c">${g.rep}</td><td class="c">${g.fs}</td><td class="r">${M(g.t)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td><td class="c">${rows.length}</td><td class="c">${cnt('Operativa')}</td><td class="c">${cnt('En reparación')}</td><td class="c">${cnt('Fuera de servicio')}</td><td class="r">${M(tot)}</td></tr></tfoot></table>
    <h3>Listado de máquinas</h3>
    <table><thead><tr><th>N° máquina</th><th>Equipo</th><th>Organización / mina</th><th>Fecha</th><th>Responsable</th><th>Estado</th><th>Dictamen</th><th class="r">Repuestos</th></tr></thead>
    <tbody>${rows.map(x=>`<tr><td class="m"><b>${esc(x.numero)}</b></td><td>${esc(x.equipo)}${x.modelo?' · '+esc(x.modelo):''}</td><td>${esc(x.organizacion)} · ${esc(x.centro)}</td><td>${fd(x.fecha)}</td><td>${esc(x.responsable)}</td><td>${esc(x.estado)}</td><td class="d-${esc(String(x.dictamen).replace(/\s+/g,'-').toLowerCase())}">${esc(x.dictamen)}</td><td class="r">${M(x.total)}</td></tr>${x.observaciones?`<tr class="obs"><td></td><td colspan="7">Obs.: ${esc(x.observaciones)}</td></tr>`:''}`).join('')}</tbody></table>
    ${det?`<h3>Detalle de repuestos por máquina</h3>${det}`:''}
    ${f.reps&&f.reps.length?`<h3>Reparaciones registradas</h3>
    <p class="rp-note">${f.reps.length} ${f.reps.length===1?'reparación registrada':'reparaciones registradas'} · total repuestos ${M(f.reps.reduce((s,x)=>s+n(x.total),0))}.</p>
    <table><thead><tr><th>Fecha</th><th>N° activo</th><th>Equipo</th><th>Centro de trabajo</th><th>OT</th><th>Responsable</th><th>Decisión</th><th>Dictamen</th><th class="r">Repuestos</th></tr></thead>
    <tbody>${f.reps.slice().sort((a,b)=>new Date(b.fecha)-new Date(a.fecha)).map(x=>`<tr><td>${fd(x.fecha)}</td><td class="m"><b>${esc(x.activo)}</b></td><td>${esc(x.equipo)}</td><td>${esc(x.centro||'')}</td><td class="m">${esc(x.ot||'')}</td><td>${esc(x.responsable||'')}</td><td>${esc(x.decision||'')}</td><td class="d-${esc(String(x.dictamen||'').replace(/\s+/g,'-').toLowerCase())}">${esc(x.dictamen||'')}</td><td class="r">${M(x.total)}</td></tr>${x.piezas?`<tr class="obs"><td></td><td colspan="8">Repuestos: ${esc(x.piezas)}</td></tr>`:''}`).join('')}</tbody></table>`:''}
    <section class="rp-firmas"><div>Elaboró</div><div>Revisó</div><div>Aprobó</div></section>
  </div>`;
  $('report').hidden=false;document.body.classList.add('printing');scrollTo(0,0);
  $('rpPrint').onclick=()=>window.print();$('rpClose').onclick=()=>{$('report').hidden=true;document.body.classList.remove('printing')};
}
$('btnInv').onclick=saveInv;$('btnRep').onclick=openReport;
$('pQ').addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!$('btnRep').disabled)openReport()});
$('btnRepClr').onclick=()=>{['pQ','pDesde','pHasta'].forEach(k=>$(k).value='');['pOrg','pEq','pEst','pDec'].forEach(k=>$(k).selectedIndex=0);$('pSolo').checked=false;pmsg('')};$('iOrg').addEventListener('change',renderActivos);
$('iNum').addEventListener('input',ev=>{const v=ev.target.value.replace(/\D/g,'').slice(0,4);if(v!==ev.target.value)ev.target.value=v});

function loadXLSX(){return window.XLSX?Promise.resolve(window.XLSX):new Promise((ok,ko)=>{const sc=document.createElement('script');
  sc.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';sc.onload=()=>ok(window.XLSX);sc.onerror=()=>ko(new Error('xlsx'));document.head.appendChild(sc)})}
function xmsg(t,bad){$('xMsg').textContent=t;$('xMsg').style.color=bad?'var(--bad)':''}
$('btnExport').onclick=async()=>{
  xmsg('Leyendo historial…');$('btnExport').disabled=true;
  try{
    const r=await fetch(HURL()+(HURL().includes('?')?'&':'?')+'todos=1',{cache:'no-store'});const d=await r.json();
    if(!d.version){xmsg('Actualiza el código de Apps Script a la versión nueva para poder descargar todo el historial.',true);return}
    const c=$('xCentro').value,eid=$('xEquipo').value,de=$('xDesde').value,ha=$('xHasta').value;
    const rows=(d.rows||[]).filter(x=>{const f=String(x.fecha).slice(0,10);
      return (!c||x.centro===c)&&(!eid||x.equipoId===eid)&&(!de||f>=de)&&(!ha||f<=ha)});
    if(!rows.length){xmsg('No hay reparaciones con esos filtros.',true);return}
    const det=rows.map(x=>({'Fecha':new Date(x.fecha),'Centro de trabajo':x.centro||'','N° activo':String(x.activo),'Equipo':x.equipo,'OT / aviso':x.ot||'',
      'Responsable':x.responsable||'','Decisión':x.decision||'','Dictamen':x.dictamen||'','Total repuestos':n(x.total),'Valor reposición':n(x.valorReposicion),
      '% de reposición':x.pct===''?'':n(x.pct)/100,'Umbral %':n(x.umbral)/100,'Piezas':x.piezas||'','Observaciones':x.observaciones||''}));
    const byA={};rows.forEach(x=>{const k=x.activo+'|'+(x.centro||'');const a=byA[k]||(byA[k]={'Centro de trabajo':x.centro||'','N° activo':String(x.activo),'Equipo':x.equipo,'Reparaciones':0,'Total gastado':0,'Valor reposición':n(x.valorReposicion),'Última reparación':null});
      a['Reparaciones']++;a['Total gastado']+=n(x.total);const f=new Date(x.fecha);if(!a['Última reparación']||f>a['Última reparación'])a['Última reparación']=f});
    const resA=Object.values(byA).map(a=>Object.assign(a,{'% del equipo nuevo':a['Valor reposición']?a['Total gastado']/a['Valor reposición']:''})).sort((a,b)=>b['Total gastado']-a['Total gastado']);
    const byC={};rows.forEach(x=>{const k=x.centro||'Sin centro';const a=byC[k]||(byC[k]={'Centro de trabajo':k,'Reparaciones':0,'Activos distintos':new Set(),'Total gastado':0});a['Reparaciones']++;a['Activos distintos'].add(x.activo);a['Total gastado']+=n(x.total)});
    const resC=Object.values(byC).map(a=>Object.assign(a,{'Activos distintos':a['Activos distintos'].size}));
    let XL;try{XL=await loadXLSX()}catch(e){XL=null}
    const stamp=new Date().toISOString().slice(0,10);
    if(XL){
      const wb=XL.utils.book_new();
      const add=(data,name,widths,money,pct)=>{const ws=XL.utils.json_to_sheet(data,{cellDates:true});ws['!cols']=widths.map(w=>({wch:w}));
        const rg=XL.utils.decode_range(ws['!ref']);const hdr=Object.keys(data[0]);
        for(let R=1;R<=rg.e.r;R++)hdr.forEach((h,C)=>{const cell=ws[XL.utils.encode_cell({r:R,c:C})];if(!cell)return;
          if(money.includes(h)&&cell.t==='n')cell.z='"$"#,##0';if(pct.includes(h)&&cell.t==='n')cell.z='0.0%';if(cell.t==='d')cell.z='dd/mm/yyyy'});
        XL.utils.book_append_sheet(wb,ws,name)};
      add(det,'Detalle',[12,18,14,30,14,18,16,12,16,16,14,10,60,40],['Total repuestos','Valor reposición'],['% de reposición','Umbral %']);
      add(resA,'Resumen por activo',[18,14,30,13,16,16,16,16],['Total gastado','Valor reposición'],['% del equipo nuevo']);
      add(resC,'Resumen por centro',[20,13,16,16],['Total gastado'],[]);
      XL.writeFile(wb,`historial-costos-${stamp}.xlsx`);
    }else{
      const hdr=Object.keys(det[0]);const csv=[hdr.join(';')].concat(det.map(o=>hdr.map(h=>{let v=o[h];if(v instanceof Date)v=v.toLocaleDateString('es-CO');return '"'+String(v).replace(/"/g,'""')+'"'}).join(';'))).join('\r\n');
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download=`historial-costos-${stamp}.csv`;document.body.appendChild(a);a.click();a.remove();
    }
    xmsg(`Descargadas ${rows.length} reparaciones.`);
  }catch(err){xmsg('No se pudo leer el historial. Revisa la conexión.',true)}
  finally{$('btnExport').disabled=false}
};
/* Al escribir un N° de activo conocido, se elige solo su equipo y su mina */
$('iActivo').addEventListener('change',()=>{const a=$('iActivo').value.trim().toUpperCase();
  for(const e of DATA.equipos){const f=(e.activos||[]).find(x=>String(x.numero).toUpperCase()===a);
    if(f){const og=ORGS().find(o=>o.name===f.centro);if(og){V.org=og.code;$('iOrg').value=og.code;saveV()}
      if(e.id!==eq().id){const keep={n:$('iNum').value,r:$('iResp').value,o:$('iOT').value,s:$('iObs').value};V.current=e.id;saveV();renderAll();$('iActivo').value=a;$('iNum').value=keep.n;$('iResp').value=keep.r;$('iOT').value=keep.o;$('iObs').value=keep.s}
      else renderActivos();return}}});
$('btnHist').onclick=loadHist;

$('eqSelect').onchange=ev=>{V.current=ev.target.value;BUB=null;saveV();renderAll()};
$('eqModel').onchange=ev=>{V.model[eq().id]=ev.target.value;BUB=null;saveV();renderAll()};
$('zIn').onclick=()=>{V.zoom=Math.min(3,+(V.zoom+0.5).toFixed(1));saveV();renderStage()};
$('zOut').onclick=()=>{V.zoom=Math.max(1,+(V.zoom-0.5).toFixed(1));saveV();renderStage()};
$('sortSeg').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;V.sortBy=b.dataset.s;saveV();renderParts()});
$('q').addEventListener('input',ev=>{Q=ev.target.value;renderParts()});
$('qClear').onclick=()=>{Q='';$('q').value='';renderParts();$('q').focus()};
$('viewSeg').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;V.only=b.dataset.v;saveV();renderParts()});
$('btnClearSel').onclick=()=>{eq().piezas.forEach(p=>delete V.sel[p.id]);saveV();renderStage();renderParts();renderVerdict()};
$('bub').addEventListener('click',ev=>{
  const qd=ev.target.closest('[data-qd]');if(qd){const p=eq().piezas.find(x=>x.id===BUB);if(p)setQty(p,+qd.dataset.qd);return}
  if(ev.target.closest('[data-bx]')){BUB=null;renderStage();return}
  if(ev.target.closest('[data-bt]')){const p=eq().piezas.find(x=>x.id===BUB);if(p)toggleSel(p)}});
$('stage').addEventListener('scroll',placeBub);
$('stage').addEventListener('click',ev=>{
  const pin=ev.target.closest('.pin');BUB=pin&&pin.dataset.id!==BUB?pin.dataset.id:null;renderStage()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&BUB){BUB=null;renderStage()}});
$('partRows').addEventListener('click',ev=>{const qd=ev.target.closest('[data-qd]');if(qd){const p=eq().piezas.find(x=>x.id===qd.closest('[data-qid]').dataset.qid);if(p)setQty(p,+qd.dataset.qd);return}
  if(ev.target.closest('.qstep'))return;const tr=ev.target.closest('[data-tog]')||ev.target.closest('tr.part');if(!tr)return;const id=tr.dataset.tog||tr.dataset.id;toggleSel(eq().piezas.find(p=>p.id===id));
  const pe=$('stage').querySelector(`.pin[data-id="${CSS.escape(id)}"]`);if(pe){pe.classList.add('flash');setTimeout(()=>pe.classList.remove('flash'),1300)}});

/* Busca los datos en datos/equipos.json y, si no está, en equipos.json en la raíz */
const getJSON=u=>fetch(u,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status+' en '+u);return r.json()});
getJSON('equipos.json').catch(()=>getJSON('datos/equipos.json')).then(d=>{
  if(!d||!Array.isArray(d.equipos)||!d.equipos.length)throw new Error('sin equipos');
  d.equipos.forEach(e=>{e.piezas=e.piezas||[];e.piezas.forEach((p,i)=>{if(!p.id)p.id=e.id+'-'+i})});
  DATA=d;$('loading').hidden=true;$('main').hidden=false;
  $('updatedLbl').textContent=d.actualizado?'Precios actualizados el '+d.actualizado+'.':'';
  renderAll();
}).catch(err=>{
  $('loading').hidden=true;$('error').hidden=false;
  $('error').textContent='No se pudieron cargar los datos de los equipos. Si acabas de editar datos/equipos.json, revisa que no falte una coma o una llave. ('+err.message+')';
});
})();
