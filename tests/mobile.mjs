import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4173'},stdio:'inherit'});
let browser;
try {
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:393,height:873},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173');
 await page.getByText('Ton prochain fit.').waitFor();
 await page.getByRole('button',{name:'Ouvrir mon dressing'}).click();
 const fixtures=[['Tee noir','top','T-shirt','noir'],['Tee blanc','top','T-shirt','blanc'],['Baggy bleu','bottom','Jean baggy','bleu'],['Jogging gris','bottom','Jogging baggy','gris'],['TN rose','shoes','Sneakers','rose'],['Superstar','shoes','Sneakers','noir'],['Zip gris','outer','Zip','gris']];
 for(const [name,category,type,color] of fixtures){
  await page.getByRole('button',{name:'+ Ajouter une pièce'}).click();
  await page.locator('input[name=name]').fill(name);
  if(name==='Tee noir'){await page.locator('#photo-input').setInputFiles('icon.png');await page.locator('.preview img').waitFor()}
  await page.locator('select[name=category]').selectOption(category);
  await page.locator('select[name=type]').selectOption(type);
  await page.locator('select[name=color]').selectOption(color);
  await page.getByRole('button',{name:'Enregistrer la pièce'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
 }
 const picker=page.waitForEvent('filechooser');
 await page.locator('[data-action=match]').click();
 await (await picker).setFiles(['icon.png','icon-192.png']);
 await page.locator('[data-mapping="0"]').selectOption({label:'Tee blanc'});
 await page.locator('[data-mapping="1"]').selectOption({label:'Tee blanc'});
 assert.ok(await page.locator('#confirm-map').isDisabled());
 await page.locator('[data-mapping="1"]').selectOption({label:'Baggy bleu'});
 await page.locator('#confirm-map').click();
 await page.locator('dialog').waitFor({state:'hidden'});
 assert.equal(await page.locator('.garment').count(),7);
 assert.equal(await page.locator('.garment img').count(),3);
 await page.locator('#nav').getByRole('button',{name:'Studio'}).click();
 await page.locator('[data-anchor=shoes]').selectOption({label:'TN rose'});
 assert.equal(await page.locator('.variant').count(),5);
 await page.locator('#request').fill('soirée avec un jogging');await page.locator('#stylist button').click();assert.match(await page.locator('.piece').nth(1).innerText(),/Jogging gris/);await page.locator('[data-config=bottomType]').selectOption('auto');
 assert.match(await page.locator('.piece').nth(2).innerText(),/TN rose/);
 await page.locator('[data-swap=bottom]').click();
 await page.locator('[data-slot=bottom]').first().click();
 await page.getByRole('button',{name:'Sauvegarder'}).click();
 await page.locator('#nav').getByRole('button',{name:'Collection'}).click();
 await page.locator('.saved-grid article.panel').waitFor();
 await page.reload();
 await page.locator('.saved-grid article.panel').waitFor();
 await page.locator('#nav').getByRole('button',{name:'Studio'}).click();
 await page.locator('.variant').first().waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await mkdir('screenshots',{recursive:true});
 for(const pose of ['standing','seated']){
  await page.locator('[data-pose='+pose+']').click();
  await page.locator('#look').waitFor();
  assert.ok(await page.locator('#look').evaluate(c=>c.toDataURL().length>15000));
  await page.screenshot({path:'screenshots/'+pose+'.png',fullPage:true});
 }
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action=export-fit]').click()]);
 assert.equal(download.suggestedFilename(),'fit-seated.png');
 await page.locator('#request').fill('Change le haut');
 await page.locator('#stylist button').click();
 assert.match(await page.locator('#reply').innerText(),/restent en place/);
 await page.locator('[data-pose=flat]').click();
 await page.screenshot({path:'screenshots/mobile-studio.png',fullPage:true});
 await page.locator('[data-page=week]').click();
 await page.locator('[data-action=plan]').click();
 assert.equal(await page.locator('[data-day]').count(),7);
 await page.reload();
 await page.locator('[data-day]').first().waitFor();
 assert.equal(await page.locator('[data-day]').count(),7);
 await page.screenshot({path:'screenshots/week.png',fullPage:true});
 await page.locator('[data-wear]').first().click();
 await page.locator('.variant').first().waitFor();
 assert.deepEqual(errors,[]);
 console.log('Mobile: dressing, photo, génération, verrouillage, swap, sauvegarde, persistance, viewport OK.');
} finally {await browser?.close();server.kill()}
