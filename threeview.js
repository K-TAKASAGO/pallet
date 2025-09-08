
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.161/examples/jsm/controls/OrbitControls.js';
const panel=document.getElementById('panel-3d'); const canvas=document.getElementById('three-canvas'); const selPallet=document.getElementById('sel-pallet'); const selBG=document.getElementById('sel-bg');
let renderer, scene, camera, controls, currentGroup;

function initThree(){ renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true}); onResize(); window.addEventListener('resize', onResize);
  scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(45, canvas.clientWidth/canvas.clientHeight, 1, 100000); camera.position.set(1200,900,1200);
  controls=new OrbitControls(camera, renderer.domElement); controls.enableDamping=true; controls.target.set(0,0,0);
  addLights(); setBG(selBG.value); animate();
}
function setBG(mode){ renderer.setClearColor(mode==='light'?0xf7f7f7:0x0b1020,1.0); }
function addLights(){ const amb=new THREE.AmbientLight(0xffffff,0.7); scene.add(amb); const dir=new THREE.DirectionalLight(0xffffff,0.6); dir.position.set(1,2,1).multiplyScalar(2000); scene.add(dir); }
function onResize(){ const rect=canvas.getBoundingClientRect(); const w=rect.width||canvas.clientWidth||800; const h=rect.height||500; renderer?.setSize(w,h,false); if(camera){ camera.aspect=w/h; camera.updateProjectionMatrix(); } }
function clearGroup(){ if(currentGroup){ scene.remove(currentGroup); currentGroup.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material){ if(Array.isArray(o.material)) o.material.forEach(m=>m.dispose()); else o.material.dispose(); } }); currentGroup=null; } }
function buildPalletGroup(plan, palletSize){
  const g=new THREE.Group(); const W=palletSize.W, D=palletSize.D;
  const grid=new THREE.GridHelper(Math.max(W,D)*2, 20, 0x334155, 0x223344); grid.rotateX(Math.PI/2); g.add(grid);
  const palGeo=new THREE.PlaneGeometry(W,D); const palMat=new THREE.MeshStandardMaterial({color:0x283649, side:THREE.DoubleSide}); const pal=new THREE.Mesh(palGeo,palMat); pal.rotateX(-Math.PI/2); pal.position.set(W/2,0,D/2); g.add(pal);
  let zBase=0; for(const layer of plan.layers){ const layerHeight=Math.max(1, layer.height||0); for(const it of layer.items){ const boxGeo=new THREE.BoxGeometry(it.w, it.h||100, it.d); const mat=new THREE.MeshStandardMaterial({color:0x5AA6F1,metalness:0,roughness:0.9}); const mesh=new THREE.Mesh(boxGeo,mat); mesh.position.set(it.x+it.w/2, zBase+(it.h||100)/2, it.y+it.d/2); g.add(mesh); const edges=new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({color:0x93c5fd})); edges.position.copy(mesh.position); g.add(edges);} zBase+=layerHeight; }
  const axes=new THREE.AxesHelper(400); axes.position.set(0,0,0); g.add(axes);
  return g;
}
function updatePalletOptions(plans){ selPallet.innerHTML=""; plans.pallets.forEach((p,idx)=>{ const opt=document.createElement('option'); opt.value=String(idx); opt.textContent=`${p.id}（層${p.layers.length}）`; selPallet.appendChild(opt); }); }
function renderSelected(){ if(!window.__PLANS__) return; const plans=window.__PLANS__; const idx=parseInt(selPallet.value||"0",10)||0; const pal=plans.pallets[idx]; clearGroup(); currentGroup=buildPalletGroup(pal, plans.palletSize); scene.add(currentGroup); const W=plans.palletSize.W, D=plans.palletSize.D; const maxDim=Math.max(W,D, pal.layers.reduce((s,l)=>s+(l.height||0),0)); camera.position.set(maxDim*1.1, maxDim*0.8, maxDim*1.1); controls.target.set(W/2,0,D/2); controls.update(); }
function animate(){ requestAnimationFrame(animate); controls.update(); renderer.render(scene,camera); }

window.addEventListener('request-3d-refresh', ()=>{ if(!renderer) initThree(); if(!window.__PLANS__) return; updatePalletOptions(window.__PLANS__); if(selPallet.options.length>0) selPallet.selectedIndex=0; renderSelected(); });
selPallet.addEventListener('change', renderSelected);
selBG.addEventListener('change', ()=>{ setBG(selBG.value); });
