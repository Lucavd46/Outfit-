export function infer(name) {
 const n=name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const rules=[
 [/sneaker|\btn\b|jordan|asics|superstar|air max/,'shoes','Sneakers'],
 [/jogg|sweatpant/,'bottom','Jogging baggy'],[/cargo/,'bottom','Cargo'],[/jean|baggy|colossus/,'bottom','Jean baggy'],
 [/zip/,'outer','Zip'],[/veste|jacket/,'outer','Veste légère'],[/hood|capuche/,'top','Hoodie'],[/pull/,'top','Pull'],[/maillot/,'top','Maillot'],[/longsleeve/,'top','Longsleeve'],[/tee|t-shirt/,'top','T-shirt']];
 const match=rules.find(([re])=>re.test(n));
 return match?{category:match[1],type:match[2]}:{};
}

// Flood only the connected border on a plain background. Keep enclosed prints.
export function mask(p,w,h,tolerance=36){
 const size=w*h,seen=new Uint8Array(size),q=new Int32Array(size);
 let end=0;
 const ref=[0,w-1,size-w,size-1].map(i=>p.slice(4*i,4*i+3));
 const distance=(a,b)=>Math.max(...Array.from(a,(v,i)=>Math.abs(v-b[i])));
 if(ref.some(v=>distance(v,ref[0])>tolerance))return false;
 function visit(i){
  if(seen[i])return;
  seen[i]=1;
  for(let j=0;j<3;j++)if(Math.abs(p[4*i+j]-ref[0][j])>tolerance)return;
  q[end++]=i;
 }
 for(let x=0;x<w;x++){visit(x);visit(size-w+x)}
 for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
 for(let k=0;k<end;k++){
  const i=q[k];
  if(i%w)visit(i-1);
  if(i%w<w-1)visit(i+1);
  if(i>=w)visit(i-w);
  if(i<size-w)visit(i+w);
 }
 if(end<size*.03||end>size*.96)return false;
 for(let i=0;i<end;i++)p[q[i]*4+3]=0;
 return true;
}
export async function cutout(url){
 const img=new Image();img.src=url;await img.decode();
 const canvas=document.createElement('canvas'),w=canvas.width=img.width,h=canvas.height=img.height;
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
 const frame=ctx.getImageData(0,0,w,h);
 if(!mask(frame.data,w,h))return '';
 ctx.putImageData(frame,0,0);
 return canvas.toDataURL('image/webp',.94);
}

export function parseRequest(text,wardrobe){
 const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 const n=clean(text),config={},locks={};
 for(const value of ['soirée','cours','date','concert','chill','daily'])if(n.includes(clean(value)))config.occasion=value;
 if(/sans veste/.test(n))config.outer='none';
 if(/avec (une )?veste/.test(n))config.outer='required';
 if(/full black|tout en noir/.test(n))config.palette='black';
 if(/full white|tout en blanc/.test(n))config.palette='white';
 if(/jogg/.test(n))config.bottomType='Jogging baggy';
 else if(/jean/.test(n))config.bottomType='Jean baggy';
 if(/original|creatif/.test(n))config.creativity='creative';
 const tokens=n.split(' ');
 for(const g of wardrobe.filter(g=>g.status==='available'&&g.confirmed!==false)){
  const name=clean(g.name);
  if(!name||!(' '+n+' ').includes(' '+name+' '))continue;
  if(locks[g.category])return {error:'Plusieurs pièces de même catégorie. Précise ton choix.'};
  locks[g.category]=g.id;
 }
 if(!locks.shoes&&tokens.some(t=>['tn','superstar','asics','jordan'].includes(t))){
  const words=tokens.filter(t=>['tn','superstar','asics','jordan','atlanta','oreo','thunder'].includes(t));
  const found=wardrobe.filter(g=>g.status==='available'&&g.confirmed!==false&&g.category==='shoes'&&words.every(t=>clean(g.name).split(' ').includes(t)));
  if(found.length!==1)return {error:'Précise le nom exact de la paire disponible dans ton dressing.'};
  locks.shoes=found[0].id;
 }
 return Object.keys(config).length||Object.keys(locks).length?{config,locks}:{error:'Essaie « soirée avec un jogging » ou le nom exact d’une pièce disponible.'};
}
