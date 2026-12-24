const dbPromise=new Promise((resolve,reject)=>{
 const req=indexedDB.open('fit-studio',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('state');
 req.onsuccess=()=>resolve(req.result);
 req.onerror=()=>reject(req.error);
});
export async function load(){
 const db=await dbPromise;
 return new Promise((resolve,reject)=>{const req=db.transaction('state').objectStore('state').get('main');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
}
export async function persist(state){
 const db=await dbPromise;
 return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(structuredClone(state),'main');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});
}
export async function photo(file){
 if(!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)||file.size>20*1024*1024)throw Error('Photo JPEG, PNG, WebP ou AVIF (20 Mo maximum).');
 const bitmap=await createImageBitmap(file);
 const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const cx=canvas.getContext('2d');cx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 const p=cx.getImageData(0,0,canvas.width,canvas.height).data;
 let r=0,g=0,b=0,n=0;
 for(let y=Math.floor(canvas.height*.25);y<canvas.height*.75;y+=5)for(let x=Math.floor(canvas.width*.25);x<canvas.width*.75;x+=5){
 const i=(y*canvas.width+x)*4;if(p[i+3]<120)continue;r+=p[i];g+=p[i+1];b+=p[i+2];n++}
 return {image:canvas.toDataURL('image/webp',.88),rgb:n?[r/n,g/n,b/n]:null};
}
