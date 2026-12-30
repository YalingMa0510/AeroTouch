// The left 954 × 736 viewport of the 1600 × 736 Gazebo replay is fixed.
// The fan atlas uses the same OGRE2 camera and SDF geometry as the scene download.
const E5Field=(()=>{
 const W=954,H=736
 const lens=W/(2*Math.tan(.96/2))
 const horizontal=Math.hypot(.46,.83),norm=Math.hypot(horizontal,.31)
 function project(x,y,z){
  const along=(.46*(x-1.2)+.83*y)/horizontal
  const depth=4.70*norm+(horizontal*along-.31*(z-1.45))/norm
  return [W/2+lens*(.83*(x-1.2)-.46*y)/horizontal/depth,
          H/2-lens*(.31*along+horizontal*(z-1.45))/norm/depth]
 }

 let assets
 function load(){
  if(!assets){
   const atlas=new Image()
   atlas.src='e5-fan.webp'
   assets=Promise.all([atlas.decode().then(()=>atlas),
    fetch('e5-samples.json').then(r=>{
     if(!r.ok)throw Error('E5 风速记录加载失败')
     return r.json()
    })]).catch(e=>{assets=null;throw e})
  }
  return assets
 }

 // 8 Hz, 0.05 m/s per unit, sampled from wind_applied.csv at the task time origin.
 // The three channels are east, rightward (−north), and up. Integrating once
 // makes the blade and tracer phases independent of playback rate and seeking.
 function track(data){
  const bytes=atob(data),count=bytes.length/3
  const distance=new Float64Array(count)
  const value=(i,k)=>(bytes.charCodeAt(3*i+k)-(k===1?0:128))/20
  for(let i=1;i<count;i++)distance[i]=distance[i-1]+(value(i-1,1)+value(i,1))/16
  return t=>{
   const pos=Math.min(count-1,8*Math.max(0,t)),i=Math.floor(pos),j=Math.min(i+1,count-1),a=pos-i
   const at=k=>value(i,k)*(1-a)+value(j,k)*a
   return {east:at(0),right:at(1),up:at(2),travel:distance[i]*(1-a)+distance[j]*a}
  }
 }

 function drawFlow(ctx,{east,right,up,travel}){
  if(right<.05)return
  const period=3.12
  ctx.lineCap='round'
  ctx.lineJoin='round'
  // Slow the arrows down to a fifth of the recorded rightward velocity.
  for(let row=0;row<4;row++){
   const point=d=>project(2.43+.08*east*d/right,1.84-d,
    1.5+(row-1.5)*.202+.10*up*d/right)
   for(let col=0;col<3;col++){
    const d=(travel*.2+row*.39+col*period/3+.38)%period
    const [x,y]=point(d),[x0,y0]=point(Math.max(0,d-.45))
    const angle=Math.atan2(y-y0,x-x0)
    ctx.globalAlpha=Math.min(1,d/.38,(period-d)/.22)*.94
    ctx.beginPath()
    ctx.moveTo(x0,y0);ctx.lineTo(x,y)
    for(const side of [-1,1]){
     ctx.moveTo(x,y);ctx.lineTo(x-9*Math.cos(angle+side*.55),y-9*Math.sin(angle+side*.55))
    }
    ctx.strokeStyle='rgba(0,56,82,.65)';ctx.lineWidth=5;ctx.stroke()
    ctx.strokeStyle='#36edff';ctx.lineWidth=2.8;ctx.stroke()
   }
  }
  ctx.globalAlpha=1
 }

 async function create(video,id){
  const [atlas,records]=await load()
  const read=track(records[id] ?? fastWind[id])
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H;canvas.className='e5Field'
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')
  const tile=document.createElement('canvas')
  const x=432,y=188,w=144,h=278
  tile.width=w;tile.height=h
  const mask=tile.getContext('2d',{willReadFrequently:true})
  let lastFrame=-1,lastTime=-1
  function paint(t){
   if(video.readyState<2)return
   const wind=read(t)
   const frame=Math.floor(wind.travel*1.9*7*24/(2*Math.PI))%24
   // The fixed camera sees only the grey wall and floor behind the fan.
   // Key out the foreground robot in this small area so it crosses in front.
   const videoFrame=Math.floor(video.currentTime*12)
   if(videoFrame!==lastTime||frame!==lastFrame||video.seeking){
    lastTime=video.seeking?-1:videoFrame
    lastFrame=frame
    mask.drawImage(video,x*video.videoWidth/1600,y*video.videoHeight/H,
                   w*video.videoWidth/1600,h*video.videoHeight/H,0,0,w,h)
    const rgba=mask.getImageData(0,0,w,h)
    const pixels=rgba.data
    for(let p=0;p<pixels.length;p+=4){
     const r=pixels[p],g=pixels[p+1],b=pixels[p+2]
     const error=Math.max(141-r,r-171,Math.abs(g-r-10)-4,Math.abs(b-g-6)-4)
     pixels[p+3]=Math.max(0,Math.min(255,(17-error)*22))
    }
    mask.putImageData(rgba,0,0)
    mask.globalCompositeOperation='source-in'
    mask.drawImage(atlas,(frame%6)*2*w,Math.floor(frame/6)*2*h,2*w,2*h,0,0,w,h)
    mask.globalCompositeOperation='source-over'
   }
   ctx.clearRect(0,0,W,H)
   ctx.drawImage(tile,x,y)
   drawFlow(ctx,wind)
   return wind.right
  }
  return {canvas,paint}
 }
 return {create}
})()
