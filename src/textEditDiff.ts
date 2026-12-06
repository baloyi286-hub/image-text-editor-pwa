export type TextEdit={oldText:string;newText:string;start:number;end:number};
/** Find the smallest contiguous changed span, preserving the original prefix/suffix. */
export function changedSpan(before:string,after:string):TextEdit|null{
 if(before===after)return null;
 let start=0;
 while(start<before.length&&start<after.length&&before[start]===after[start])start++;
 let oldEnd=before.length,newEnd=after.length;
 while(oldEnd>start&&newEnd>start&&before[oldEnd-1]===after[newEnd-1]){oldEnd--;newEnd--}
 return {oldText:before.slice(start,oldEnd),newText:after.slice(start,newEnd),start,end:oldEnd};
}
/** Approximate a substring's original horizontal bounds from font measurements.
 * A pixel-accurate bounding box requires per-word OCR geometry.
 */
export function spanBounds(text:string,start:number,end:number,width:number):{left:number;width:number}{
 const context=document.createElement('canvas').getContext('2d');
 if(!context||!text.length)return {left:0,width};
 context.font='16px Arial';
 const total=context.measureText(text).width||1;
 const left=width*context.measureText(text.slice(0,start)).width/total;
 const right=width*context.measureText(text.slice(0,end)).width/total;
 return {left,width:Math.max(1,right-left)};
}
