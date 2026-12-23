/* Display only. Positions and orientations are compared at the same TCP origin. */
const Tracking=(()=>{
 const byId=id=>document.getElementById(id)
 const names=['X','Y','Z']
 const axes=[0,3]
 let mode='compare',lastData,paperPairs
 function product([w,x,y,z],[a,b,c,d]){
  return [w*a-x*b-y*c-z*d,w*b+x*a+y*d-z*c,w*c-x*d+y*a+z*b,w*d+x*c-y*b+z*a]
 }
 function paperPose([x,y,z,...q]){
  // R_WE = R_W,NED R_NED,TCP R_TCP,E. E axes in TCP: +Z, +X, +Y.
  const s=Math.SQRT1_2
  return [y,x,-z,...product(product([0,s,s,0],q),[.5,-.5,-.5,-.5])]
 }
 function pairsFor(data,paper){
  if(lastData!==data){lastData=data;paperPairs=null}
  if(!paper)return data.trajectory.pairs
  if(!paperPairs)paperPairs=data.trajectory.pairs.map(r=>paperPose(r.slice(0,7)).concat(paperPose(r.slice(7))))
  return paperPairs
 }
 function setup(redraw){
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{
   mode=b.dataset.mode
   for(const other of document.querySelectorAll('[data-mode]'))other.setAttribute('aria-pressed',other===b)
   redraw()
  }
  byId('frameChoice').onchange=redraw
 }
 function lineGraph(el,rows,end,compare,seek,refs=[]){
  const w=el.clientWidth,h=el.clientHeight,left=52,right=w-22,top=7,bottom=h-24
  let min=Infinity,max=-Infinity
  for(const [,a,b] of rows){
   min=Math.min(min,a,b??a);max=Math.max(max,a,b??a)
  }
  if(refs.length){
   max=Math.max(max,...refs.map(r=>r[1]))
   min=0
  }
  const span=max-min||Math.max(.01,Math.abs(max)*.04)
  const fullTurn=compare&&el.closest('#valveAngle')&&min>=-0.01&&max>=359.99&&max<=360.01
  const lo=fullTurn||refs.length?0:min-span*.08,hi=fullTurn?360:max+span*.08
  const x=t=>left+t/end*(right-left),y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top)
  const decimals=Math.max(0,Math.min(7,Math.ceil(-Math.log10(span/4))+1))
  const value=v=>Number(v.toFixed(decimals))
  let svg=''
  for(let j=0;j<=4;j++){
   const v=lo+(hi-lo)*j/4,cy=y(v)
   svg+='<path stroke="#dce5eb" stroke-dasharray="4 4" d="M'+left+' '+cy+'H'+right+'"/><text x="'+(left-7)+'" y="'+(cy+4)+'" text-anchor="end">'+value(v)+'</text>'
  }
  if(lo<0&&hi>0)svg+='<path stroke="#b1c2ce" d="M'+left+' '+y(0)+'H'+right+'"/>'
  const ticks=w>400?6:w>300?4:3
  for(let j=0;j<=ticks;j++){
   const t=end*j/ticks
   svg+='<text x="'+x(t)+'" y="'+(h-5)+'" text-anchor="middle">'+Number(t.toFixed(1))+(j===ticks?' s':'')+'</text>'
  }
  function curve(col,cls){
   let d='',prev=-Infinity
   for(const row of rows){
    const t=row[0]
    d+=(t-prev>(refs.length ? .00401 : .021)?'M':'L')+x(t).toFixed(2)+' '+y(row[col]).toFixed(2)
    prev=t
   }
   return '<path class="trace '+cls+'" d="'+d+'"/>'
  }
  svg+=compare?curve(2,'actual')+curve(1,'target'):curve(1,refs.length?'loadActual':'difference')
  refs.forEach(([,v],i)=>{
   svg+='<path class="trace guide guide'+i+'" d="M'+left+' '+y(v)+'H'+right+'"/>'
  })
  el.innerHTML='<svg role="img" viewBox="0 0 '+w+' '+h+'">'+svg+'</svg><div class="marker"><i></i>'+(compare?'<i class="simDot"></i>':'')+'</div>'
  const pick=e=>seek((e.clientX-el.getBoundingClientRect().left-left)/(right-left)*end)
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);pick(e)}
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))pick(e)}
  const marker=el.lastChild
  return (t,row)=>{
   marker.style.left=x(t)+'px'
   for(let j=0;j<marker.children.length;j++){
    const dot=marker.children[j]
    dot.hidden=!row
    if(row)dot.style.top=(y(row[j+1])-top)+'px'
   }
  }
 }
 // Load magnitudes are evaluated offline on the native 4 ms physics clock.
 // Keep them separate from paired, signed controller commands.
 let loadSource,channel,reference
 function loadChart(card,load,paper,end,seek,nearest,redraw){
  const {task,target}=load,force=task==='write'||task==='wipe'
  if(loadSource!==load){
   loadSource=load;channel=task==='write'?2:1;reference=0
  }
  const unit=force?'N':'N·m',digits=force?2:3
  const options=force?['板面法向','工具轴向']:[task==='valve'?'阀轴接触':'夹爪传递','工装阻力']
  const refs=force?[[task==='write'?'标称笔压':'标称法向力',target.nominal_force_N??target.normal_force_N]]:
   [['启动',target.breakaway_torque_Nm],['运行',target.coulomb_torque_Nm??target.running_torque_Nm]]
  const axis=channel===1?(paper?'ₓ<sup>W</sup>':'<sub>y</sub><sup>NED</sup>'):(paper?'ₓ<sup>E</sup>':'<sub>z</sub><sup>TCP</sup>')
  const title=force?'接触力　|F'+axis+'|':task==='valve'?'阀轴力矩':'灯泡轴向力矩'
  const rows=load.rows.map(r=>[r[0],r[channel]])
  const peak=rows.reduce((a,b)=>b[1]>a[1]?b:a)
  const ref=refs[reference]
  card.classList.add('loadChart')
  card.innerHTML='<h2><i></i><span>'+title+'</span><span class="readout"><small>'+(force?'标称':ref[0])+' − 实测</small><output>—</output><small>'+unit+'</small></span></h2>'+
   '<div class="traceTools"><div class="axes"></div><div class="measuredLabel">Gazebo 实测 <b class="measured">—</b> '+unit+'</div></div>'+
   '<div class="graph" aria-label="Gazebo '+options[channel-1]+'与 YAML 负载参考"></div>'+
   '<div class="loadFooter"><span>YAML</span><div class="guides"></div><button class="jumpPeak">峰值 '+peak[1].toFixed(digits)+' '+unit+' ↗</button></div>'
  const buttons=card.querySelector('.axes')
  options.forEach((name,i)=>{
   const button=document.createElement('button')
   button.textContent=name;button.dataset.channel=i+1;button.setAttribute('aria-pressed',channel===i+1)
   button.onclick=()=>{channel=i+1;redraw()}
   buttons.append(button)
  })
  refs.forEach(([label,v],j)=>{
   const tag=document.createElement(force?'span':'button')
   tag.textContent=label+' '+Number(v.toFixed(digits))+' '+unit
   tag.dataset.reference=j
   if(!force){
    tag.setAttribute('aria-pressed',reference===j)
    tag.title='切换右上角差值的参考线'
    tag.onclick=()=>{reference=j;redraw()}
   }
   card.querySelector('.guides').append(tag)
  })
  const jump=card.querySelector('.jumpPeak')
  jump.title='跳到峰值 '+peak[0].toFixed(3)+' s'
  jump.onclick=()=>seek(peak[0])
  const mark=lineGraph(card.querySelector('.graph'),rows,end,false,seek,refs)
  const measured=card.querySelector('.measured'),out=card.querySelector('output')
  return {paint(t){
   const p=nearest(rows,t),row=Math.abs(p[0]-t)<=.00201||((t===0||t===end)&&Math.abs(p[0]-t)<=.00401)?p:null
   mark(t,row)
   measured.textContent=row?row[1].toFixed(digits):'—'
   out.textContent=row?(ref[1]-row[1]).toFixed(digits):'—'
  }}
 }
 function render(data,end,seek,nearest,redraw){
  const plot=byId('plots'),paper=byId('frameChoice').value==='paper'
  plot.replaceChildren()
  byId('trackBar').hidden=false
  byId('frameHint').textContent=paper?'世界系 ΣW · X 前 / Y 左 / Z 上　　末端系 ΣE · x 沿工具前向':'世界系 NED · X 北 / Y 东 / Z 下　　末端系 TCP · z 沿工具前向'
  const pairs=pairsFor(data,paper),charts=[]
  const tag=paper?'ₓ<sup>E</sup>':'<sub>z</sub><sup>TCP</sup>'
  const defs=[
   ['position','末端位置','mm',2],['attitude','末端姿态','°',5],
   ['axialForce','任务力　F'+tag,'N',2],['axialTorque','任务力矩　τ'+tag,'N·m',3]
  ]
  // The valve's joint angle is independent of the TCP orientation.
  if(data.bulbRoll)defs[2]=['bulbRoll','工具绕轴转角','圈',3]
  if(data.valveAngle)defs[2]=['valveAngle','阀门转角','°',2]
  defs.forEach(([id,title,unit,digits],i)=>{
   const pose=i<2,norm=pose&&mode==='norm',axis=axes[i],compare=mode==='compare'||(!pose&&mode==='norm')
   const signals=id==='bulbRoll'?data.bulbRoll:id==='valveAngle'?data.valveAngle:data.wrench?.[id]
   const card=document.createElement('section')
   card.className='chart tracking';card.id=id
   plot.append(card)
   const load=data.contactLoad
   if(load&&!pose&&!signals?.length&&i===(['write','wipe'].includes(load.task)?2:3)){
    charts.push(loadChart(card,load,paper,end,seek,nearest,redraw))
    return
   }
   const inactive=!pose&&!signals?.length
   const label=inactive?'无参考值':pose&&(compare||norm)?(i?'夹角误差':'距离误差'):'误差'
   const unitText=i===1&&!compare&&!norm?'':unit
   card.innerHTML='<h2><i></i><span>'+title+'</span><span class="readout"><small>'+label+'</small><output>—</output><small>'+unitText+'</small></span></h2>'
   if(inactive){card.classList.add('inactive');card.title='没有可比较的负载参考或跟踪数据';return}
   const tool=document.createElement('div');tool.className='traceTools'
   card.append(tool)
   if(pose&&!norm){
    const choices=document.createElement('div');choices.className='axes'
    for(const k of i?[3,4,5,6]:[0,1,2]){
     const b=document.createElement('button')
     b.dataset.axis=k;b.setAttribute('aria-pressed',k===axis)
     b.innerHTML=k<3?names[k]:'q<sub>'+'wxyz'[k-3]+'</sub>'
     b.onclick=()=>{axes[i]=k;redraw()}
     choices.append(b)
    }
    tool.append(choices)
   }
   const legend=document.createElement('div');legend.className='traceLegend'
   legend.innerHTML=norm?(i?'四元数夹角 · °':'三维距离 · mm'):
     '<span>设定 <b class="refValue"></b></span><span>仿真 <b class="simValue"></b></span>'
   tool.append(legend)
   const ref=legend.querySelector('.refValue'),sim=legend.querySelector('.simValue')
   const el=document.createElement('div');el.className='graph'
   el.setAttribute('aria-label',card.querySelector('h2 span').textContent+' · '+(norm?label:compare?'设定和仿真':'设定减仿真'))
   card.append(el)
   const raw=pose?data.pose.map(([t],j)=>[t,pairs[j][axis],pairs[j][axis+7]]):signals
   const rows=norm?data.pose.map(r=>[r[0],r[i+1]]):compare?raw:raw.map(([t,a,b])=>[t,a-b])
   const mark=lineGraph(el,rows,end,compare,seek)
   const output=card.querySelector('output')
   charts.push({paint(t,point){
    const sample=nearest(rows,t),row=Math.abs(sample[0]-t)<=(t===end ? .02001 : .0101)?sample:null
    mark(t,row)
    const pair=row&&!norm?nearest(raw,t):null
    if(!norm){
     ref.textContent=pair?pair[1].toFixed(digits):'—'
     sim.textContent=pair?pair[2].toFixed(digits):'—'
    }
    const metric=pose&&(compare||norm)
    const error=metric?point?.[i+1]:pair?pair[1]-pair[2]:null
    output.textContent=row&&Number.isFinite(error)?error.toFixed(metric?2:digits):'—'
   }})
  })
  return charts
 }
 return {setup,render,paperPose}
})()
