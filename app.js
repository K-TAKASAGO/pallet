
const $ = (q) => document.querySelector(q);
const $$ = (q) => Array.from(document.querySelectorAll(q));

const defaultBoxes = [
  {sku:"A", w:400, d:300, h:300, qty:10, stack:"any", assigned:""},
  {sku:"B", w:550, d:350, h:250, qty:6, stack:"same", assigned:""},
  {sku:"C", w:300, d:300, h:200, qty:12, stack:"none", assigned:""}
];

function addBoxRow(b){
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input value="${b.sku}" class="sku"></td>
    <td><input type="number" value="${b.w}" class="w" min="10"></td>
    <td><input type="number" value="${b.d}" class="d" min="10"></td>
    <td><input type="number" value="${b.h}" class="h" min="10"></td>
    <td><input type="number" value="${b.qty}" class="qty" min="0"></td>
    <td>
      <select class="stack">
        <option value="any" ${b.stack==="any"?"selected":""}>段積み可</option>
        <option value="same" ${b.stack==="same"?"selected":""}>同サイズのみ段積み可</option>
        <option value="none" ${b.stack==="none"?"selected":""}>段積み不可</option>
      </select>
    </td>
    <td><input value="${b.assigned||""}" class="assigned" placeholder="例: P1"></td>
    <td><button class="del">削除</button></td>
  `;
  tr.querySelector('.del').onclick=()=>tr.remove();
  $('#tbl-boxes tbody').appendChild(tr);
}
function readBoxes(){
  return $$('#tbl-boxes tbody tr').map(tr=>{
    const g = (sel)=>tr.querySelector(sel).value;
    return { sku:g('.sku'), w:+g('.w'), d:+g('.d'), h:+g('.h'), qty:+g('.qty'), stack:g('.stack'), assigned:g('.assigned').trim() };
  }).filter(b=>b.qty>0);
}
function initUI(){
  defaultBoxes.forEach(addBoxRow);
  $('#btn-add-box').onclick=()=>addBoxRow({sku:"NEW", w:300, d:300, h:300, qty:1, stack:"any", assigned:""});
  $('#btn-clear').onclick=()=>{$('#tbl-boxes tbody').innerHTML=''; $('#summary').textContent=''; $('#palettes').innerHTML=''; window.__PLANS__=null; };
  $('#btn-run').onclick=runPlanner;
  $('#btn-export').onclick=()=>{
    const data = collectScenario();
    const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='scenario.json'; a.click();
  };
  $('#btn-import').onclick=()=>$('#file-import').click();
  $('#file-import').onchange=(e)=>{
    const f=e.target.files[0]; if(!f) return;
    f.text().then(t=>{
      try{
        const s=JSON.parse(t);
        $('#palW').value=s.pallet.w; $('#palD').value=s.pallet.d; $('#palH').value=s.pallet.h;
        $('#allowRotate').checked=!!s.allowRotate;
        $('#tbl-boxes tbody').innerHTML='';
        s.boxes.forEach(addBoxRow);
      }catch(err){ alert('JSON読込エラー: '+err.message); }
    });
  };
  $('#btn-3d').onclick=()=>{
    const panel = $('#panel-3d');
    if(!window.__PLANS__){ alert('先に「最適プラン提案」を実行してください。'); return; }
    panel.classList.remove('hidden');
    window.dispatchEvent(new CustomEvent('request-3d-refresh', {}));
  };
  $('#btn-close-3d').onclick=()=>$('#panel-3d').classList.add('hidden');
}

function collectScenario(){
  return {
    pallet:{ w:+$('#palW').value, d:+$('#palD').value, h:+$('#palH').value },
    allowRotate: $('#allowRotate').checked,
    method: $('#method').value,
    objective: $('#objective').value,
    boxes: readBoxes()
  };
}

// minimal packers (shelf only to keep size small in this fallback; enough for demo)
class Item{ constructor(id, sku, w, d, h, assigned){ this.id=id; this.sku=sku; this.w=w; this.d=d; this.h=h; this.assigned=assigned||""; } }
class LayerResult{ constructor(i){ this.layerIndex=i; this.items=[]; this.areaUsed=0; this.height=0; } }
class PalletPlan{ constructor(id,W,D,H){ this.id=id; this.W=W; this.D=D; this.H=H; this.layers=[]; this.heightUsed=0; } }

function makeUnits(boxes){ const arr=[]; let id=1; for(const b of boxes){ for(let i=0;i<b.qty;i++) arr.push(new Item(id++, b.sku,b.w,b.d,b.h,b.assigned)); } return arr; }
function sortUnits(units){ return units.sort((a,b)=> (Math.max(b.w,b.d)-Math.max(a.w,a.d)) || ((b.w*b.d)-(a.w*a.d)) || (b.h-a.h)); }

function shelfPack(W,D, items, allowRotate){
  const placed=[]; let x=0,y=0,rowH=0;
  for(const it of items){
    let w=it.w, d=it.d;
    if(allowRotate && w>d && w<=D && d<=W){ [w,d]=[d,w]; }
    if(x+w>W){ x=0; y+=rowH; rowH=0; }
    if(y+d>D) break;
    placed.push({id:it.id, sku:it.sku, x, y, w, d, h:it.h});
    x+=w; rowH=Math.max(rowH,d);
  }
  return placed;
}

function packByShelf(W,D,units,allowRotate){
  const result=[]; let remaining=units.slice(); let i=0;
  while(remaining.length>0){
    const layer=new LayerResult(i++);
    const items=sortUnits(remaining);
    const placed=shelfPack(W,D,items,allowRotate);
    if(placed.length===0) break;
    layer.items=placed;
    layer.areaUsed=placed.reduce((s,p)=>s+p.w*p.d,0);
    layer.height=placed.reduce((m,p)=>Math.max(m,p.h||0),0);
    result.push(layer);
    const ids=new Set(placed.map(p=>p.id));
    remaining=remaining.filter(u=>!ids.has(u.id));
  }
  return {layers:result, remaining};
}

function runPlanner(){
  const s=collectScenario(); const W=s.pallet.w, D=s.pallet.d, H=s.pallet.h;
  let units=makeUnits(s.boxes);
  let rest=units.slice(); const pallets=[]; let pIndex=1;
  while(rest.length>0){
    const {layers, remaining}=packByShelf(W,D,rest,s.allowRotate);
    if(layers.length===0) break;
    const pal=new PalletPlan("P"+(pIndex++),W,D,H); pal.layers=layers; pal.heightUsed=layers.reduce((h,l)=>h+l.height,0);
    pallets.push(pal); rest=remaining; if(pIndex>2000) break;
  }
  renderSummary([{method:'shelf', stats:{palletCount:pallets.length,totalLayers:pallets.reduce((s,p)=>s+p.layers.length,0),avgUtil:'-',totalAreaUsed:0}}], 'shelf');
  renderPalettes(pallets, W,D);
  window.__PLANS__={pallets, palletSize:{W,D,H}};
  window.dispatchEvent(new CustomEvent('request-3d-refresh', {}));
}

function renderSummary(plans, chosenMethod){
  let text=""; for(const p of plans){ text+=`方式: ${p.method} | パレット: ${p.stats.palletCount} | 総レイヤー数: ${p.stats.totalLayers}\n`; }
  text+=`\n採用プラン: ${chosenMethod}\n`; document.getElementById('summary').textContent=text;
}
function renderPalettes(pallets,W,D){
  const wrap=document.getElementById('palettes'); wrap.innerHTML="";
  pallets.forEach((pal)=>{
    const card=document.createElement('div'); card.className='pallet-card';
    const title=document.createElement('div'); title.innerHTML=`<div class="badge">ID: ${pal.id}</div><div class="badge">層: ${pal.layers.length}</div>`; card.appendChild(title);
    const canvas=document.createElement('canvas'); canvas.width=600; canvas.height=Math.round(600*(D/W)); const ctx=canvas.getContext('2d'); drawLayer(ctx,W,D,pal.layers[0]?.items||[],`Layer 1 / ${pal.layers.length}`); card.appendChild(canvas);
    const thumbs=document.createElement('div'); thumbs.className='canvas-wrap';
    pal.layers.forEach((ly,i)=>{ const t=document.createElement('div'); t.className='layer-thumb'+(i===0?' active':''); t.textContent=`L${i+1}(${ly.items.length})`; t.onclick=()=>{document.querySelectorAll('.layer-thumb').forEach(el=>el.classList.remove('active')); t.classList.add('active'); drawLayer(ctx,W,D,ly.items,`Layer ${i+1} / ${pal.layers.length}`);}; thumbs.appendChild(t); });
    card.appendChild(thumbs); wrap.appendChild(card);
  });
}
function drawLayer(ctx,W,D,items,label){
  const w=ctx.canvas.width,h=ctx.canvas.height; ctx.clearRect(0,0,w,h); ctx.strokeStyle='#334155'; ctx.lineWidth=2; ctx.strokeRect(1,1,w-2,h-2);
  const sx=(w-8)/W, sy=(h-8)/D;
  for(const it of items){ const x=4+it.x*sx, y=4+it.y*sy, rw=it.w*sx, rh=it.d*sy; ctx.fillStyle='#1f6feb22'; ctx.fillRect(x,y,rw,rh); ctx.strokeStyle='#93c5fd'; ctx.lineWidth=1.5; ctx.strokeRect(x,y,rw,rh); ctx.fillStyle='#cbd5e1'; ctx.font='12px system-ui'; ctx.fillText(`${it.sku}`, x+4, y+14); }
  ctx.fillStyle='#94a3b8'; ctx.font='12px system-ui'; ctx.fillText(label, 8, h-8);
}
window.addEventListener('DOMContentLoaded', initUI);
