import {colors,alternatives,scoreOutfit,slots} from './engine.js';

export function editLook(text, current, wardrobe, config, locks, memory){
 const n=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(!current||!/(change|remplace|retire|enleve)/.test(n))return;
 const slot=/pantalon|bas|jean|jogg/.test(n)?'bottom':/paire|chaussure|sneaker/.test(n)?'shoes':/veste|zip/.test(n)?'outer':/haut|pull|tee|hoodie|t-shirt/.test(n)?'top':null;
 if(!slot)return;
 if(locks[slot])return {error:'Déverrouille cette pièce avant de la changer.'};
 const remove=/retire|enleve/.test(n);
 if(remove&&slot!=='outer')return {error:'Seule la veste peut être retirée.'};
 const next={...config};
 if(slot==='outer')next.outer=remove?'none':'required';
 if(/jogg/.test(n))next.bottomType='Jogging baggy';
 else if(/jean/.test(n))next.bottomType='Jean baggy';
 if(/hoodie/.test(n))next.topType='Hoodie';
 else if(/t-shirt|tee/.test(n))next.topType='T-shirt';
 else if(/pull/.test(n))next.topType='Pull';
 const color=Object.keys(colors).find(c=>n.split(/\s+/).includes(c));
 const options=alternatives(wardrobe,current,slot,next,memory);
 const choice=options.find(x=>!color||x.garment.color===color)?.garment;
 if(!remove&&!choice)return {error:'Aucune autre pièce disponible pour ce choix.'};
 const items={...current.items,[slot]:remove?null:choice};
 return {config:next,look:{items,id:slots.map(k=>items[k]?.id||'-').join('|'),label:'Sur mesure',...scoreOutfit(items,next,memory)},message:remove?'Veste retirée.':choice.name+' · Les autres pièces restent en place.'};
}

// Fashion sketch in a 320 × 440 design space. No garment photos leave the device.
export function drawLook(canvas,items,seated){
 const ctx=canvas.getContext('2d');
 ctx.setTransform(3,0,0,3,0,0);
 ctx.clearRect(0,0,320,440);
 ctx.fillStyle='#edeee8';ctx.fillRect(0,0,320,440);
 const ink='#21261e55',light='#ffffff55';
 function path(d,fill,stroke=ink,width=1){
  const p=new Path2D(d);
  if(fill){ctx.fillStyle=fill;ctx.fill(p)}
  ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(p);
 }
 function pair(fn){for(const sign of [1,-1]){ctx.save();ctx.translate(160,0);ctx.scale(sign,1);fn();ctx.restore()}}
 function fabric(d,g){
  path(d,colors[g?.color]||'#c4c6c1');
  const grad=ctx.createLinearGradient(0,0,85,12);
  for(const [x,c] of [[0,'#0002'],[.37,'#fff1'],[.64,'#0001'],[1,'#0003']])grad.addColorStop(x,c);
  path(d,grad,'transparent');
 }
 const {top,bottom,shoes,outer}=items;
 const short=!outer&&['T-shirt','Maillot'].includes(top.type);
 const jog=bottom.type==='Jogging baggy';
 ctx.fillStyle='#21221a1c';ctx.beginPath();ctx.ellipse(160,407,112,8,0,0,7);ctx.fill();
 ctx.translate(0,seated?45:0);
 if(seated)path('M68 185H252V341H68Z','#d4d7cf');
 path('M145 58V79H175V58Q189 46 184 19Q160 2 136 19Q131 46 145 58Z','#c6bdb0');
 pair(()=>{
  const leg=seated?'M0 180L51 176Q98 187 101 224L88 321L37 320L39 244L0 222Z':'M0 190L57 190L65 272L60 283L68 370L10 370L0 237Z';
  fabric(leg,bottom);
  path(seated?'M19 219Q66 202 94 222M42 242L73 235M48 312L80 301':'M47 217L55 267L45 284M14 357L56 345M13 365L55 361',null,ink);
  if(jog)path(seated?'M39 312L84 314L81 325H41Z':'M14 363L63 361L57 376H17Z',colors[bottom.color]);
  ctx.save();ctx.translate(seated?24:0,seated?-47:0);
  fabric('M15 369L51 367L68 381Q91 385 85 399Q74 406 12 400L10 389Z',shoes);
  path('M12 392Q54 399 86 393L85 401Q56 407 12 402Z','#f3f2eb');
  path('M40 375L56 374M45 380L62 379M51 385L67 384',null,light,2);
  ctx.restore();
  path('M59 120L78 116L91 211Q87 235 74 226L66 180Z','#c6bdb0');
  fabric(short?'M33 78L68 89L90 142L57 154L37 122Z':'M35 78L67 89Q81 116 84 152L96 208L66 214L39 119Z',outer||top);
  fabric('M0 85Q16 85 19 70L56 84L60 199Q34 205 0 202Z',top);
  path('M0 91Q19 89 24 72M8 192L53 186M23 179L54 181',null,ink);
  if(top.type==='Hoodie')path('M0 148H24L39 179H0',null,ink);
  if(outer){
   fabric('M23 67L62 86L59 141L66 205L16 209L11 126Z',outer);
   path('M25 73L14 125L19 206M33 180L55 160',null,light,2);
  }
 });
}
