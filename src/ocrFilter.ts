/**
 * Conservative OCR screening. OCR engines can hallucinate letters from UI
 * icons, particularly in social engagement toolbars.
 * This is a heuristic filter, not a semantic icon detector.
 */
export type OCRToken={text:string;confidence:number;bbox:{x0:number;y0:number;x1:number;y1:number}};
const letters=/\p{L}/u;
const emoji=/\p{Extended_Pictographic}/u;
export function validOCRToken(token:OCRToken):boolean{
 const t=token.text.trim();
 if(!t||emoji.test(t)||token.confidence<55)return false;
 if(!/[\p{L}\p{N}]/u.test(t))return false;
 // Reject isolated hallucinated single-letter tokens unless very confident.
 if([...t].length===1&&letters.test(t)&&token.confidence<85)return false;
 return true;
}
export function isLikelyToolbar(tokens:OCRToken[]):boolean{
 if(tokens.length<3)return false;
 const joined=tokens.map(t=>t.text.trim()).filter(Boolean);
 if(joined.length<3)return false;
 const longWords=joined.filter(t=>(t.match(/\p{L}/gu)||[]).length>=6).length;
 const numeric=joined.filter(t=>/\d/.test(t)).length;
 const short=joined.filter(t=>t.length<=4).length;
 // Social icon/counter rows usually contain several short number-bearing
 // fragments and no ordinary sentence structure.
 return numeric>=2&&short>=Math.ceil(joined.length*.6)&&longWords===0;
}
export function cleanOCRLine(text:string):string{
 return text.replace(/\p{Extended_Pictographic}/gu,'').replace(/\s{2,}/g,' ').trim();
}
