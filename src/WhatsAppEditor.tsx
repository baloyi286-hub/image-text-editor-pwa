import {detectWhatsAppBubbles} from './whatsAppDetection';
import {useRef,useState} from 'react';
type Bubble={id:number;side:'sender'|'receiver';text:string;time:string;reply:string;width:number;x:number;y:number;originalHeight?:number;detected?:boolean;originalText?:string;originalTime?:string;color?:string};
export default function WhatsAppEditor(){
 const [image,setImage]=useState<string>(''),[dimensions,setDimensions]=useState({w:740,h:1600});
 const [bubbles,setBubbles]=useState<Bubble[]>([]),[active,setActive]=useState<number|null>(null);
 const [replyTo,setReplyTo]=useState('');
 const [detecting,setDetecting]=useState(false);
 const [notice,setNotice]=useState('');
 const [reflow,setReflow]=useState(true);
 const stage=useRef<HTMLDivElement>(null);
 const nextId=useRef(1);
 const selected=bubbles.find(b=>b.id===active);
 const measureHeight=(b:Bubble)=>{const scale=dimensions.w/740,fs=29*scale,lh=38*scale,pad=20*scale;const approx=Math.max(1,Math.floor((b.width-2*pad)/(fs*.54)));const lines=b.text.split('\n').reduce((sum,p)=>sum+Math.max(1,Math.ceil(p.length/approx)),0);return Math.max(76*scale,(b.reply?68*scale:0)+pad+lines*lh+33*scale)};
 const patch=(id:number,change:Partial<Bubble>)=>setBubbles(prev=>{
  const before=prev.find(b=>b.id===id);if(!before)return prev;
  const after={...before,...change};
  const delta=measureHeight(after)-measureHeight(before);
  return prev.map(b=>b.id===id?after:reflow&&b.y>before.y?{...b,y:Math.max(0,b.y+delta)}:b);
 });
 const detectExisting=async()=>{
  if(!image)return;setDetecting(true);setNotice('Scanning message bubbles and reading their text…');
  try{
   const img=new Image();img.src=image;await img.decode();
   const found=await detectWhatsAppBubbles(img);
   const sampled=document.createElement('canvas');sampled.width=img.naturalWidth;sampled.height=img.naturalHeight;
   const context=sampled.getContext('2d');context?.drawImage(img,0,0);
   const mapped:Bubble[]=found.filter(b=>b.text.trim().length>=2).map(b=>{
    const px=context?.getImageData(Math.min(img.naturalWidth-1,Math.round(b.x+b.width*.12)),Math.min(img.naturalHeight-1,Math.round(b.y+b.height*.15)),1,1).data;
    const color=px?'rgb('+px[0]+','+px[1]+','+px[2]+')':undefined;
    return {id:nextId.current++,side:b.side,text:b.text,originalText:b.text,time:b.time,originalTime:b.time,reply:'',width:b.width,x:b.x,y:b.y,originalHeight:b.height,detected:true,color};
   });
   setBubbles(mapped);setActive(null);
   setNotice(found.length+' existing bubbles detected. Review each result; detection can miss bubbles or misread text.');
  }catch(e){setNotice('Detection failed: '+(e instanceof Error?e.message:String(e)))}finally{setDetecting(false)}
 };
 const add=(side:'sender'|'receiver')=>{
  const width=Math.round(dimensions.w*.65);
  const id=nextId.current++;
  const y=Math.min(dimensions.h-130,Math.max(80,bubbles.length?Math.max(...bubbles.map(b=>b.y))+120:dimensions.h*.38));
  const bubble:Bubble={id,side,text:'New message',time:'18:30',reply:replyTo,width,x:side==='sender'?dimensions.w-width-20:20,y};
  setBubbles(prev=>[...prev,bubble]);setActive(id);setReplyTo('');
 };
 const upload=(file?:File)=>{if(!file)return;const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>{setDimensions({w:img.naturalWidth,h:img.naturalHeight});setImage(url);setBubbles([]);setActive(null)};img.src=url};
 const drag=useRef<{id:number;startX:number;startY:number;x:number;y:number}|null>(null);
 const exportPNG=async()=>{
  if(!image)return;
  const bg=new Image();bg.src=image;await bg.decode();
  const canvas=document.createElement('canvas');canvas.width=dimensions.w;canvas.height=dimensions.h;
  const ctx=canvas.getContext('2d');if(!ctx)return;ctx.drawImage(bg,0,0,canvas.width,canvas.height);
  const scale=dimensions.w/740;
  for(const b of bubbles){
   if(b.detected&&b.text===b.originalText&&b.time===b.originalTime&&!b.reply)continue;
   // Preserve the existing bubble edges, reply graphics, and wallpaper.
   // Paint only the interior text zone of a detected bubble.
   if(b.detected){
    const inset=10*scale;
    ctx.fillStyle=b.color||(b.side==='sender'?'#11513d':'#242728');
    ctx.fillRect(b.x+inset,b.y+inset,Math.max(1,b.width-2*inset),Math.max(1,(b.originalHeight||measureHeight(b))-2*inset));
   }
   const fs=29*scale,pad=20*scale,lh=38*scale,replyHeight=b.reply?68*scale:0;
   ctx.font=fs+'px Arial';
   const max=b.width-2*pad;const lines:string[]=[];
   for(const paragraph of b.text.split('\n')){
    let line='';
    for(const word of paragraph.split(' ')){
     const candidate=line?line+' '+word:word;
     if(ctx.measureText(candidate).width>max&&line){lines.push(line);line=word}else line=candidate;
    }lines.push(line);
   }
   const height=Math.max(76*scale,replyHeight+pad+lines.length*lh+33*scale);
   if(!b.detected||height>(b.originalHeight||0)+10*scale){
    ctx.fillStyle=b.color||(b.side==='sender'?'#11513d':'#242728');
    ctx.beginPath();ctx.roundRect(b.x,b.y,b.width,height,14*scale);ctx.fill();
   }
   if(b.reply){ctx.fillStyle=b.side==='sender'?'#0a4032':'#353839';ctx.beginPath();ctx.roundRect(b.x+pad/2,b.y+pad/2,b.width-pad,replyHeight,8*scale);ctx.fill();ctx.fillStyle='#58bda5';ctx.font='bold '+(20*scale)+'px Arial';ctx.fillText('Reply',b.x+pad,b.y+27*scale);ctx.fillStyle='#e5e5e5';ctx.font=(18*scale)+'px Arial';ctx.fillText(b.reply.slice(0,32),b.x+pad,b.y+53*scale)}
   ctx.fillStyle='#f5f5f5';ctx.font=fs+'px Arial';lines.forEach((line,i)=>ctx.fillText(line,b.x+pad,b.y+replyHeight+pad+fs+i*lh));
   ctx.fillStyle='#aabbb5';ctx.font=(18*scale)+'px Arial';ctx.textAlign='right';ctx.fillText(b.time,b.x+b.width-pad,b.y+height-12*scale);ctx.textAlign='left';
  }
  const a=document.createElement('a');a.download='pixeltype-whatsapp.png';a.href=canvas.toDataURL('image/png');a.click();
 };
 return <section className="wa-editor">
  <div className="wa-tools"><label className="wa-upload">Upload WhatsApp screenshot<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/></label>
   <button disabled={!image} onClick={()=>add('sender')}>+ Sent bubble</button><button disabled={!image} onClick={()=>add('receiver')}>+ Received bubble</button>
   <button disabled={!image||detecting} onClick={detectExisting}>{detecting?'Detecting…':'Detect existing bubbles'}</button>
   <button disabled={!image} onClick={exportPNG}>Export PNG</button></div>
  <p className="wa-note">Detected messages remain visually unchanged until edited. Select a highlighted message to adjust its text or time. Existing bubble edges and wallpaper are retained where possible; complex replies and enlarged bubbles may still require manual correction.</p>
  <label className="wa-note"><input type="checkbox" checked={reflow} onChange={e=>setReflow(e.target.checked)}/> Automatically move following editable bubbles when text height changes</label>
  {notice&&<p role="status" className="wa-note">{notice}</p>}
  {image&&<div className="wa-viewport"><div className="wa-stage" ref={stage} style={{aspectRatio:dimensions.w+'/'+dimensions.h}}>
   <img src={image} alt="WhatsApp screenshot" draggable={false}/>
   {bubbles.map(b=><div key={b.id} className={'wa-bubble '+b.side+(b.detected?' wa-detected':'')+(b.detected&&(b.text!==b.originalText||b.time!==b.originalTime||!!b.reply)?' wa-edited':'')+(active===b.id?' active':'')}
    style={{left:b.x/dimensions.w*100+'%',top:b.y/dimensions.h*100+'%',width:b.width/dimensions.w*100+'%',fontSize:dimensions.w/740*29+'px',backgroundColor:b.detected&&(b.text!==b.originalText||b.time!==b.originalTime||!!b.reply)?b.color:undefined}}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setActive(b.id);drag.current={id:b.id,startX:e.clientX,startY:e.clientY,x:b.x,y:b.y}}}
    onPointerMove={e=>{const d=drag.current;if(!d||d.id!==b.id||!stage.current)return;const rect=stage.current.getBoundingClientRect();const scale=dimensions.w/rect.width;patch(b.id,{x:Math.max(0,Math.min(dimensions.w-b.width,d.x+(e.clientX-d.startX)*scale)),y:Math.max(0,Math.min(dimensions.h-40,d.y+(e.clientY-d.startY)*scale))})}}
    onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
    {b.detected&&b.text===b.originalText&&b.time===b.originalTime&&!b.reply?null:<>{b.reply&&<div className="wa-quoted"><strong>Reply</strong><span>{b.reply}</span></div>}
    <div className="wa-body">{b.text}</div><small>{b.time}</small></>}</div>)}
  </div></div>}
  {selected&&<div className="wa-fields"><h3>Edit message bubble</h3>
   {selected.detected&&<p className="wa-note">Detected from screenshot. The original bubble remains visible until you change its text or time. OCR may be inaccurate.</p>}
   <label>Message text<textarea rows={3} value={selected.text} onChange={e=>patch(selected.id,{text:e.target.value})}/></label>
   <label>Time<input type="time" value={selected.time} onChange={e=>patch(selected.id,{time:e.target.value})}/></label>
   <label>Bubble width <input type="range" min={dimensions.w*.3} max={dimensions.w*.9} value={selected.width} onChange={e=>{const width=Number(e.target.value);patch(selected.id,{width,x:Math.min(selected.x,dimensions.w-width)})}}/></label>
   <label>Reply to message<select value={selected.reply} onChange={e=>patch(selected.id,{reply:e.target.value})}><option value="">No reply</option>{bubbles.filter(b=>b.id!==selected.id).map(b=><option key={b.id} value={b.text}>{b.text.slice(0,45)}</option>)}</select></label>
   <label>Sender / receiver<select value={selected.side} onChange={e=>patch(selected.id,{side:e.target.value as 'sender'|'receiver'})}><option value="sender">Sender (green)</option><option value="receiver">Receiver (dark)</option></select></label>
   <button onClick={()=>{setBubbles(prev=>prev.filter(b=>b.id!==selected.id));setActive(null)}}>Delete bubble</button>
  </div>}
 </section>;
}
