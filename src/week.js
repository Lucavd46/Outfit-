import {generate,slots,scoreOutfit} from './engine.js';

export function dates(start=new Date()){
 return Array.from({length:7},(_,i)=>{
  const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,12);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 });
}

export function resolveLook(ids,wardrobe,config,memory){
 if(!Array.isArray(ids)||ids.length!==4)return null;
 const items={};
 for(const [i,s] of slots.entries()){
  const g=wardrobe.find(x=>x.category===s&&x.id===ids[i]&&x.status==='available'&&x.confirmed!==false);
  if(!g&&(s!=='outer'||ids[i]!=null))return null;
  items[s]=g||null;
 }
 return {id:slots.map(s=>items[s]?.id||'-').join('|'),items,...scoreOutfit(items,config,memory)};
}

export function planWeek(state,days=dates(),replace=null){
 const {wardrobe,config,locks,memory}=state;
 const plan={},usage=new Map(),seen=new Set();
 function keep(day,ids){
  plan[day]=ids;
  seen.add(JSON.stringify(ids));
  for(const id of ids)if(id)usage.set(id,(usage.get(id)||0)+1);
 }
 for(const day of days){
  const entry=state.week?.[day];
  if(day!==replace&&resolveLook(entry,wardrobe,config,memory))keep(day,entry);
 }
 for(const day of days){
  if(plan[day])continue;
  const previous=state.week?.[day];
  const pool=wardrobe.filter(g=>g.status==='available'&&g.confirmed!==false&&
    (!config[g.category+'Type']||config[g.category+'Type']==='auto'||config[g.category+'Type']===g.type));
  const fresh=slots.flatMap(s=>{
   const list=pool.filter(g=>g.category===s);
   const min=Math.min(...list.map(g=>usage.get(g.id)||0));
   return list.filter(g=>locks[s]===g.id||(usage.get(g.id)||0)===min);
  });
  const choose=list=>generate(list,config,locks,memory).map(o=>slots.map(s=>o.items[s]?.id??null));
  const unique=ids=>!seen.has(JSON.stringify(ids))&&JSON.stringify(ids)!==JSON.stringify(previous);
  let pick=choose(fresh).find(unique);
  if(!pick){
   const all=choose(pool);
   pick=all.find(unique)||all.find(ids=>JSON.stringify(ids)!==JSON.stringify(previous))||all[0];
  }
  if(pick)keep(day,pick);
 }
 return plan;
}

export function suggest(filename,wardrobe){
 const words=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
 const tokens=words(filename.replace(/\.[^.]+$/,''));
 if(tokens.length<2)return '';
 const candidates=wardrobe.filter(g=>!g.image&&tokens.every(w=>words(g.name).includes(w)));
 return candidates.length===1?candidates[0].id:'';
}
