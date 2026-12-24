import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,alternatives,harmony,scoreOutfit} from '../src/engine.js';
const item=(id,category,color,status='available',type)=>({id,category,color,status,type:type||({top:'T-shirt',bottom:'Jean baggy',shoes:'Sneakers',outer:'Zip'}[category]),style:'streetwear',confirmed:true});
const wardrobe=[item('t1','top','blanc'),item('t2','top','noir'),item('t3','top','rose'),item('b1','bottom','bleu'),item('b2','bottom','noir'),item('b3','bottom','marron','available','Jogging baggy'),item('s1','shoes','rose'),item('s2','shoes','noir'),item('v1','outer','gris'),item('v2','outer','noir','laundry')];
test('five unique complete outfits',()=>{const r=generate(wardrobe);assert.equal(r.length,5);assert.equal(new Set(r.map(x=>x.id)).size,5);assert.ok(r.every(o=>o.items.top&&o.items.bottom&&o.items.shoes))});
test('locked shoes always retained',()=>assert.ok(generate(wardrobe,{}, {shoes:'s1'}).every(o=>o.items.shoes.id==='s1')));
test('unavailable and unconfirmed excluded',()=>{const w=[...wardrobe,{...item('t4','top','noir'),confirmed:false}];assert.ok(generate(w).every(o=>Object.values(o.items).every(g=>!g||g.status==='available'&&g.confirmed)))});
test('invalid lock never silently ignored',()=>assert.deepEqual(generate(wardrobe,{}, {outer:'v2'}),[]));
test('type constraints respected',()=>assert.ok(generate(wardrobe,{bottomType:'Jogging baggy'}).every(o=>o.items.bottom.id==='b3')));
test('required and forbidden outer',()=>{assert.ok(generate(wardrobe,{outer:'required'}).every(o=>o.items.outer));assert.ok(generate(wardrobe,{outer:'none'}).every(o=>o.items.outer===null))});
test('contradictory lock and type fail',()=>assert.deepEqual(generate(wardrobe,{bottomType:'Jogging baggy'},{bottom:'b1'}),[]));
test('empty wardrobe returns no results',()=>assert.deepEqual(generate([]),[]));
test('swap preserves others and excludes unavailable',()=>{let o=generate(wardrobe)[0];assert.ok(alternatives(wardrobe,o,'outer',{},{}).every(x=>x.garment.status==='available'&&x.garment.id!==o.items.outer?.id))});
test('neutral pair more coherent than clashing colors',()=>assert.ok(harmony('noir','rose')>harmony('rouge','bleu')));
test('score bounded',()=>{const r=generate(wardrobe);assert.ok(r.every(o=>o.score>=0&&o.score<=100));assert.ok(scoreOutfit(r[0].items).reasons.length)});
import {mask,infer,parseRequest} from '../src/studio.js';
test('filename suggestions',()=>{assert.equal(infer('Jean baggy.jpg').category,'bottom');assert.equal(infer('Nike TN Atlanta').category,'shoes');assert.deepEqual(infer('IMG_56'),{})});
test('connected matte preserves enclosed white print',()=>{const p=new Uint8ClampedArray(100).fill(255);for(const i of [6,7,8,11,13,16,17,18])p[i*4]=0;assert.ok(mask(p,5,5));assert.equal(p[3],0);assert.equal(p[51],255)});
test('uniform photo left intact',()=>assert.equal(mask(new Uint8ClampedArray(100).fill(255),5,5),false));
test('stylist filters and anchors only available items',()=>{const w=[{...wardrobe[6],name:'Nike TN Atlanta roses'}];const r=parseRequest('Soirée en jogging avec mes TN Atlanta',w);assert.equal(r.locks.shoes,'s1');assert.equal(r.config.occasion,'soirée');assert.equal(r.config.bottomType,'Jogging baggy');assert.ok(parseRequest('TN Atlanta',[]).error)});
import {editLook} from '../src/look.js';
test('change one piece and preserve the rest',()=>{
 const o=generate(wardrobe,{bottomType:'Jean baggy'})[0];
 const edit=editLook('change le bas pour un jogging',o,wardrobe,{}, {},{});
 assert.equal(edit.look.items.bottom.id,'b3');
 for(const k of ['top','outer','shoes'])assert.equal(edit.look.items[k],o.items[k]);
 assert.ok(editLook('change le bas',o,wardrobe,{}, {bottom:'b1'},{}).error);
});
test('remove only the jacket',()=>{
 const o=generate(wardrobe,{outer:'required'})[0];
 assert.equal(editLook('enlève la veste',o,wardrobe,{}, {},{}).look.items.outer,null);
});
import {dates,planWeek,resolveLook,suggest} from '../src/week.js';
test('seven local dates across a year boundary',()=>{
 const days=dates(new Date(2026,11,30));assert.equal(days[6],'2027-01-05');
});
test('photo suggestions avoid duplicates and ambiguous names',()=>{
 const w=[{id:'a',name:'Jean baggy noir'},{id:'b',name:'Jean baggy gris'}];
 assert.equal(suggest('jean-noir.webp',w),'a');
 assert.equal(suggest('Jean baggy.png',w),'');
 w[0].image='personal';assert.equal(suggest('jean-noir.webp',w),'');
});
test('planning respects unavailable pieces, locks and preserved days',()=>{
 const state={wardrobe,config:{},locks:{shoes:'s1'},memory:{}};
 const days=dates();state.week=planWeek(state,days);
 assert.equal(Object.keys(state.week).length,7);
 for(const ids of Object.values(state.week)){assert.equal(ids[2],'s1');assert.ok(!ids.includes('v2'))}
 const next=planWeek(state,days,days[1]);
 assert.deepEqual(next[days[0]],state.week[days[0]]);
 assert.notDeepEqual(next[days[1]],state.week[days[1]]);
 assert.equal(resolveLook(next[days[0]],wardrobe.filter(g=>g.id!=='s1'),{},{}),null);
});
