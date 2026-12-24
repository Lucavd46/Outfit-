import {dates,planWeek,resolveLook,suggest} from './week.js';
import {drawLook,editLook} from './look.js';
import {cutout,infer,parseRequest} from './studio.js';
import {slots,labels,colors,generate,alternatives,scoreOutfit} from './engine.js';
import {load,persist,photo} from './store.js';
const $=s=>document.querySelector(s), app=$('#app'), dialog=$('#dialog');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const allowedImage=x=>typeof x==='string'&&/^data:image\/(?:webp|jpeg|png|avif);base64,[A-Za-z0-9+/=]+$/.test(x);
const categories={top:['T-shirt','Hoodie','Pull','Maillot','Longsleeve'],bottom:['Jean baggy','Jogging baggy','Cargo','Autre'],shoes:['Sneakers'],outer:['Veste légère','Veste épaisse','Zip']};
const styles=['streetwear','minimaliste','sporty','premium','underground'];
const occasions=['daily','cours','soirée','concert','date','chill'];
const statuses={available:'Disponible',laundry:'Au lavage',unavailable:'Indisponible',archived:'Archivé',sold:'Vendu'};
let state={wardrobe:[],saved:[],memory:{},config:{occasion:'daily',style:'auto',palette:'auto',topType:'auto',bottomType:'auto',outer:'auto',creativity:'balanced'},locks:{}};
let results=[],active=0,history=[],future=[],filtered='',filterSlot='all',page='studio',booting=true;
function notify(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.classList.remove('show'),3500)}
async function save(){try{await persist(state)}catch(e){notify('Sauvegarde impossible : espace de stockage indisponible. Exporte tes données.');console.error(e)}}
const uuid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const option=(v,label,selected)=>'<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(label)+'</option>';
const options=(arr,selected)=>arr.map(v=>option(v,v,selected)).join('');
const select=(key,label,values)=>'<label class="field">'+esc(label)+'<select data-config="'+key+'">'+values.map(([v,l])=>option(v,l,state.config[key])).join('')+'</select></label>';
const imageHTML=g=>g&&allowedImage(g.image)?'<img alt="'+esc(g.name)+'" src="'+g.image+'" loading="lazy">':'<div class="placeholder"><span class="swatch" style="background:'+(colors[g?.color]||'#d8d9cf')+'"></span>'+esc(g?'Sans photo':'Non sélectionné')+'</div>';
function changePage(p){page=p;location.hash=p;render()}
function snapshot(){return structuredClone({config:state.config,locks:state.locks,results,active})}
function checkpoint(){history.push(snapshot());if(history.length>30)history.shift();future=[]}
function restore(s){state.config=s.config;state.locks=s.locks;results=s.results;active=s.active;save();render()}
function regen(){results=generate(state.wardrobe,state.config,state.locks,state.memory);active=0}
function current(){return results[active]}
function doGenerate(){checkpoint();const old=current()?.id;regen();if(results.length>1&&results[0].id===old)active=1;save();render();if(!results.length)notify('Aucune tenue ne respecte ces contraintes. Vérifie ton dressing.')}
function setWardrobe(g){let i=state.wardrobe.findIndex(x=>x.id===g.id);if(i<0)state.wardrobe.push(g);else state.wardrobe[i]=g;if(g.status!=='available')for(const s of slots)if(state.locks[s]===g.id)delete state.locks[s];history=[];future=[];regen();save()}
function pieceHTML(g,s,interactive=true){
 return '<article class="piece">'+imageHTML(g)+'<label>'+labels[s]+'</label><strong>'+esc(g?.name||'Sans veste')+'</strong>'+(interactive&&g?'<div class="row"><button data-swap="'+s+'" '+(state.locks[s]?'disabled':'')+'>Changer</button><button data-lock="'+s+'" aria-pressed="'+Boolean(state.locks[s])+'">'+(state.locks[s]?'Déverrouiller':'Verrouiller')+'</button></div>':interactive&&s==='outer'&&state.config.outer!=='none'?'<button data-swap="outer">Ajouter</button>':'')+'</article>';
}
function outfitHTML(outfit,interactive=true){return '<div class="fit-grid">'+slots.map(s=>pieceHTML(outfit.items[s],s,interactive)).join('')+'</div>'}
function preview(o){
 const mode=state.pose||'flat';
 const buttons=Object.entries({flat:'À plat',standing:'Debout',seated:'Assis'}).map(([v,l])=>'<button data-pose="'+v+'" aria-pressed="'+(v===mode)+'">'+l+'</button>').join('');
 const figure=mode==='flat'?'':'<canvas id="look" aria-label="Croquis de la tenue" width="960" height="1320"></canvas><p class="caption">Croquis indicatif · couleurs et coupes simplifiées</p>';
 return '<div class="poses">'+buttons+'</div>'+figure+'<div class="'+(figure?'compact':'')+'">'+outfitHTML(o)+'</div>';
}
function studio(){
 const o=current(),available=state.wardrobe.filter(g=>g.status==='available'&&g.confirmed!==false);
 return '<div class="intro"><div><div class="eyebrow">FIT STUDIO</div><h1>Ton prochain fit.</h1><p class="muted">Compose, affine et sauvegarde à partir de tes propres vêtements.</p></div><button class="primary" data-action="generate">Générer les looks</button></div><form id="stylist"><label for="request">Styliste</label><input id="request" required placeholder="Change le bas pour un jogging" maxlength="160"><button class="accent">Composer</button></form><p id="reply" role="status"></p><div class="studio"><section class="panel"><div class="stage"><div class="stage-head"><span>APERÇU</span>'+(o?'<div class="score">'+o.score+'<span> / 100</span></div>':'')+'</div>'+(o?preview(o):'<div class="empty"><div class="empty-mark">+</div><h2>Ton studio commence ici.</h2><p>Ajoute au moins un haut, un bas et une paire de sneakers pour créer ta première tenue.</p><button class="primary" data-page="wardrobe">Ouvrir mon dressing</button></div>')+'</div>'+(o?'<div class="variants">'+results.map((r,i)=>'<button class="variant '+(i===active?'selected':'')+'" data-variant="'+i+'"><b>'+r.score+'</b>'+esc(r.label)+'</button>').join('')+'</div><p class="muted">'+o.reasons.map(esc).join(' · ')+' · Score estimatif</p><div class="actions"><button data-action="undo" '+(!history.length?'disabled':'')+'>Annuler</button><button data-action="redo" '+(!future.length?'disabled':'')+'>Rétablir</button><button data-action="save" class="accent">Sauvegarder</button><button data-action="compare">Comparer</button><button data-action="export-fit">Image PNG</button></div>':'')+'</section><section class="panel controls"><div class="row"><h2>Configurer</h2><button data-action="reset">Réinitialiser</button></div><div class="two">'+select('occasion','Occasion',occasions.map(v=>[v,v[0].toUpperCase()+v.slice(1)]))+select('style','Style',[['auto','Automatique'],...styles.map(v=>[v,v])])+'</div>'+select('palette','Palette',[['auto','Automatique'],['neutral','Neutres'],['black','Full black'],['white','Full white']])+'<div class="two">'+select('topType','Haut',[['auto','Automatique'],...categories.top.map(v=>[v,v])])+select('bottomType','Bas',[['auto','Automatique'],...categories.bottom.map(v=>[v,v])])+'</div><label class="field">Sneakers imposées<select data-anchor="shoes">'+option('','Automatique',state.locks.shoes||'')+available.filter(g=>g.category==='shoes').map(g=>option(g.id,g.name,state.locks.shoes)).join('')+'</select></label>'+select('outer','Veste',[['auto','Automatique'],['none','Sans veste'],['required','Avec veste']])+select('creativity','Créativité',[['safe','Safe'],['balanced','Balanced'],['creative','Creative']])+'<button class="primary" data-action="generate">Régénérer</button><p class="muted">'+available.length+' pièces disponibles · Les photos restent sur cet appareil.</p></section></div>';
}
function weekPage(){
 const days=dates();
 const cards=days.map(day=>{
  const look=resolveLook(state.week?.[day],state.wardrobe,state.config,state.memory);
  const title=new Date(day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'short'});
  return '<article class="day"><h2>'+title+'</h2>'+(look?
   '<canvas width="960" height="1320" data-day="'+day+'"></canvas><div class="pieces">'+Object.values(look.items).filter(Boolean).map(g=>'<div><i style="background:'+(colors[g.color]||'#ddd')+'"></i>'+esc(g.name)+'</div>').join('')+'</div><div class="actions"><button data-wear="'+day+'">Ouvrir</button><button data-reroll="'+day+'">Changer</button></div>':
   '<p class="muted">'+(state.week?.[day]?'Pièce indisponible':'À planifier')+'</p>')+'</article>';
 }).join('');
 return '<div class="intro"><div><h1>Ma semaine.</h1><p class="muted">Les 7 prochains jours · Les nouvelles tenues suivent les filtres et verrous du Studio.</p></div><button class="primary" data-action="plan">Compléter la semaine</button></div><div class="week">'+cards+'</div>';
}

function updateWeek(day=null){
 const days=dates();
 const next=planWeek(state,days,day);
 if(day&&JSON.stringify(next[day])===JSON.stringify(state.week?.[day]))return notify('Aucune autre combinaison disponible avec ces filtres.');
 if(days.some(d=>!next[d]))return notify('Vérifie tes pièces disponibles et les verrous du Studio.');
 state.week=next;save();render();
}

async function matchPhotos(files){
 if(!files.length)return;
 const targets=state.wardrobe.filter(g=>!g.image);
 if(!targets.length)return notify('Toutes les fiches ont déjà une photo.');
 const rows=[];
 show('<h2>Association des photos</h2><p id="progress"></p><button data-close>Annuler</button>');
 const progress=$('#progress');
 let skipped=0;
 for(const file of files){
  if(!progress.isConnected)return;
  progress.textContent='Préparation de la photo '+(rows.length+skipped+1)+' sur '+files.length;
  try{
   const p=await photo(file);
   rows.push({image:p.image,name:file.name,id:suggest(file.name,targets)});
  }catch{skipped++}
 }
 if(!progress.isConnected)return;
 const choices=targets.map(g=>option(g.id,g.name,'')).join('');
 show('<h2>Associer les photos</h2><p>Vérifie les suggestions avant de valider. Seules les pièces sans photo sont proposées.</p>'+
 (skipped?'<p>'+skipped+' fichier(s) illisible(s) ou trop volumineux.</p>':'')+
 rows.map((r,i)=>'<label class="mapping"><img src="'+r.image+'" alt=""><span>'+esc(r.name)+'<select data-mapping="'+i+'"><option value="">Ignorer</option>'+choices+'</select></span></label>').join('')+
 '<div class="batch-actions"><p role="status" id="batch-status"></p><button data-close>Annuler</button> <button class="primary" id="confirm-map">Associer</button></div>');
 const selects=[...dialog.querySelectorAll('[data-mapping]')];
 const status=$('#batch-status'),confirm=$('#confirm-map');
 function validate(){
  const ids=selects.map(el=>el.value).filter(Boolean);
  const duplicate=new Set(ids).size!==ids.length;
  status.textContent=duplicate?'Une seule photo par pièce.':ids.length+' association(s) sur '+rows.length;
  confirm.disabled=duplicate||!ids.length;
 }
 selects.forEach((select,i)=>{select.value=rows[i].id;select.onchange=validate});
 validate();
 confirm.onclick=async()=>{
  validate();if(confirm.disabled)return;
  const links=new Map(selects.filter(s=>s.value).map(s=>[s.value,rows[Number(s.dataset.mapping)].image]));
  const next=state.wardrobe.map(g=>links.has(g.id)&&!g.image?{...g,image:links.get(g.id),reference:false}:g);
  confirm.disabled=true;
  try{
   await persist({...state,wardrobe:next});
   state.wardrobe=next;history=[];future=[];regen();close();render();notify(links.size+' photo(s) associée(s).');
  }catch{status.textContent='Échec de la sauvegarde. Réessaie avec moins de photos.';confirm.disabled=false}
 };
}

function wardrobe(){
 const list=state.wardrobe.filter(g=>(filterSlot==='all'||g.category===filterSlot)&&g.name.toLowerCase().includes(filtered.toLowerCase()));
 return '<div class="intro"><div><div class="eyebrow">DRESSING</div><h1>Mon dressing.</h1><p class="muted">'+state.wardrobe.length+' pièces enregistrées. Ajoute tes véritables vêtements.</p></div><div class="actions"><button data-action="add" class="primary">+ Ajouter une pièce</button><button data-action="match">Associer des photos</button><button data-action="multi">Créer depuis des photos</button><button data-action="restore">Importer sauvegarde</button></div></div><div class="filters"><input aria-label="Rechercher" id="search" placeholder="Rechercher une pièce" value="'+esc(filtered)+'"><select id="category-filter" aria-label="Catégorie">'+option('all','Toutes les catégories',filterSlot)+slots.map(s=>option(s,labels[s],filterSlot)).join('')+'</select></div><div class="wardrobe-grid">'+list.map(g=>'<article class="garment"><div class="thumb">'+imageHTML(g)+'</div><h3>'+esc(g.name)+'</h3><span class="chip '+(g.status==='available'?'green':'')+'">'+esc(statuses[g.status])+'</span><div class="actions"><button data-edit="'+esc(g.id)+'">Modifier</button><button data-around="'+esc(g.id)+'" '+(g.status!=='available'?'disabled':'')+'>Composer</button></div></article>').join('')+'</div>'+(!list.length?'<div class="empty"><div class="empty-mark">+</div><h2>Aucun vêtement ici.</h2><p>Importe tes photos, puis vérifie leurs catégories et couleurs.</p><button class="primary" data-action="add">Ajouter un vêtement</button></div>':'');
}
function collection(){
 return '<div class="intro"><div><div class="eyebrow">FAVORIS</div><h1>Ma collection.</h1><p class="muted">Les outfits que tu as choisis.</p></div></div><div class="saved-grid">'+state.saved.map(o=>'<article class="panel"><div class="row"><h2>'+esc(o.label||'Outfit')+'</h2><span class="score">'+o.score+'</span></div>'+outfitHTML(o,false)+'<div class="actions"><button data-open="'+esc(o.key)+'">Ouvrir</button><button data-remove="'+esc(o.key)+'">Retirer</button></div></article>').join('')+'</div>'+(!state.saved.length?'<div class="empty"><h2>Ta collection est vide.</h2><p>Enregistre tes meilleurs outfits depuis le Studio.</p><button data-page="studio" class="primary">Créer un outfit</button></div>':'');
}
function render(){
 app.innerHTML=page==='week'?weekPage():page==='wardrobe'?wardrobe():page==='collection'?collection():studio();
 if(page==='week')for(const c of app.querySelectorAll('[data-day]'))drawLook(c,resolveLook(state.week[c.dataset.day],state.wardrobe,state.config,state.memory).items,state.pose==='seated');
 if($('#look'))drawLook($('#look'),current().items,state.pose==='seated');
 document.querySelectorAll('#nav button').forEach(b=>{b.classList.toggle('active',b.dataset.page===page);if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
}
function show(html){dialog.innerHTML=html;if(!dialog.open)dialog.showModal()}
function close(){dialog.close();dialog.innerHTML=''}
function editor(existing={},initialImage='',suggested='gris',queue=[]){
 let image=existing.image||initialImage, original=existing.original||image;
 const g={id:existing.id||uuid(),name:existing.name||'',category:existing.category||'top',type:existing.type||'T-shirt',color:existing.color||suggested,style:existing.style||'streetwear',status:existing.status||'available',occasions:existing.occasions||[]};
 show('<div class="row"><h2>'+ (existing.id?'Modifier':'Ajouter')+' une pièce'+(queue.length?' · '+(queue.length+1)+' restantes':'')+'</h2><button data-close>Fermer</button></div><form id="edit-form"><div class="preview">'+(image?'<img alt="Photo importée" src="'+image+'">':'')+'</div><button id="cut" type="button">Retirer le fond uni</button><small id="cut-note">Utilise une photo sur fond uni contrasté.</small><label class="field">Photo<input type="file" id="photo-input" accept="image/jpeg,image/png,image/webp,image/avif"></label><label class="field">Nom<input required name="name" maxlength="100" value="'+esc(g.name)+'" placeholder="Ex. Jean baggy noir"></label><div class="two"><label class="field">Catégorie<select name="category">'+slots.map(s=>option(s,labels[s],g.category)).join('')+'</select></label><label class="field">Type<select name="type">'+options(categories[g.category],g.type)+'</select></label></div><div class="two"><label class="field">Couleur<select name="color">'+options(Object.keys(colors),g.color)+'</select></label><label class="field">Style<select name="style">'+options(styles,g.style)+'</select></label></div><label class="field">Disponibilité<select name="status">'+Object.entries(statuses).map(([v,l])=>option(v,l,g.status)).join('')+'</select></label><p class="muted">Confirme le nom, la catégorie et la couleur. La couleur automatique est une estimation.</p><button class="primary" type="submit">Enregistrer la pièce</button></form>');
 const form=$('#edit-form');
 form.category.onchange=()=>form.type.innerHTML=options(categories[form.category.value],categories[form.category.value][0]);
 let processing=false;
 const cut=$('#cut'), note=$('#cut-note');
 function updatePhoto(){
  cut.disabled=!image||processing;
  cut.textContent=image!==original?'Restaurer la photo':'Retirer le fond uni';
  $('.preview').innerHTML=image?'<img alt="Photo importée" src="'+image+'">':'';
 }
 updatePhoto();
 cut.onclick=async()=>{
  if(processing)return;
  processing=true;cut.disabled=true;
  try{
   if(image!==original){image=original;note.textContent='Photo restaurée.'}
   else{const result=await cutout(original);image=result||original;
    note.textContent=result?'Vérifie les contours avant d’enregistrer.':'Fond trop complexe ou contraste insuffisant. Photo conservée.'}
  }catch{note.textContent='Détourage impossible.'}
  finally{processing=false;updatePhoto()}
 };
 $('#photo-input').onchange=async e=>{if(!e.target.files[0])return;processing=true;try{const p=await photo(e.target.files[0]);original=image=p.image;const filename=e.target.files[0].name.replace(/\.[^.]+$/,'');if(!form.elements.namedItem('name').value){form.elements.namedItem('name').value=filename;const guess=infer(filename);if(guess.category){form.category.value=guess.category;form.category.onchange();form.type.value=guess.type}}form.color.value=nearest(p.rgb);$('.preview').innerHTML='<img alt="Photo importée" src="'+image+'">'}catch(err){notify(err.message)}finally{processing=false;updatePhoto()}};
 form.onsubmit=async e=>{e.preventDefault();if(processing){notify('Photo en cours de traitement.');return}const fields=Object.fromEntries(new FormData(form));if(!fields.name.trim())return;setWardrobe({...g,...fields,name:fields.name.trim(),image,original:original!==image?original:'',confirmed:true});close();render();notify('Pièce enregistrée.');if(queue.length)await nextPhoto(queue)};
}
function nearest(rgb){if(!rgb)return 'gris';return Object.entries(colors).sort((a,b)=>{const d=h=>[1,3,5].reduce((s,n,i)=>s+(parseInt(h.slice(n,n+2),16)-rgb[i])**2,0);return d(a[1])-d(b[1])})[0][0]}
async function nextPhoto(queue){const f=queue.shift();if(!f)return;try{let p=await photo(f);editor({...infer(f.name),name:f.name.replace(/\.[^.]+$/,'')},p.image,nearest(p.rgb),queue)}catch(e){notify(e.message);if(queue.length)await nextPhoto(queue)}}
function pickFiles(accept,multiple,cb){let input=document.createElement('input');input.type='file';input.accept=accept;input.multiple=multiple;input.onchange=()=>cb([...input.files]);input.click()}
function swap(slot){let o=current();if(!o||state.locks[slot]||(slot==='outer'&&state.config.outer==='none'))return;const a=alternatives(state.wardrobe,o,slot,state.config,state.memory);show('<div class="row"><h2>Changer : '+labels[slot]+'</h2><button data-close>Fermer</button></div><div class="swap-grid">'+a.map(x=>'<button data-choose="'+esc(x.garment.id)+'" data-slot="'+slot+'">'+imageHTML(x.garment)+'<strong>'+esc(x.garment.name)+'</strong><p>'+x.score+'/100</p></button>').join('')+'</div>'+(!a.length?'<p>Aucune alternative disponible.</p>':'')+(slot==='outer'&&state.config.outer!=='required'?'<button data-choose="none" data-slot="outer">Sans veste</button>':''))}
function download(data,name,type){const blob=data instanceof Blob?data:new Blob([data],{type});const url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function exportFit(){
 if($('#look')){const canvas=$('#look');canvas.toBlob(blob=>{if(blob)download(blob,'fit-'+state.pose+'.png','image/png')});return}
 const o=current();if(!o)return;const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;const cx=canvas.getContext('2d');cx.fillStyle='#eee';cx.fillRect(0,0,1080,1350);cx.fillStyle='#222';cx.font='bold 54px Arial';cx.fillText('FIT STUDIO',50,85);for(let i=0;i<slots.length;i++){const g=o.items[slots[i]],x=40+i%2*520,y=130+Math.floor(i/2)*570;cx.fillStyle='#fff';cx.fillRect(x,y,500,530);if(g&&allowedImage(g.image)){const img=new Image();img.src=g.image;await img.decode();let scale=Math.min(450/img.width,420/img.height);cx.drawImage(img,x+250-img.width*scale/2,y+230-img.height*scale/2,img.width*scale,img.height*scale)}else{cx.fillStyle=colors[g?.color]||'#ddd';cx.fillRect(x+175,y+160,150,150)}cx.fillStyle='#222';cx.font='24px Arial';cx.fillText((g?.name||'Sans veste').slice(0,35),x+20,y+490)}canvas.toBlob(b=>{if(b)download(b,'fit-studio.png','image/png')})}
function validGarment(g){return g&&typeof g.id==='string'&&g.id.length<200&&typeof g.name==='string'&&g.name.length<101&&slots.includes(g.category)&&categories[g.category].includes(g.type)&&Object.hasOwn(colors,g.color)&&Object.hasOwn(statuses,g.status)&&styles.includes(g.style)&&(!g.image||allowedImage(g.image))}
function asGarment(g){return {id:g.id,name:g.name,category:g.category,type:g.type,color:g.color,style:g.style,status:g.status,image:g.image||'',original:allowedImage(g.original)?g.original:'',confirmed:g.confirmed!==false,occasions:Array.isArray(g.occasions)?g.occasions.filter(v=>occasions.includes(v)):[]}}
async function importBackup(file){try{if(!file||file.size>100*1024*1024)throw Error('Fichier invalide ou trop volumineux.');const data=JSON.parse(await file.text());if(!Array.isArray(data.wardrobe)||!data.wardrobe.every(validGarment))throw Error('Sauvegarde FIT STUDIO invalide.');const map=new Map(state.wardrobe.map(g=>[g.id,g]));for(const g of data.wardrobe)map.set(g.id,asGarment(g));state.wardrobe=[...map.values()];
 state.week??={};
 for(const day of dates())if(!state.week[day]&&resolveLook(data.week?.[day],state.wardrobe,state.config,state.memory))state.week[day]=data.week[day];
 if(Array.isArray(data.saved))for(const entry of data.saved){
  if(!entry?.items)continue;
  const items=Object.fromEntries(slots.map(s=>[s,map.get(entry.items[s]?.id)||null]));
  if(!items.top||!items.bottom||!items.shoes||slots.some(s=>items[s]&&items[s].category!==s))continue;
  const id=slots.map(s=>items[s]?.id||'-').join('|');
  if(!state.saved.some(o=>o.id===id))state.saved.push({key:uuid(),id,items,label:'Tenue importée',...scoreOutfit(items,state.config,state.memory)});
 }
 for(const id of map.keys())if(Number.isFinite(data.memory?.[id]))state.memory[id]=data.memory[id];
 history=[];future=[];regen();await save();render();notify('Dressing importé.')}catch(e){notify(e.message)}}
function selectVariant(i){if(!results[i])return;active=i;render()}
document.addEventListener('submit',e=>{
 if(e.target.id!=='stylist')return;
 e.preventDefault();
 const request=$('#request').value;
 const edit=editLook(request,current(),state.wardrobe,state.config,state.locks,state.memory);
 if(edit){
  if(edit.error){$('#reply').textContent=edit.error;return}
  checkpoint();state.config=edit.config;regen();results=[edit.look,...results.filter(o=>o.id!==edit.look.id)].slice(0,5);
  save();render();$('#reply').textContent=edit.message;return;
 }
 const parsed=parseRequest(request,state.wardrobe);
 if(parsed.error){$('#reply').textContent=parsed.error;return}
 const locks={...state.locks,...parsed.locks};
 const config={...state.config,...parsed.config};
 for(const slot of slots)if(state.locks[slot]&&locks[slot]!==state.locks[slot]){
  $('#reply').textContent='Déverrouille d’abord la pièce « '+labels[slot]+' ».';return;
 }
 const candidates=generate(state.wardrobe,config,locks,state.memory);
 if(!candidates.length){$('#reply').textContent='Aucune combinaison compatible. Vérifie les pièces disponibles et les verrous.';return}
 checkpoint();state.config=config;state.locks=locks;results=candidates;active=0;save();render();
 $('#reply').textContent='Filtres appliqués · '+[...Object.values(parsed.config),...Object.values(parsed.locks).map(id=>state.wardrobe.find(g=>g.id===id).name)].join(' · ');
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||booting)return;const d=b.dataset;
 if(d.close!==undefined){close();return}
 if(d.pose){state.pose=d.pose;save();render();return}
 if(d.reroll){updateWeek(d.reroll);return}
 if(d.wear){
  const o=resolveLook(state.week?.[d.wear],state.wardrobe,state.config,state.memory);
  if(!o)return notify('Tenue indisponible.');
  checkpoint();state.locks={};results=[{...o,label:'Planning'}];active=0;changePage('studio');return;
 }
 if(d.page){changePage(d.page);return}
 if(d.variant!==undefined){selectVariant(Number(d.variant));return}
 if(d.edit){editor(state.wardrobe.find(g=>g.id===d.edit));return}
 if(d.around){const g=state.wardrobe.find(x=>x.id===d.around);if(!g||g.status!=='available')return;checkpoint();state.locks={[g.category]:g.id};state.config[g.category+'Type']='auto';if(g.category==='outer')state.config.outer='required';regen();save();changePage('studio');return}
 if(d.lock){const s=d.lock;checkpoint();if(state.locks[s])delete state.locks[s];else if(current()?.items[s])state.locks[s]=current().items[s].id;const keep=current();regen();if(keep){results=[keep,...results.filter(o=>o.id!==keep.id)].slice(0,5)}save();render();return}
 if(d.swap){swap(d.swap);return}
 if(d.choose){let o=current(),s=d.slot;if(!o||state.locks[s])return;const g=d.choose==='none'?null:state.wardrobe.find(x=>x.id===d.choose&&x.status==='available'&&x.category===s);if(d.choose!=='none'&&!g)return;checkpoint();let items={...o.items,[s]:g};results[active]={...o,items,...scoreOutfit(items,state.config,state.memory),id:slots.map(k=>items[k]?.id||'-').join('|')};close();render();return}
 if(d.open){const saved=state.saved.find(o=>o.key===d.open);if(!saved)return;const items=Object.fromEntries(slots.map(s=>[s,state.wardrobe.find(g=>g.id===saved.items[s]?.id&&g.status==='available')||null]));if(slots.some(s=>saved.items[s]&&!items[s])||!items.top||!items.bottom||!items.shoes){notify('Une pièce de cet outfit est devenue indisponible.');return}checkpoint();state.locks={};results=[{...saved,items,...scoreOutfit(items,state.config,state.memory)}];active=0;changePage('studio');return}
 if(d.remove){state.saved=state.saved.filter(o=>o.key!==d.remove);save();render();return}
 if(b.id==='backup'){download(JSON.stringify({version:2,week:state.week,wardrobe:state.wardrobe,saved:state.saved,memory:state.memory},null,2),'fit-studio-backup.json','application/json');return}
 switch(d.action){
 case 'generate':doGenerate();break;
 case 'add':editor();break;
 case 'plan':updateWeek();break;
 case 'match':pickFiles('image/jpeg,image/png,image/webp,image/avif',true,matchPhotos);break;
 case 'multi':pickFiles('image/jpeg,image/png,image/webp,image/avif',true,nextPhoto);break;
 case 'restore':pickFiles('application/json,.json',false,files=>importBackup(files[0]));break;
 case 'reset':checkpoint();state.config={occasion:'daily',style:'auto',palette:'auto',topType:'auto',bottomType:'auto',outer:'auto',creativity:'balanced'};state.locks={};regen();save();render();break;
 case 'undo':if(history.length){future.push(snapshot());restore(history.pop())}break;
 case 'redo':if(future.length){history.push(snapshot());restore(future.pop())}break;
 case 'save':{let o=current();if(!o)break;if(state.saved.some(x=>x.id===o.id)){notify('Déjà dans ta collection.');break}state.saved.push({...structuredClone(o),key:uuid()});for(const g of Object.values(o.items).filter(Boolean))state.memory[g.id]=(state.memory[g.id]||0)+1;save();notify('Outfit sauvegardé.');break}
 case 'compare':show('<div class="row"><h2>Comparer les looks</h2><button data-close>Fermer</button></div><div class="saved-grid">'+results.map(o=>'<article class="panel"><strong>'+esc(o.label)+' · '+o.score+'/100</strong>'+outfitHTML(o,false)+'</article>').join('')+'</div>');break;
 case 'export-fit':try{await exportFit()}catch{notify('Export impossible.')}break;
 }
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.config){checkpoint();state.config[el.dataset.config]=el.value;regen();save();render()}else if(el.dataset.anchor){checkpoint();if(el.value)state.locks[el.dataset.anchor]=el.value;else delete state.locks[el.dataset.anchor];regen();save();render()}else if(el.id==='category-filter'){filterSlot=el.value;render()}});
document.addEventListener('input',e=>{if(e.target.id==='search'){filtered=e.target.value;const cursor=e.target.selectionStart;render();$('#search')?.focus();$('#search')?.setSelectionRange(cursor,cursor)}});
window.addEventListener('hashchange',()=>{let p=location.hash.slice(1);if(['studio','wardrobe','collection','week'].includes(p)&&p!==page){page=p;render()}});
try{const data=await load();if(data)state={...state,...data};regen();const p=location.hash.slice(1);if(['studio','wardrobe','collection','week'].includes(p))page=p;render()}catch(e){app.innerHTML='<p>Le stockage local est inaccessible. Vérifie les paramètres de ton navigateur puis recharge.</p>';console.error(e)}finally{booting=false}
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn);
