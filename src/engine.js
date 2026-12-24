export const slots=['top','bottom','shoes','outer'];
export const labels={top:'Haut',bottom:'Bas',shoes:'Sneakers',outer:'Veste'};
export const colors={noir:'#292929',blanc:'#f1efe9',gris:'#9b9b9b',bleu:'#4874a4',marine:'#263c61',marron:'#805b42',beige:'#d5bda2',rose:'#e78fa6',rouge:'#bf3e3a',vert:'#52775f',jaune:'#ddbd45',violet:'#785c9e',orange:'#dc853d'};
const neutral=new Set(['noir','blanc','gris','beige','marine']);
const pairs=new Set(['bleu:marron','bleu:orange','jaune:violet','rose:vert','rouge:vert','beige:marron','bleu:rose','marine:rose','marron:rose']);
export function harmony(a,b){
 if(!a||!b)return 0.6;
 if(a===b)return .95;
 if(neutral.has(a)||neutral.has(b))return .88;
 if(pairs.has([a,b].sort().join(':')))return .86;
 return .43;
}
export function scoreOutfit(items,config={},memory={}){
 const all=Object.values(items).filter(Boolean);
 let sum=0,count=0;
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){sum+=harmony(all[i].color,all[j].color);count++}
 const harmonyScore=count?sum/count:0;
 const style=all.reduce((a,g)=>a+((!config.style||config.style==='auto'||g.style===config.style)?1:.52),0)/Math.max(all.length,1);
 const palette=all.reduce((a,g)=>a+(config.palette==='black'?(g.color==='noir'?1:.1):config.palette==='white'?(g.color==='blanc'||g.color==='beige'?1:.1):config.palette==='neutral'?(neutral.has(g.color)?1:.2):1),0)/Math.max(all.length,1);
 const occasion=all.reduce((a,g)=>a+(!config.occasion||!g.occasions?.length||g.occasions.includes(config.occasion)?1:.45),0)/Math.max(all.length,1);
 const preference=all.reduce((a,g)=>a+Math.max(0,Math.min(1,.5+(memory[g.id]||0)*.06)),0)/Math.max(all.length,1);
 const raw=100*(.43*harmonyScore+.19*style+.15*palette+.13*occasion+.10*preference);
 return {score:Math.round(raw),reasons:[harmonyScore>.8?'Palette harmonieuse':'Palette contrastée',style>.8?'Style cohérent':'Mélange de styles',occasion>.8?'Adapté à l’occasion':'Association à explorer']};
}
export function generate(wardrobe,config={},locks={},memory={}){
 const pool=wardrobe.filter(g=>g.status==='available'&&g.confirmed!==false);
 const list={};
 for(const slot of slots){
  if(locks[slot]){
   list[slot]=pool.filter(g=>g.category===slot&&g.id===locks[slot]);
   if(!list[slot].length)return [];
   if(slot==='outer'&&config.outer==='none')return [];
   if(slot!=='outer'&&config[slot+'Type']&&config[slot+'Type']!=='auto'&&list[slot][0].type!==config[slot+'Type'])return [];
   continue;
  }
  list[slot]=pool.filter(g=>g.category===slot&&(!config[slot+'Type']||config[slot+'Type']==='auto'||g.type===config[slot+'Type']));
  if(slot==='outer'){if(config.outer==='none')list[slot]=[null];else if(config.outer!=='required')list[slot].push(null)}
 }
 if(slots.some(s=>!list[s].length))return [];
 // Bound the search using a beam. Every surviving partial keeps hard constraints.
 let beam=[{}];
 for(const slot of slots){
  const next=[];
  for(const partial of beam)for(const g of list[slot]){
   const items={...partial,[slot]:g};
   next.push({items,...scoreOutfit(items,config,memory)});
  }
  next.sort((a,b)=>b.score-a.score);
  beam=next.slice(0,250).map(x=>x.items);
 }
 const ranked=beam.map(items=>({items,...scoreOutfit(items,config,memory),id:slots.map(s=>items[s]?.id||'-').join('|')})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 const chosen=[];
 while(ranked.length&&chosen.length<5){
  const diversity=config.creativity==='creative'?9:config.creativity==='safe'?2:5;
  let best=0,bestValue=-Infinity;
  ranked.forEach((v,i)=>{
   const overlap=chosen.length?Math.max(...chosen.map(o=>slots.filter(s=>o.items[s]?.id===v.items[s]?.id).length)):0;
   const val=v.score-overlap*diversity;
   if(val>bestValue){bestValue=val;best=i}
  });
  const v=ranked.splice(best,1)[0];chosen.push({...v,label:['Best match','Alternative','Creative fit','Variation','Découverte'][chosen.length]});
 }
 return chosen;
}
export function alternatives(wardrobe,outfit,slot,config,memory){
 return wardrobe.filter(g=>g.category===slot&&g.status==='available'&&g.confirmed!==false&&g.id!==outfit.items[slot]?.id&&(!config[slot+'Type']||config[slot+'Type']==='auto'||g.type===config[slot+'Type'])).map(g=>({garment:g,...scoreOutfit({...outfit.items,[slot]:g},config,memory)})).sort((a,b)=>b.score-a.score);
}
