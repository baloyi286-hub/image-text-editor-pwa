/**
 * Reflow a single OCR line by moving its unchanged trailing pixels.
 * The original glyphs remain pixels, not regenerated fonts.
 * Safe only on nearly uniform backgrounds; caller must use a fallback otherwise.
 */
export function makeLineReflowPatch(
 image:HTMLImageElement,
 line:{left:number;top:number;width:number;height:number},
 changeStart:number,changeEnd:number,newWidth:number,
 canvasWidth:number,canvasHeight:number,
 background:string
):{canvas:HTMLCanvasElement;left:number;top:number}|null{
 const sx=image.naturalWidth/canvasWidth,sy=image.naturalHeight/canvasHeight;
 const oldEnd=line.left+changeEnd;
 const oldStart=line.left+changeStart;
 const oldWidth=changeEnd-changeStart;
 const delta=newWidth-oldWidth;
 const originalRight=line.left+line.width;
 const shiftedRight=originalRight+delta;
 if(oldStart<0||shiftedRight>canvasWidth-1||shiftedRight<oldStart||line.top<0||line.top+line.height>canvasHeight)return null;
 // Only move text on a flat background. Photographs and gradients require inpainting.
 const probe=document.createElement('canvas');probe.width=5;probe.height=3;
 const pc=probe.getContext('2d',{willReadFrequently:true});if(!pc)return null;
 const locations=[oldStart,oldEnd,originalRight].map(x=>Math.min(canvasWidth-1,Math.max(0,x)));
 locations.forEach((x,i)=>pc.drawImage(image,Math.floor(x*sx),Math.floor(Math.max(0,line.top-2)*sy),1,1,i,0,1,1));
 const colors=pc.getImageData(0,0,3,1).data;
 const brightness=[0,1,2].map(i=>(colors[i*4]+colors[i*4+1]+colors[i*4+2])/3);
 if(Math.max(...brightness)-Math.min(...brightness)>32||Math.min(...brightness)<175)return null;
 const patchLeft=Math.floor(oldStart);
 const patchTop=Math.max(0,Math.floor(line.top-2));
 const patchRight=Math.ceil(Math.max(originalRight,shiftedRight)+2);
 const patchBottom=Math.min(canvasHeight,Math.ceil(line.top+line.height+2));
 const w=Math.ceil(patchRight-patchLeft),h=Math.ceil(patchBottom-patchTop);
 if(w<1||h<1||w>4096)return null;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
 const suffixWidth=originalRight-oldEnd;
 if(suffixWidth>0){
  // Sample the exact trailing characters from the original screenshot and
  // translate them by the width difference, preserving original letter spacing.
  ctx.drawImage(image,oldEnd*sx,patchTop*sy,suffixWidth*sx,h*sy,
   oldEnd+delta-patchLeft,0,suffixWidth,h);
 }
 return {canvas,left:patchLeft,top:patchTop};
}
