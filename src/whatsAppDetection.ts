import {createWorker} from 'tesseract.js';
export type FoundBubble={x:number;y:number;width:number;height:number;side:'sender'|'receiver';text:string;time:string};
export async function detectWhatsAppBubbles(img:HTMLImageElement):Promise<FoundBubble[]>{
 const w=img.naturalWidth,h=img.naturalHeight;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return [];
 ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,w,h).data;
 // Detect broad, nearly uniform WhatsApp dark-green or charcoal message
 // surfaces; ignore small icons and textured wallpaper.
 const classify=(x:number,y:number):number=>{
  const i=(y*w+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
  if(g>35&&g<125&&g>r*1.35&&g>b*1.12&&r<85)return 1;
  if(Math.abs(r-g)<20&&Math.abs(g-b)<20&&r>=25&&r<=85)return 2;
  return 0;
 };
 const stride=Math.max(2,Math.round(w/260)),cols=Math.ceil(w/stride),rows=Math.ceil(h/stride);
 const mask=new Uint8Array(cols*rows);
 for(let cy=0;cy<rows;cy++)for(let cx=0;cx<cols;cx++){
  const x=Math.min(w-1,cx*stride),y=Math.min(h-1,cy*stride);
  mask[cy*cols+cx]=classify(x,y);
 }
 const visited=new Uint8Array(mask.length),components:{x:number;y:number;width:number;height:number;side:'sender'|'receiver'}[]=[];
 for(let i=0;i<mask.length;i++){
  if(!mask[i]||visited[i])continue;
  const kind=mask[i],stack=[i];visited[i]=1;
  let x0=cols,y0=rows,x1=0,y1=0,count=0;
  while(stack.length){
   const p=stack.pop()!,x=p%cols,y=Math.floor(p/cols);count++;
   x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
   for(const n of [p-1,p+1,p-cols,p+cols]){
    if(n<0||n>=mask.length||visited[n]||mask[n]!==kind)continue;
    if(Math.abs(n%cols-x)+Math.abs(Math.floor(n/cols)-y)!==1)continue;
    visited[n]=1;stack.push(n);
   }
  }
  const bw=(x1-x0+1)*stride,bh=(y1-y0+1)*stride;
  if(bw<w*.22||bw>w*.94||bh<22||bh>h*.42||count<15)continue;
  const density=count/((x1-x0+1)*(y1-y0+1));
  if(density<.48)continue;
  components.push({x:x0*stride,y:y0*stride,width:Math.min(bw,w-x0*stride),height:Math.min(bh,h-y0*stride),side:kind===1?'sender':'receiver'});
 }
 const filtered=components.sort((a,b)=>b.width*b.height-a.width*a.height).filter((b,i,all)=>!all.slice(0,i).some(a=>b.x>=a.x&&b.y>=a.y&&b.x+b.width<=a.x+a.width&&b.y+b.height<=a.y+a.height)).sort((a,b)=>a.y-b.y).slice(0,35);
 const worker=await createWorker('eng');
 try{
  const results:FoundBubble[]=[];
  for(const b of filtered){
   const crop=document.createElement('canvas');crop.width=b.width;crop.height=b.height;
   crop.getContext('2d')?.drawImage(img,b.x,b.y,b.width,b.height,0,0,b.width,b.height);
   const result=await worker.recognize(crop);
   const raw=result.data.text.trim();
   if(!raw||result.data.confidence<30)continue;
   const timeMatch=raw.match(/(?:^|\s)([01]?\d|2[0-3]):[0-5]\d(?:\s|$)/);
   const time=timeMatch?.[0].trim()||'18:30';
   const text=raw.replace(timeMatch?.[0]||'','').trim();
   results.push({...b,text,time});
  }
  return results;
 }finally{await worker.terminate()}
}
