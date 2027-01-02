'use strict'
const $=id=>document.getElementById(id)
const icons={
 book:'M12 6c-3-2-6-2-10-2v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 16v-5m0-4v.2',
 external:'M7 17 19 5M8 5h11v11',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 write:'m15 5 4 4m-16 12 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16zM14 21h7',
 wipe:'M3 4h18v13H3zM7 21h10m-5-4v4M6 13h6m3 0h3',
 insert:'M4 3h16M9 3v10h6V3M3 12v9h18v-9M12 13v4m-2-2 2 2 2-2',
 valve:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 9V2m2 12 6 4m-10-4-6 4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 bulb:'M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8zM9 20h6m-5 2h4',
 layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 timeline:'M5 3v18M9 5h11M9 12h7M9 19h11M3 5h4m-4 7h4m-4 7h4',
 table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 play:'M6 3.5v17L20 12z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 full:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',close:'M5 5l14 14M5 19 19 5',right:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',
 movie:'M3 5h13v14H3zM16 10l6-4v12l-6-4'
}
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const tasks={write:'书写',wipe:'擦黑板',insert:'插装',valve:'拧阀门',bulb:'换灯泡'}
const envs={E1:'无接触，理想轨迹跟踪',E2:'无接触，加入滞后、噪声、关节摩擦',E3:'仅接触（考虑接触摩擦力），无附加滞后、噪声和关节摩擦',E4:'接触（含接触摩擦力），加入滞后、噪声、关节摩擦',E5:'E4 + 左侧轴流风机等效侧风，面向板从左向右，6 m/s'}
const envShort={E1:envs.E1,E2:'无接触 · 有扰动',E3:'仅接触 · 含接触摩擦',E4:'接触 · 有扰动',E5:'左侧风 6 m/s'}
const noContact=e=>e==='E1'||e==='E2'
const versions={aerotouchfast:{atfast:'E1–E4 无风 · E5 左侧风'},aerotouchadaptive:{atadaptive:'E1–E4 无风 · E5 左侧风'},aerotouchv2:{v2:'E1–E4 无风 · E5 左侧风'},aerotouch:{aerotouch:'E1–E4 无风 · E5 左侧风',aerowind:'迎风 9.5 m/s · L2'},'wbc-improved':{improved:'P3 组合方案 · 连续悬停验证'},wbc:{new:'本轮 · W2 重新整定'},flyinghand:{fixed:'固定参数 · 独立测试',adaptive:'分场景参数 · 独立测试'}}
const labels={start_motion:'开始运动',position_10mm:'位置首次超差',orientation_5deg:'姿态首次超差',operation:'操作',contact:'接触',entry:'入孔',collision:'碰撞',protection:'保护触发',truncated:'中断',rotor_clipping:'旋翼限幅',actuator_saturation:'执行器饱和',motor_clipping:'电机限幅',joint_speed:'关节超速',solver_error:'求解失败',invalid_control_tick:'控制无效',invalid_state:'状态无效',interface_speed:'接口超速',disabled:'停用'}
const state={paper:'wbc',task:'insert',env:'E4',level:'L1',version:null}
let db,run,series,video,generation=0,frame=0,charts=[],events=[],csv=[],opened='',elapsed=0
const dataURL='../replay/'
const mediaPath=station=>(station?'station.mp4':'video.mp4')+'?v=hd1'
// A script wrapper keeps the compressed curves readable from a local file URL.
async function readSeries(script){
 if(script.series)return script.series
 if(!script.packed)throw Error('曲线数据不完整，请刷新页面')
 if(!window.DecompressionStream)throw Error('请使用新版 Chrome、Edge、Firefox 或 Safari 打开回放')
 const bytes=Uint8Array.from(atob(script.packed),c=>c.charCodeAt(0))
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).json()
}
const get=async url=>{
 if(Object.hasOwn(snapshot,url))return snapshot[url]
 if(!url.startsWith(dataURL)||!url.endsWith('/series.json'))throw Error('缺少数据 '+url)
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.src=url.slice(0,-4)+'js?v=hd1'
  s.onload=async()=>{
   s.remove()
   try{
    const data=await readSeries(s)
    if(!data?.pose)throw Error('曲线数据损坏，请刷新页面')
    resolve(data)
   }catch(error){reject(error)}
  }
  s.onerror=()=>{s.remove();reject(Error('缺少曲线文件，请完整解压展示包'))}
  document.head.append(s)
 })
}
const prefix=location.protocol==='file:'?'#':'?'
const time=t=>String(Math.floor(Math.round(t*10)/600)).padStart(2,'0')+':'+(Math.round(t*10)%600/10).toFixed(1).padStart(4,'0')
const fmt=n=>Number.isFinite(n)?n.toFixed(3):'—'
const options=(el,items,value)=>{el.replaceChildren(...items.map(([k,v])=>new Option(v,k)));el.value=value;el.disabled=items.length<2}
const trialOrder=(a,b)=>(db.order[a.id]??a.seed)-(db.order[b.id]??b.seed)
const trialLabel=(r,i)=>[r.id,r.wipeRound?r.wipeRound+' · 种子 '+r.seed:'第 '+(db.order[r.id]??i+1)+' 次 · 种子 '+r.seed]
const group=r=>r.source==='fh'?r.policy:r.source==='e5'?'aerotouch':r.source
// The eight repeats use the original seeds. Count one round at a time.
const rows=()=>db.runs.filter(r=>group(r)===state.version).map(r=>state.firstRound&&r.task===state.task?(db.priorByRepeat.get(r.id)||r):r)
const improved=()=>state.paper==='wbc-improved'
const isV2=()=>state.paper==='aerotouchv2'
const isFast=()=>state.paper==='aerotouchfast'
const isAdaptive=()=>state.paper==='aerotouchadaptive'
const aero=()=>state.paper==='aerotouch'||isV2()||isAdaptive()||isFast()
const isHeadwind=()=>['aerowind'].includes(state.version)
const toolMode=()=>state.paper==='wbc'||improved()||aero()
const conditions=()=>aero()&&isHeadwind()?['E4']:Object.keys(envs).filter(e=>toolMode()||e!=='E5')
const free=e=>noContact(e)||(state.task==='write'&&!toolMode())
const levelName=(l,t=state.task)=>l+' '+(t==='write'?db.levels[l].write.tool:db.levels[l].label)
const levels=e=>aero()&&isHeadwind()?['L2']:free(e)?['free']:Object.keys(db.levels)
const loadMetrics={
 write:'笔具与笔尖标称力',wipe:'板面法向力',insert:'单侧径向间隙',
 valve:'启动 / 运行阻力矩',bulb:'启动 / 运行阻力矩'
}
function loadValue(l){
 const spec=db.levels[l][state.task]
 switch(state.task){
  case 'write':return spec.nominal_force_N+' N'
  case 'wipe':return spec.normal_force_N+' N'
  case 'insert':return spec.radial_clearance_mm+' mm'
  case 'valve':return spec.breakaway_torque_Nm+' / '+spec.coulomb_torque_Nm+' N·m'
  case 'bulb':return spec.breakaway_torque_Nm+' / '+spec.running_torque_Nm+' N·m'
 }
}
function loadLabel(l){
 if(l==='free')return '无负载'
 if(state.task==='write')return levelName(l)
 return levelName(l)+' · '+(state.task==='insert'?'间隙 ':'')+loadValue(l)
}
function renderLoadGuide(){
 const {task,env,level}=state
 const list=$('loadLevels')
 $('loadHeading').textContent='负载分档 · '+tasks[task]
 list.replaceChildren()
 if(task==='write'&&!toolMode()){
  $('loadMetric').textContent='Flying Hand 书写未配置分档负载。'
  return
 }
 $('loadMetric').textContent=loadMetrics[task]+(toolMode()?'（E3、E4、E5）':'（仅 E3、E4）')
 for(const l of Object.keys(db.levels)){
  const code=document.createElement('dt'),value=document.createElement('dd')
  code.textContent=levelName(l)
  value.textContent=loadValue(l)
  if(!free(env)&&l===level)code.setAttribute('aria-current','true')
  list.append(code,value)
 }
}
function button(parent,text,fn){
 const b=document.createElement('button');b.innerHTML=text;b.onclick=fn;parent.append(b);return b
}
const wipeScores={"ad26-aa-E3-wipe-L1-s988227":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L1-s982472":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L1-s976346":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L1-s974214":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L2-s984966":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L2-s969472":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L2-s989455":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L2-s987892":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L3-s971198":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L3-s973877":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L3-s972122":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E3-wipe-L3-s974411":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L2-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L2-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L2-s875279":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L2-s858403":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L3-s860553":{"final":true,"first":false,"remaining":0,"exitOK":true,"miss":9,"rework":9.719906},"ad26-aa-E4-wipe-L3-s853636":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E4-wipe-L3-s879540":{"final":true,"first":false,"remaining":0,"exitOK":true,"miss":4,"rework":11.301459},"ad26-aa-E4-wipe-L3-s856895":{"final":true,"first":false,"remaining":0,"exitOK":true,"miss":6,"rework":6.079085},"ad26-aa-E5-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-gn-wipe-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-gn-wipe-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-gn-wipe-s875279":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-gn-wipe-s858403":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L3-s860553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L3-s853636":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L3-s879540":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-aa-E5-wipe-L3-s856895":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L1-s988227":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L1-s982472":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L1-s976346":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L1-s974214":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L2-s984966":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L2-s969472":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L2-s989455":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L2-s987892":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L3-s971198":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L3-s973877":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L3-s972122":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E3-wipe-L3-s974411":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L2-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L2-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L2-s875279":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L2-s858403":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L3-s860553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L3-s853636":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L3-s879540":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E4-wipe-L3-s856895":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L2-s850751":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"av2-E5-wipe-L2-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L2-s875279":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"av2-E5-wipe-L2-s858403":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L3-s860553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L3-s853636":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L3-s879540":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"av2-E5-wipe-L3-s856895":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L1-s988227":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L1-s982472":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L1-s976346":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L1-s974214":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L2-s984966":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L2-s969472":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L2-s989455":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L2-s987892":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L3-s971198":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L3-s973877":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L3-s972122":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E3-wipe-L3-s974411":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L2-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L2-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L2-s875279":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L2-s858403":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L3-s860553":{"final":true,"first":false,"remaining":0,"exitOK":true,"miss":9,"rework":8.737405},"ad26-ft-E4-wipe-L3-s853636":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L3-s879540":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E4-wipe-L3-s856895":{"final":true,"first":false,"remaining":0,"exitOK":true,"miss":11,"rework":6.983046},"ad26-ft-E5-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L2-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L2-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L2-s875279":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L2-s858403":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"ad26-ft-E5-wipe-L3-s860553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L3-s853636":{"final":true,"first":false,"remaining":0,"exitOK":true,"miss":16,"rework":11.081351},"ad26-ft-E5-wipe-L3-s879540":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"ad26-ft-E5-wipe-L3-s856895":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L1-s988227-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L1-s982472-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L1-s976346-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L1-s974214-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L2-s984966-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L2-s969472-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L2-s989455-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-control-Aero123-w2v2-e2-val-wipe-E2-L2-s987892-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-active-residual-Aero123-w2v2-e2-val-wipe-E2-L3-s971198-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-active-residual-Aero123-w2v2-e2-val-wipe-E2-L3-s973877-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-active-residual-Aero123-w2v2-e2-val-wipe-E2-L3-s972122-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-p3-active-residual-Aero123-w2v2-e2-val-wipe-E2-L3-s974411-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-Aero01-w2v2-fresh-board-val-wipe-E1-L1-s853173-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-Aero04-w2v2-fresh-board-val-wipe-E1-L1-s852704-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-Aero04-w2v2-fresh-board-val-wipe-E1-L1-s851485-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-Aero04-w2v2-fresh-board-val-wipe-E1-L1-s872947-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL2-Aero01-w2v2-fresh-board-val-wipe-E1-L2-s850751-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL2-Aero04-w2v2-fresh-board-val-wipe-E1-L2-s878553-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL2-Aero04-w2v2-fresh-board-val-wipe-E1-L2-s875279-g202":{"final":false,"first":false,"remaining":0,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL2-Aero04-w2v2-fresh-board-val-wipe-E1-L2-s858403-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL3-Aero01-w2v2-fresh-board-val-wipe-E1-L3-s860553-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-Aero04-w2v2-fresh-board-val-wipe-E1-L3-s853636-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-Aero04-w2v2-fresh-board-val-wipe-E1-L3-s879540-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-Aero04-w2v2-fresh-board-val-wipe-E1-L3-s856895-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL2-AeroWind-w2v2-fresh-board-val-wipe-E1-L2-s850751-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL2-AeroW4-w2v2-fresh-board-val-wipe-E1-L2-s878553-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL2-AeroW4-w2v2-fresh-board-val-wipe-E1-L2-s875279-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL2-AeroW4-w2v2-fresh-board-val-wipe-E1-L2-s858403-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL1-E5-w2v2-fresh-board-val-wipe-E1-L1-s853173-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-E5-w2v2-fresh-board-val-wipe-E1-L1-s852704-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-E5-w2v2-fresh-board-val-wipe-E1-L1-s851485-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL1-E5-w2v2-fresh-board-val-wipe-E1-L1-s872947-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL2-E5-w2v2-fresh-board-val-wipe-E1-L2-s850751-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL2-E5-w2v2-fresh-board-val-wipe-E1-L2-s878553-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL2-E5-w2v2-fresh-board-val-wipe-E1-L2-s875279-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-at01-wipeL2-E5-w2v2-fresh-board-val-wipe-E1-L2-s858403-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-E5-w2v2-fresh-board-val-wipe-E1-L3-s860553-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-E5-w2v2-fresh-board-val-wipe-E1-L3-s853636-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-E5-w2v2-fresh-board-val-wipe-E1-L3-s879540-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-at01-wipeL3-E5-w2v2-fresh-board-val-wipe-E1-L3-s856895-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L1-s988227-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L1-s982472-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L1-s976346-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L1-s974214-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L2-s984966-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L2-s969472-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L2-s989455-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-control-freshR1-w2v2-e2-val-wipe-E2-L2-s987892-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshR1-w2v2-e2-val-wipe-E2-L3-s971198-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshR1-w2v2-e2-val-wipe-E2-L3-s973877-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshR1-w2v2-e2-val-wipe-E2-L3-s972122-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshR1-w2v2-e2-val-wipe-E2-L3-s974411-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2bo-wipeL2-freshE4R7-w2v2-fresh-board-val-wipe-E1-L2-s850751-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2bo-wipeL2-freshE4R7-w2v2-fresh-board-val-wipe-E1-L2-s878553-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2bo-wipeL2-freshE4R7-w2v2-fresh-board-val-wipe-E1-L2-s875279-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2bo-wipeL2-freshE4R7-w2v2-fresh-board-val-wipe-E1-L2-s858403-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL1-freshE4R7-w2v2-fresh-board-val-wipe-E1-L1-s853173-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL3-freshE4R7-w2v2-fresh-board-val-wipe-E1-L3-s860553-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL3-freshE4R7-w2v2-fresh-board-val-wipe-E1-L3-s853636-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL1-freshE4R7-w2v2-fresh-board-val-wipe-E1-L1-s852704-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL3-freshE4R7-w2v2-fresh-board-val-wipe-E1-L3-s879540-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL1-freshE4R7-w2v2-fresh-board-val-wipe-E1-L1-s851485-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL1-freshE4R7-w2v2-fresh-board-val-wipe-E1-L1-s872947-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-v2base-wipeL3-freshE4R7-w2v2-fresh-board-val-wipe-E1-L3-s856895-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L2-s850751-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L1-s853173-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshE4R1-w2v2-fresh-board-val-wipe-E1-L3-s860553-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshE4R1-w2v2-fresh-board-val-wipe-E1-L3-s853636-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L2-s878553-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L1-s852704-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshE4R1-w2v2-fresh-board-val-wipe-E1-L3-s879540-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L1-s851485-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L2-s875279-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L2-s858403-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-p3-active-freshE4R1-w2v2-fresh-board-val-wipe-E1-L1-s872947-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-p3-active-residual-freshE4R1-w2v2-fresh-board-val-wipe-E1-L3-s856895-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L1-s851485":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L2-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L2-s878553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L2-s875279":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-align-pro-E5-wipe-L2-s858403":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-align-pro-E5-wipe-L3-s860553":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L3-s853636":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L3-s879540":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-pro-E5-wipe-L3-s856895":{"final":false,"first":false,"remaining":10,"exitOK":true,"miss":10,"rework":0},"wbcc-align-w2-E5-wipe-L1-s853173":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-w2-E5-wipe-L1-s852704":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-w2-E5-wipe-L1-s851485":{"final":false,"first":false,"remaining":0,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L1-s872947":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-w2-E5-wipe-L2-s850751":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"wbcc-align-w2-E5-wipe-L2-s878553":{"final":false,"first":false,"remaining":11,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L2-s875279":{"final":false,"first":false,"remaining":23,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L2-s858403":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L3-s860553":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L3-s853636":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L3-s879540":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"wbcc-align-w2-E5-wipe-L3-s856895":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L1-s73201-adaptive":{"final":false,"first":false,"remaining":44,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L1-s73201-fixed":{"final":false,"first":false,"remaining":35,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L3-s73201-adaptive":{"final":false,"first":false,"remaining":56,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L3-s73201-fixed":{"final":false,"first":false,"remaining":64,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L2-s73201-adaptive":{"final":false,"first":false,"remaining":35,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L2-s73201-fixed":{"final":false,"first":false,"remaining":45,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L2-s73202-adaptive":{"final":false,"first":false,"remaining":53,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L2-s73202-fixed":{"final":false,"first":false,"remaining":59,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L1-s73202-fixed":{"final":false,"first":false,"remaining":41,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L1-s73202-adaptive":{"final":false,"first":false,"remaining":47,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L3-s73202-fixed":{"final":false,"first":false,"remaining":52,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L3-s73202-adaptive":{"final":false,"first":false,"remaining":56,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L1-s73203-fixed":{"final":false,"first":false,"remaining":53,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L1-s73203-adaptive":{"final":false,"first":false,"remaining":54,"exitOK":true,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L3-s73203-fixed":{"final":false,"first":false,"remaining":64,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L3-s73203-adaptive":{"final":false,"first":false,"remaining":58,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L2-s73203-fixed":{"final":false,"first":false,"remaining":58,"exitOK":false,"miss":null,"rework":null},"vpadCalW2-test-wipe-E1-L2-s73203-adaptive":{"final":false,"first":false,"remaining":56,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L2-s850751-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L1-s853173-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-fresh-board-val-wipe-E1-L3-s860553-wp":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L3-s853636-wp":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L2-s878553-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L1-s852704-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-fresh-board-val-wipe-E1-L3-s879540-wp":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L1-s851485-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-fresh-board-val-wipe-E1-L2-s875279-g202":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-fresh-board-val-wipe-E1-L2-s858403-g202":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-fresh-board-val-wipe-E1-L1-s872947-wp":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-fresh-board-val-wipe-E1-L3-s856895-wp":{"final":false,"first":false,"remaining":null,"exitOK":false,"miss":null,"rework":null},"w2v2-e2-val-wipe-E2-L1-s988227-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L1-s982472-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L1-s976346-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L1-s974214-smooth-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L2-s984966-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L2-s969472-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L2-s989455-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L2-s987892-contact-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L3-s971198-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L3-s973877-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L3-s972122-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0},"w2v2-e2-val-wipe-E2-L3-s974411-wp-clock1":{"final":true,"first":true,"remaining":0,"exitOK":true,"miss":0,"rework":0}}
// The frozen score is preserved in originalOK. Only contact wiping has a new endpoint.
const metricNames={final:'最终任务完成',first:'首遍擦净',accuracy:'位姿精度达标',joint:'联合达标',original:'原始判据通过'}
const metricNotes={
 final:'接触擦板允许补擦，须正常完成、通过退出检查且两排零残留。其他任务沿用原判据。',
 first:'仅统计接触擦板。两排首次擦完均无残留，并通过最终验收。其他格不适用。',
 accuracy:'按各试次原有的位姿误差、覆盖率和联锁检查统计。',
 joint:'同一次试验须同时满足最终任务完成和位姿精度要求。',
 original:'沿用各组发布时的任务判据。擦板还检查擦除顺序、运动方向和接触。'
}
function applyCompletion(){
 const all=[...db.runs,...db.priorById.values(),...wipeRepeat]
 const byID=new Map(all.map(r=>[r.id,r]))
 for(const r of all){
  if(r.originalOK===undefined)r.originalOK=r.complete
  const x=wipeScores[r.id]
  if(x){
   r.finalClean=x.final;r.firstClean=x.first;r.missed=x.miss;r.actualExtra=x.rework
  }
  if(x||r.rerun)r.complete=r.finalClean
  r.joint=!!(r.complete&&r.accurate)
 }
 for(const r of all){
  if(r.task!=='wipe'||r.level==='free')continue
  const ref=byID.get(r.previous||r.calm||r.baseline)
  if(!ref||ref.seed!==r.seed||ref.task!==r.task||ref.level!==r.level)continue
  if('oldOk' in r){r.oldOk=ref.complete;r.oldJoint=ref.joint}
  if('oldSuccess' in r)r.oldSuccess=ref.complete
 }
}
function metricHit(r,key){
 switch(key){
  case 'original':return r.originalOK
  case 'first':return r.firstClean
  case 'accuracy':return r.accurate
  case 'joint':return r.joint
  default:return r.complete
 }
}
function matrixSummary(all,key){
 const subset=key==='first'?all.filter(r=>r.firstClean!=null):all
 const n=subset.length,hits=subset.filter(r=>metricHit(r,key)).length
 $('matrixLabel').textContent=metricNames[key]+'次数 / 总次数'
 $('matrixNote').textContent=metricNotes[key]
 $('matrixTotal').textContent=n?hits+'/'+n+' · '+Number((100*hits/n).toFixed(2))+'%':'—'
}
function exportMatrix(){
 const data=[['版本','工况','负载','任务','种子','最终任务完成','首遍擦净','精度达标','联合达标','原始任务判据','首遍残留数','补擦实际用时 s','试次编号']]
 const flag=v=>v==null?'':Number(v)
 for(const r of rows())data.push([state.version,r.env,r.level,tasks[r.task],r.seed,flag(r.complete),flag(r.firstClean),flag(r.accurate),flag(r.joint),flag(r.originalOK),r.missed??'',r.actualExtra??'',r.id])
 const url=URL.createObjectURL(new Blob(['\ufeff'+data.map(line=>line.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url;a.download=state.version+'-matrix.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}

function renderMatrix(){
 const metric=$('matrixMetric').value
 matrixSummary(rows(),metric)
 renderLoadGuide()
 const {task,env,level}=state,all=rows()
 const m=$('matrix')
 m.innerHTML='<span class="corner">工况</span>'+Object.values(tasks).map(name=>'<span class="taskLabel">'+name+'</span>').join('')
 for(const e of conditions()){
  const desc=envs[e]
  const loads=aero()?levels(e):noContact(e)?['free']:Object.keys(db.levels)
  for(const l of loads){
   const key=l==='free'?e:e+'-'+l
   const row=document.createElement('div')
   row.className='condition'
   row.textContent=key
   row.title=desc+(l==='free'?'':' · '+db.levels[l].label)
   m.append(row)
   for(const [t,name] of Object.entries(tasks)){
    const available=t!=='write'||l==='free'||toolMode()
    const list=all.filter(r=>r.task===t&&r.env===e&&r.level===l)
    const relevant=metric!=='first'||(t==='wipe'&&l!=='free')
    const hits=list.filter(r=>metricHit(r,metric)).length
    const b=button(m,relevant&&list.length?hits+'/'+list.length:'—',()=>navigate({task:t,env:e,level:l}))
    b.dataset.cell=t+'-'+key
    b.title=name+' · '+key+' '+(t==='write'&&l!=='free'&&available?db.levels[l].write.tool+' · ':'')+desc+' · '+(!relevant?'不适用':list.length?metricNames[metric]+' '+hits+' 次，共 '+list.length+' 次':available?'暂无记录':'书写未配置分档负载')
    b.disabled=!available
    b.setAttribute('aria-label',b.title)
    b.setAttribute('aria-pressed',available&&task===t&&env===e&&(l==='free'||level===l))
    if(relevant&&list.length)b.className=hits===list.length?'filled allPassed':hits?'filled':'filled noPass'
   }
  }
 }
}
function boardPreview(){
 const {target_yz_m,center_enu_m,lines}=db.board
 const paths=target_yz_m.map(line=>{
  const pts=line.map(([y,z])=>[380+(center_enu_m[1]-y)*1000,210+(center_enu_m[2]-z)*1000].join(',')).join(' ')
  return '<polyline stroke="'+(line[0][1]>center_enu_m[2]?'#eff5f9':'#ffde7a')+'" points="'+pts+'"/>'
 }).join('')
 $('empty').innerHTML='<svg class="chalkboard" viewBox="0 0 760 420" aria-label="两行书写目标" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg><h2>书写目标 · '+lines.join(' / ')+'</h2><p>左下黑板 · 与擦黑板共用板面 · 目标轨迹预览</p>'
}
function renderOutcome(trial){
 $('wipeClean')?.remove()
 const note=$('outcomeNote')
 note.replaceChildren()
 note.hidden=true
 $('outcomes').hidden=!trial
 for(const [id,passed,yes,no] of [
  ['status',trial?.complete,'最终完成','任务失败'],
  ['accuracy',trial?.accurate,'精度达标','精度不达标']
 ]){
  const badge=$(id)
  badge.hidden=!trial
  badge.textContent=trial?(passed?yes:no):''
  badge.className=trial?(passed?'ok':'fail'):''
 }
 if(!trial)return
 function line(label,text){
  const p=document.createElement('p'),b=document.createElement('b')
  b.textContent=label
  p.append(b,text)
  note.append(p)
  note.hidden=false
 }
 const extra=trialNotes[trial.id]||{}
 if(trial.improved&&trial.noVideo){
  line('任务备注',trial.reason||'任务阶段无有效数据，计为失败。')
  return
 }
 if(trial.improved)line('跟踪误差','位置峰值 '+fmt(trial.stats[0][2])+' mm，姿态峰值 '+fmt(trial.stats[1][2])+'°。')
 if(trial.windMean!=null)line('侧风回读','满幅均速 '+fmt(trial.windMean)+' m/s，向右分量 '+fmt(trial.windRight)+' m/s。')
 if(trial.strict!=null&&!trial.aero&&trial.task==='insert'&&!noContact(trial.env)){
  const status=ok=>ok?'通过':'未通过'
  line('插装验收','允许轻触 '+status(trial.complete)+'，零触碰 '+status(trial.strict)+'。最小间隙 '+fmt(trial.margin)+' mm，离线峰值力 '+fmt(trial.forcePeak)+' N。')
 }
 if(trial.finalClean!=null){
  $('status').className=trial.originalOK?'ok':'fail'
  $('status').textContent=trial.originalOK?'原判据通过':'原判据未通过'
  const clean=document.createElement('span')
  clean.className=trial.finalClean?'ok':'fail'
  clean.textContent=trial.finalClean?'最终擦净':'最终未通过'
  clean.id='wipeClean'
  $('outcomes').prepend(clean)
  if(trial.wipeRound)line('擦板过程',trial.wipeRound+' · 首遍上排剩 '+trial.upperMiss+' 个，下排剩 '+trial.lowerMiss+' 个。'+(trial.wipeOrder?'按序擦除。':'擦除顺序未通过。')+'补擦实际用时 '+fmt(trial.actualExtra)+' s。')
 }
 if(!trial.wipeRound&&trial.firstClean!=null&&trial.complete){
  line('擦板过程',(trial.firstClean?'首遍擦净':'首遍剩余 '+trial.missed+' 个标记')+(trial.actualExtra?'，补擦用时 '+fmt(trial.actualExtra)+' s':'')+'。'+(!trial.originalOK?'最终零残留，过程未通过原判据。':''))
 }
 if(trial.v2||trial.adaptive||trial.fast){
  if(trial.chalk)line('板面检查','末次残留 '+trial.chalk.join(' / ')+' 个标记，局部补擦 '+trial.retry+' 次。'+(trial.unseen?'图像过期或缺失 '+trial.unseen+' 次。':'')+(trial.inhibit?'运动余量不足，跳过补擦 '+trial.inhibit+' 次。':''))
  if(trial.depth!=null)line('插装过程','入孔 '+fmt(trial.depth)+' mm，保持 '+fmt(trial.held)+' s，'+(trial.touched?'有触碰':'无触碰')+'，纠偏 '+trial.realign+' 次。离线接触峰值 '+fmt(trial.contactPeak)+' N。')
 }
 if(trial.bulbSpin){
  const turns=n=>n==null?'未开始':n.toFixed(3)+' 圈'
  const w=trial.wrist,l=trial.lamp
  line('末关节 F','旋出段 '+turns(w.out_turns)+'，旋入段 '+turns(w.in_turns)+'。'+(l?'':'无接触，仅验证轨迹。'))
  if(l){
   line('灯座实测','旧灯最多旋出 '+turns(l.removed)+'，新灯最多旋入 '+turns(l.installed)+'。结束时新灯'+(l.lit_end?'已点亮。':'未点亮。'))
   line('传力矩峰值','旧灯 '+l.old_peak.toFixed(4)+' N·m，新灯 '+l.white_peak.toFixed(4)+' N·m。')
  }
 }
 if(trial.valveTarget===360){
  const text=noContact(trial.env)?'无接触，按单圈轨迹是否走完判定。静态工装仅供定位。':
   '峰值 '+trial.peakDeg.toFixed(3)+'°，受控结束时 '+trial.endDeg.toFixed(3)+'°。目标为单向 360°，无需回零。'
  line(noContact(trial.env)?'轨迹验证':'阀门实测',text)
 }
 if(!trial.complete)line('任务备注',trial.reason||extra.reason||trial.interruption||'未通过任务验收，记录未说明具体原因。')
 if(!trial.accurate){
  const [mm,deg]=trial.stats.map(a=>a[2])
  const over=trial.blocked?'联锁退出':mm>10&&deg>5?'位置和姿态均超限':mm>10?'位置超限':deg>5?'姿态超限':'覆盖不足'
  let text='位置峰值 '+fmt(mm)+' mm（限值 10 mm），姿态峰值 '+fmt(deg)+'°（限值 5°）。'
  if(extra.coverage!=null)text+='全程有效覆盖率 '+extra.coverage.toFixed(2)+'%，要求至少 99.9%。'
  if(extra.incomplete)text+='跟踪数据覆盖检查未通过。'
  line(over,text)
 }else if(trial.complete&&(db.priorByRepeat.has(trial.id)||db.repeatByPrior.has(trial.id))){
  line('跟踪误差','位置峰值 '+fmt(trial.stats[0][2])+' mm，姿态峰值 '+fmt(trial.stats[1][2])+'°。')
 }
}
function navigate(changes={},push=true){
 Object.assign(state,changes)
 $('alignedInfo').hidden=state.paper!=='wbc'&&!improved()
 $('improvedInfo').hidden=!improved()
 $('originalInfo').hidden=improved()||aero()
 $('aeroInfo').hidden=!aero()||isV2()||isAdaptive()||isFast()
 $('fastInfo').hidden=!isFast()
 $('adaptiveInfo').hidden=!isAdaptive()
 $('v2Info').hidden=!isV2()
 for(const el of document.querySelectorAll('.e5guide'))el.hidden=!toolMode()||isHeadwind()
 if(!toolMode()&&state.env==='E5')state.env='E4'
 if(aero()&&isHeadwind()){
  state.env='E4';state.level='L2'
 }
 state.firstRound=db.repeatByPrior.has(changes.trial)||
  (!changes.trial&&state.firstRound&&state.paper==='wbc'&&state.env==='E2'&&['wipe','bulb'].includes(state.task))
 stop()
 const gen=++generation
 if(video){releaseMovie(video);video.removeAttribute('src');video.load()}
 $('screen').replaceChildren()
 video=series=run=null;charts=[];events=[];opened=''
 $('error').hidden=true
 const {paper,task,env,version}=state
 $('replayLabel').textContent='Gazebo 高清回放'
 for(const b of $('papers').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.paper===paper)
 $('workspace').hidden=paper==='more';$('pending').hidden=paper!=='more'
 if(paper==='more'){if(push)history.pushState(null,'',prefix+'paper=more');return}
 const all=rows()
 if(!free(env)&&!db.levels[state.level])state.level='L1'
 const level=free(env)?'free':state.level
 const matches=all.filter(r=>r.task===task&&r.env===env&&r.level===level).sort(trialOrder)
 if(isAdaptive()&&task==='wipe'&&env==='E4'&&level==='L3')matches.push(...wipeRepeat)
 run=matches.find(r=>r.id===changes.trial)||matches[0]
 const url=new URLSearchParams({paper,task,env,level,version})
 if(run)url.set('trial',run.id)
 history[push?'pushState':'replaceState'](null,'',prefix+url)
 document.title=tasks[task]+' · '+(isFast()?'AeroTouchFast 仿真':isAdaptive()?'AeroTouchAdaptive 仿真':isV2()?'AeroTouchV2 仿真':aero()?'AeroTouch 仿真':improved()?'WBC 改进':paper==='wbc'?'WBC 整定':'Flying Hand')+' · AeroTouch'
 $('title').textContent=task==='write'&&toolMode()?'书写 windylab / 2027':tasks[task]
 if(task==='bulb'&&toolMode())$('title').textContent=run?.bulbSpin?'换灯泡 · 连续旋转':'换灯泡 · 历史分段旋转'
 if(task==='valve')$('title').textContent=toolMode()?'拧阀门 · 0° → 360°':'拧阀门 · 历史往返任务'
 $('threadReadout').hidden=true
 $('progress').hidden=!toolMode()
 renderProgress()
 for(const b of $('tasks').children)b.setAttribute('aria-pressed',b.dataset.task===task)
 renderMatrix()
 options($('version'),Object.entries(versions[paper]),version)
 options($('env'),conditions().map(e=>[e,e+'  '+envShort[e]]),env)
 $('env').title=env+' '+envs[env]
 if(aero()&&isHeadwind())$('env').options[0].textContent='E4 + 迎风'
 const choices=levels(env).map(l=>[l,loadLabel(l)])
 options($('level'),choices,level)
 $('level').title=task==='write'&&level!=='free'?db.levels[level].write.tool+' · 笔尖刚度 '+db.levels[level].write.spring_stiffness_N_m+' N/m':task==='insert'&&!free(env)?'销径 '+db.levels[level].insert.peg_diameter_mm+' mm，孔径 '+db.levels[level].insert.hole_diameter_mm+' mm':(!free(env)&&['valve','bulb'].includes(task)?'启动力矩 / 运行阻力矩':'')
 options($('trial'),run?matches.map(trialLabel):[['','暂无试次']],run?.id||'')
 $('active').hidden=!run;$('empty').hidden=!!run
 renderOutcome(run)
 $('provenance').textContent=run?'原始记录  '+run.id+'   ·   旧 '+run.original+'  →  '+env+'   ·   Gazebo 连杆与工装回放':''
 if(run?.improved)$('provenance').textContent='本轮记录  '+run.id+'   ·   '+env+' '+envs[env]
 if(run&&(run.e2||run.e3||run.ideal)){
  const source=run.original===env?'':'原 '+run.original+' → '
  $('provenance').textContent='原始记录  '+run.id+'   ·   '+source+env+' '+envs[env]+(run.ideal?'':' · 时钟修复版')+(noContact(env)?' · Gazebo 连杆回放':' · Gazebo 连杆与工装回放')
 }
 $('cameraLabel').hidden=!!run?.station
 $('cameraLabel').textContent=noContact(env)?'末端近景':'工位近景'
 $('scene').hidden=!run?.station
 $('scene').value=run?.station?'station':'free'
 if(run?.bulbSpin)$('provenance').textContent='原始记录  '+run.id+' · '+env+' · 末关节连续旋转 · 每程指令 2.10 圈'+(run.lamp?' · 标称传力矩 0.55 N·m':' · 无接触轨迹')
 if(run?.valveTarget===360){
  $('provenance').textContent='原始记录  '+run.id+'   ·   '+env+' '+envs[env]+(noContact(env)?' · 无接触轨迹':' · Gazebo 阀轴实测')
 }
 if(run?.aero)$('provenance').textContent=(run.fast?'AeroTouchFast · ':run.adaptive?'AeroTouchAdaptive · ':run.v2?'AeroTouchV2 · ':'AeroTouch · ')+(run.env==='E5'?'E5 左侧风 6 m/s':run.windCase?'迎风 9.5 m/s · L2':'E1–E4 无风')+' · '+run.id+' · Gazebo 连杆与工装回放'
 if(run?.aligned)$('provenance').textContent=(improved()?'WBC 改进':'WBC 整定')+' · '+env+' · '+(env==='E5'?'左侧风 6 m/s':'夹爪随轮滚转')+' · '+run.id
 if(run?.station)$('provenance').textContent+='　·　工位近景采用 E4 的静态工装，仅供定位'
 if(task==='write'&&toolMode()&&level!=='free')$('provenance').textContent+=(run?'　·　':'')+levelName(level)+' · 笔尖刚度 '+db.levels[level].write.spring_stiffness_N_m+' N/m · 接触半径 '+db.levels[level].write.tip_radius_mm+' mm · 仿真设定'
 if(toolMode()&&run&&!noContact(env)&&['wipe','bulb'].includes(task))$('provenance').textContent+='　·　'+(task==='wipe'?'左下黑板 · windylab / 2027':'左上灯座')
 renderTable()
 $('empty').classList.toggle('preview',task==='write'&&toolMode()&&!run)
 if(!run||run.noVideo){
  $('empty').hidden=false;$('active').hidden=true
  if(task==='write'&&toolMode()&&!run){boardPreview();if(toolMode()&&!noContact(env)&&level!=='free')$('empty').querySelector('p').textContent=levelName(level)+' · 目标轨迹预览 · 等待正式验证';return}
  if(run?.improved&&run.noVideo){
   $('empty').textContent='无有效任务轨迹，已计入失败次数。'
   return
  }
  $('empty').innerHTML=icon('movie')+'<h2>'+(task==='write'?'WindyLab 书写待采集':run?.noVideo?'试次未进入任务阶段':version==='new'&&['E2','E3','E4'].includes(env)?'等待正式验证':'该组合暂无仿真记录')+'</h2><p>'+env+' · '+envs[env]+'　/　'+loadLabel(level)+'</p>'
  return
 }
 $('play').disabled=true;$('loading').hidden=false;$('loading').textContent='正在载入录像…'
 $('clock').max=run.end;$('end').textContent=time(run.end)
 $('plots').replaceChildren();$('trackBar').hidden=true
 renderEvents();update(0)
 openVideo(gen).catch(e=>{if(gen===generation)$('loading').textContent=e.message})
}
function restore(){
 const q=new URLSearchParams(location.hash.slice(1)||location.search||'trial=w2v2-e2-spin2-val-bulb-E2-L1-s974388-smooth-clock1')
 if(!location.hash && !location.search)q.delete('trial')
 if(!q.has('paper'))q.set('paper','aerotouchfast')
 let trialId=q.get('trial')||''
 if(q.get('paper')==='aerotouchfast'){
  const equivalent=fastRuns.find(r=>r.id.split('-').slice(2).join('-')===trialId.split('-').slice(2).join('-'))
  if(equivalent)trialId=equivalent.id
  else if(!q.has('task'))trialId=(fastRuns.find(r=>r.env==='E4'&&r.task==='wipe'&&r.level==='L3')||fastRuns[0]).id
 }
 const r=wipeRepeat.find(r=>r.id===trialId)||db.runs.find(r=>r.id===trialId||r.replacedValve===trialId)||db.runs.find(r=>r.bulbSpin&&r.replaces===trialId)||db.runs.find(r=>r.valveTarget===360&&(r.env==='E1'?r.id.replace(/-clock1$/,''):(r.replacedValve||r.id)).replace('-v360b-val-valve-','-val-valve-')===trialId)||db.priorById.get(q.get('trial'))
 const paper=r?(r.fast?'aerotouchfast':r.adaptive?'aerotouchadaptive':r.v2?'aerotouchv2':r.aero?'aerotouch':r.improved?'wbc-improved':r.source==='fh'?'flyinghand':'wbc'):['wbc-improved','flyinghand','aerotouch','aerotouchv2','aerotouchadaptive','aerotouchfast'].includes(q.get('paper'))?q.get('paper'):q.get('view')==='flyinghand'?'flyinghand':'wbc'
 const list=versions[paper]||versions.wbc
 const version=r?group(r):Object.hasOwn(list,q.get('version'))?q.get('version'):(paper==='aerotouchfast'?'atfast':paper==='aerotouchadaptive'?'atadaptive':paper==='aerotouchv2'?'v2':paper==='aerotouch'?'aerotouch':paper==='wbc-improved'?'improved':paper==='wbc'?'new':'fixed')
 const task=r?.task||(Object.hasOwn(tasks,q.get('task'))?q.get('task'):'insert')
 const env=r?.env||(q.get('env')==='E0'?'E2':Object.hasOwn(envs,q.get('env'))?q.get('env'):'E4')
 navigate({paper,version,task,env,level:r?.level||q.get('level')||'L1',trial:r?.id},false)
}
function renderV2(p){
 const all=v2Runs, cell=rows().filter(r=>r.env===state.env&&r.task===state.task&&r.level===(free(state.env)?'free':state.level))
 const group=state.env
 const sel=all.filter(r=>r.group===group)
 const label=group==='E5'?'E5 左侧风 6 m/s':group+' 无风'
 const count=(xs,key)=>xs.filter(r=>key==='both'?r.complete&&r.accurate:r[key]).length
 const rate=(xs,key='complete')=>xs.length?count(xs,key)+'/'+xs.length+'（'+Number((100*count(xs,key)/xs.length).toFixed(1))+'%）':'待发布'
 const node=(el,parent,text,cls)=>{const x=document.createElement(el);if(cls)x.className=cls;if(text!=null)x.textContent=text;parent.append(x);return x}
 const link=(parent,title,href)=>{const a=node('a',parent,title);a.href=href;return a}
 const open=p.querySelector('.v2trials')?.open
 p.replaceChildren()
 node('strong',p,'AeroTouchV2　当前格最终完成 '+rate(cell)+'　·　精度达标 '+count(cell,'accurate')+'/'+cell.length+'　·　联合达标 '+count(cell,'both')+'/'+cell.length)
 node('div',p,label+'　最终完成 '+rate(sel)+'　·　同口径 AeroTouch '+rate(sel,'oldOk')+'　·　联合达标 '+rate(sel,'both'),'attotals')
 node('div',p,'全部工况　最终完成 '+rate(all)+'　·　同口径 AeroTouch '+rate(all,'oldOk')+'　·　联合达标 '+rate(all,'both'),'attotals')
 const safety=all.filter(x=>x.terminal==='CRASH').length
 if(safety)node('div',p,'全组 '+all.length+' 次中有 '+safety+' 次非计划落地或失高（CRASH）。本轮仅为仿真验证。','atdesc')
 if(all.length<220)node('div',p,'分批发布中，已核验 '+all.length+'/220 次。分母仅含已发布记录。','atdesc')
 if(run){
  const parts=[run.finished?'任务段用时 '+fmt(run.elapsed)+' s':'中断前记录 '+fmt(run.elapsed)+' s','基座倾角峰值 '+fmt(run.tilt)+'°']
  if(run.oldOk&&run.complete)parts.push('同种子用时 '+fmt(run.oldTime)+' → '+fmt(run.elapsed)+' s')
  if(run.noVideo)parts.splice(0,2,'未进入有效任务段，计入失败')
  if(run.handover&&!run.noVideo)parts.push('保护交回飞控，'+run.handover)
  if(run.slowest!=null)parts.push('进度倍率 '+run.slowest.toFixed(2)+'–'+run.fastest.toFixed(2))
  if(run.invalidWind)node('div',p,'同种子补跑。首次风速回读全为零（'+run.invalidWind+' 条），未计入 E5。','atdesc')
  if(run.wind)parts.push('满幅风速均值 '+run.wind.mean.toFixed(2)+' m/s')
  node('div',p,parts.join('　·　'),'atdesc')
  if(run.level!=='free'&&run.task==='insert')node('div',p,'允许销套轻触 '+(run.complete?'通过':'未通过')+'　·　原零触碰 '+(run.strict?'通过':'未通过')+'　·　同种子原版按轻触口径 '+(run.oldOk?'通过':'未通过'),'atdesc')
 }
 const bar=node('div',p,null,'atbar')
 if(run)link(bar,'对照 AeroTouch · 同种子','?'+new URLSearchParams({paper:'aerotouch',trial:run.previous}))
 link(bar,'原评分逐次 CSV','../aerotouch-v2.csv')
 link(bar,'工况汇总 CSV','../aerotouch-v2-summary.csv')
 node('button',bar,'方法与评分说明').onclick=()=>$('info').showModal()
 const summary=node('details',p,null,'atcompare')
 node('summary',summary,'按任务查看成功率和中断次数')
 const grid=node('table',node('div',summary,null,'scroll')),cols=node('tr',node('thead',grid))
 for(const h of ['全部工况','最终完成','原版同口径','联合达标','中断','原判据通过'])node('th',cols,h)
 const body=node('tbody',grid)
 for(const t of [...Object.keys(tasks),'all']){
  const xs=t==='all'?all:all.filter(r=>r.task===t),row=node('tr',body)
  for(const v of [tasks[t]||'合计',rate(xs),rate(xs,'oldOk'),rate(xs,'both'),xs.length-count(xs,'finished'),rate(xs,'strict')])node('td',row,v)
 }
 node('p',summary,'含 E1、E2 无接触跟踪，E3 至 E5 接触任务。中断表示未正常完成全程。')
 const d=node('details',p,null,'atcompare v2trials');d.open=!!open
 node('summary',d,'对照全部 '+all.length+' 次 · 点击种子查看回放')
 node('div',d,'全组最终完成 '+rate(all)+'　·　原零触碰口径 '+rate(all,'strict')+'　·　精度达标 '+rate(all,'accurate')+'　·　联合达标 '+rate(all,'both'),'attotals')
 const w=node('div',d,null,'scroll'),table=node('table',w),tr=node('tr',node('thead',table))
 for(const h of ['工况','任务','种子','任务','原判据','精度','原版同口径','位置 mm','姿态 °','倾角 °','用时 s'])node('th',tr,h)
 const b=node('tbody',table)
 for(const r of all){
  const row=node('tr',b)
  if(run===r)row.setAttribute('aria-current','true')
  node('td',row,(r.env)+(r.level==='free'?'':'-'+r.level))
  node('td',row,tasks[r.task])
  link(node('td',row),r.seed,'?paper=aerotouchv2&trial='+r.id)
  for(const ok of [r.complete,r.strict,r.accurate,r.oldOk])node('td',row,ok?'通过':'未通过',ok?'':'bad')
  for(const v of [r.peak,r.deg,r.tilt,r.finished?r.elapsed:null])node('td',row,fmt(v))
 }
 node('p',d,'中断试次只展示已有记录的峰值。插装同时按允许轻触和原零触碰判据评分。其余任务两列判据一致。')
}

const wipeRepeat=[{"id":"ad26-rr-E4-wipe-L3-s860553","env":"E4","level":"L3","task":"wipe","seed":860553,"replicate":1,"tuning":false,"complete":true,"accurate":true,"joint":true,"strict":true,"finished":true,"terminal":"OK","peak":6.278604783197075,"deg":0.7029305383321858,"elapsed":58.792988220567,"previous":"av2-E4-wipe-L3-s860553","oldOk":true,"oldAcc":true,"oldJoint":true,"oldPeak":5.94763982063458,"oldTime":58.493095754359004,"adjustments":0,"extraSeconds":0,"actions":"","recoveryEvents":[],"coverage":1.0,"retry":0,"realign":0,"unseen":0,"inhibit":0,"chalk":[0,0],"residual":0,"wipeOrder":true,"finalClean":true,"firstClean":true,"upperMiss":0,"lowerMiss":0,"firstMissing":[[],[]],"actualExtra":0,"upperGap":0.03912,"geometryPrediction":[],"roundName":"复跑","variant":"AeroTouchAdaptive","source":"atadaptive","adaptive":true,"aero":true,"windCase":false,"sealed":"w2v2-fresh-board-val-wipe-E1-L3-s860553-wp","improved":true,"stats":[[0.0624259627,2961.7717645635,6.278604783,2940],[0.001818296549,476.249160638264,0.7029305383,2940]],"events":[["上行起擦",22.192],["上行擦净",24.116],["下行起擦",30.336],["下行擦净",32.272]],"end":58.792988,"station":false,"rerun":true,"wipeRound":"复跑"},{"id":"ad26-rr-E4-wipe-L3-s853636","env":"E4","level":"L3","task":"wipe","seed":853636,"replicate":2,"tuning":false,"complete":false,"accurate":true,"joint":false,"strict":false,"finished":true,"terminal":"OK","peak":4.337452873115048,"deg":0.6247268615289171,"elapsed":67.54415608637198,"previous":"av2-E4-wipe-L3-s853636","oldOk":true,"oldAcc":true,"oldJoint":true,"oldPeak":4.068855430058446,"oldTime":58.46208226805699,"adjustments":1,"extraSeconds":8.664,"actions":"repeat_strip","recoveryEvents":[["局部补擦",25.876]],"coverage":1.0,"retry":1,"realign":0,"unseen":0,"inhibit":0,"chalk":[0,0],"residual":0,"wipeOrder":false,"reason":"最终两行均已擦净，但擦除顺序未通过原判据。","finalClean":true,"firstClean":false,"upperMiss":11,"lowerMiss":0,"firstMissing":[[8,9,10,11,12,13,14,15,16,17,18],[]],"actualExtra":8.798057,"upperGap":3.08873,"geometryPrediction":[8,9,10,11,12,13,14,15,16,17,18],"roundName":"复跑","variant":"AeroTouchAdaptive","source":"atadaptive","adaptive":true,"aero":true,"windCase":false,"sealed":"w2v2-fresh-board-val-wipe-E1-L3-s853636-wp","improved":true,"stats":[[0.02230749206,3462.81931404811,4.337452873,3378],[0.001835756291,535.774499701631,0.6247268615,3378]],"events":[["上行起擦",22.188],["局部补擦",25.876],["上行擦净",29.324],["下行起擦",39.08],["下行擦净",41.008]],"end":67.544156,"station":false,"rerun":true,"wipeRound":"复跑"},{"id":"ad26-rr-E4-wipe-L3-s879540","env":"E4","level":"L3","task":"wipe","seed":879540,"replicate":3,"tuning":false,"complete":true,"accurate":true,"joint":true,"strict":true,"finished":true,"terminal":"OK","peak":5.035739588586737,"deg":0.7514777206189085,"elapsed":58.89834808079401,"previous":"av2-E4-wipe-L3-s879540","oldOk":true,"oldAcc":true,"oldJoint":true,"oldPeak":3.9623633106784717,"oldTime":58.467282294459,"adjustments":0,"extraSeconds":0,"actions":"","recoveryEvents":[],"coverage":1.0,"retry":0,"realign":0,"unseen":0,"inhibit":0,"chalk":[0,0],"residual":0,"wipeOrder":true,"finalClean":true,"firstClean":true,"upperMiss":0,"lowerMiss":0,"firstMissing":[[],[]],"actualExtra":0,"upperGap":0.05893,"geometryPrediction":[],"roundName":"复跑","variant":"AeroTouchAdaptive","source":"atadaptive","adaptive":true,"aero":true,"windCase":false,"sealed":"w2v2-fresh-board-val-wipe-E1-L3-s879540-wp","improved":true,"stats":[[0.03949202729,3242.29295145767,5.035739589,2945],[0.00136451086,473.134430857567,0.7514777206,2945]],"events":[["上行起擦",22.188],["上行擦净",24.136],["下行起擦",30.404],["下行擦净",32.34]],"end":58.898348,"station":false,"rerun":true,"wipeRound":"复跑"},{"id":"ad26-rr-E4-wipe-L3-s856895","env":"E4","level":"L3","task":"wipe","seed":856895,"replicate":4,"tuning":false,"complete":true,"accurate":true,"joint":true,"strict":true,"finished":true,"terminal":"OK","peak":4.756113637924427,"deg":0.586051341636724,"elapsed":58.89505030012299,"previous":"av2-E4-wipe-L3-s856895","oldOk":true,"oldAcc":true,"oldJoint":true,"oldPeak":4.945618732725006,"oldTime":58.49364227224399,"adjustments":0,"extraSeconds":0,"actions":"","recoveryEvents":[],"coverage":1.0,"retry":0,"realign":0,"unseen":0,"inhibit":0,"chalk":[0,0],"residual":0,"wipeOrder":true,"finalClean":true,"firstClean":true,"upperMiss":0,"lowerMiss":0,"firstMissing":[[],[]],"actualExtra":0,"upperGap":0.04336,"geometryPrediction":[],"roundName":"复跑","variant":"AeroTouchAdaptive","source":"atadaptive","adaptive":true,"aero":true,"windCase":false,"sealed":"w2v2-fresh-board-val-wipe-E1-L3-s856895-wp","improved":true,"stats":[[0.06668819861,2944.01361462669,4.756113638,2945],[0.001017262611,479.670067559518,0.5860513416,2945]],"events":[["上行起擦",22.192],["上行擦净",24.156],["下行起擦",30.432],["下行擦净",32.368]],"end":58.89505,"station":false,"rerun":true,"wipeRound":"复跑"}]
const wipeExtras={"ad26-aa-E4-wipe-L3-s860553":{"wipeRound":"原试次","finalClean":true,"firstClean":false,"upperMiss":9,"lowerMiss":0,"actualExtra":9.719906,"upperGap":3.06826},"ad26-aa-E4-wipe-L3-s853636":{"wipeRound":"原试次","finalClean":true,"firstClean":true,"upperMiss":0,"lowerMiss":0,"actualExtra":0,"upperGap":1.59073},"ad26-aa-E4-wipe-L3-s879540":{"wipeRound":"原试次","finalClean":true,"firstClean":false,"upperMiss":4,"lowerMiss":0,"actualExtra":11.301459,"upperGap":2.98193},"ad26-aa-E4-wipe-L3-s856895":{"wipeRound":"原试次","finalClean":true,"firstClean":false,"upperMiss":6,"lowerMiss":0,"actualExtra":6.079085,"upperGap":2.98345}}
const wipeMedia="https://raw.githubusercontent.com/YalingMa0510/AeroTouch/f945ab8bdf6a4d1aeefab281b22aa98c6e815bff/adaptive/"
const wipeBlobs={"ad26-rr-E4-wipe-L3-s860553.bin":"83da878b95934f8d47033f8fc1f3817d447bbcec","ad26-rr-E4-wipe-L3-s860553-video.mp4":"3eed1c02ee1bfd4a6931147754e2b396c0408e86","ad26-rr-E4-wipe-L3-s853636.bin":"11c9e107960179db2bce34fe16c58fa438cabb85","ad26-rr-E4-wipe-L3-s853636-video.mp4":"73a63823514ec9c31023902a726e96846f5dca2e","ad26-rr-E4-wipe-L3-s879540.bin":"66119e3111f6295fdd30e9819d54e2493aab0dbb","ad26-rr-E4-wipe-L3-s879540-video.mp4":"05eba71e59abe139ed71fa196c8a9483e879affc","ad26-rr-E4-wipe-L3-s856895.bin":"cb7e2284d2991155954f247509dbe3360c79e6cc","ad26-rr-E4-wipe-L3-s856895-video.mp4":"3b55a1a8c5e55171c6b93c1fe1bd473569470f9c"}
for(const r of adaptiveRuns)if(wipeExtras[r.id])Object.assign(r,wipeExtras[r.id])
function wipeComparison(p,el,link,ratio,table){
 const old=adaptiveRuns.filter(r=>r.wipeRound==='原试次')
 const now=wipeRepeat
 const seed=run.seed, other=(run.rerun?old:now).find(r=>r.seed===seed)
 const card=el(p,'section',null,'wipeRounds')
 card.setAttribute('aria-label','E4-L3 擦板同种子复跑')
 const title=el(card,'div',null,'atbar')
 el(title,'b','E4-L3 擦板 · 同种子复跑')
 link(title,run.rerun?'查看同种子原试次':'查看同种子复跑','?paper=aerotouchadaptive&trial='+other.id).id='wipePair'
 link(title,'两轮明细 CSV','../adaptive-e4-wipe.csv')
 for(const [name,xs] of [['原试次',old],['复跑',now]]){
  const row=el(card,'div',null,'wipeRow')
  if(run.wipeRound===name)row.setAttribute('aria-current','true')
  el(row,'b',name)
  for(const [label,key] of [['最终擦净','finalClean'],['首遍擦净','firstClean'],['按序擦除','wipeOrder'],['原判据通过','originalOK'],['精度达标','accurate']])el(row,'span',label+' '+ratio(xs,key))
 }
 el(card,'div','种子 '+seed+' · 上排扫过标记时，擦面中心与板面的最大法向距离为 '+fmt(run.upperGap)+' mm。工装仅在距离小于 2 mm 且满足接触条件时登记擦除。','atdesc')
 el(card,'div','复跑沿用原控制器、工装和评分器。矩阵与全局统计仅含原试次。补擦可清除残留，原判据仍检查擦除顺序与方向。','atdesc')
 const body=table('两轮逐次结果与回放','wipeRuns',['种子','轮次','首遍残留','最终残留','按序擦除','补擦用时 s','原判据','位置峰值 mm','姿态峰值 °'])
 for(const r of old.flatMap(a=>[a,now.find(b=>b.seed===a.seed)])){
  const tr=el(body,'tr')
  if(r===run)tr.setAttribute('aria-current','true')
  link(el(tr,'td'),r.seed,'?paper=aerotouchadaptive&trial='+r.id)
  for(const v of [r.wipeRound,r.upperMiss+r.lowerMiss,r.residual,r.wipeOrder?'是':'否',fmt(r.actualExtra),r.originalOK?'通过':'未通过',fmt(r.peak),fmt(r.deg)])el(tr,'td',v)
 }
 card.append(body.closest('details'))
 p.prepend(card)
}

function renderAdaptive(p){
 const all=adaptiveRuns, same=all.filter(r=>r.env===state.env)
 const cell=same.filter(r=>r.level===(free(state.env)?'free':state.level)&&r.task===state.task)
 const count=(rows,field)=>rows.filter(r=>r[field]).length
 const ratio=(rows,field='joint')=>rows.length?count(rows,field)+'/'+rows.length:'—'
 const both=rows=>ratio(rows,'oldJoint')+' → '+ratio(rows)
 const el=(parent,tag,text,cls)=>{
  const x=document.createElement(tag)
  if(cls)x.className=cls
  if(text!=null)x.textContent=text
  parent.append(x)
  return x
 }
 const link=(p,title,url)=>{const a=el(p,'a',title);a.href=url;return a}
 const opened=new Set([...p.querySelectorAll('details[open]')].map(d=>d.id))
 p.replaceChildren()
 el(p,'strong','AeroTouchAdaptive　'+(run?.wipeRound?'主矩阵 · ':'')+state.env+' · '+(free(state.env)?'无接触':state.level)+' · '+tasks[state.task]+'　最终完成 '+ratio(cell,'complete')+'　精度达标 '+ratio(cell,'accurate')+'　联合达标 '+ratio(cell))
 const fresh=all.filter(r=>!r.tuning)
 el(p,'div','最终完成　V2 → 自适应　｜　新增试次　'+ratio(fresh,'oldOk')+' → '+ratio(fresh,'complete')+'　　全部　'+ratio(all,'oldOk')+' → '+ratio(all,'complete')+'　　有追加动作　'+ratio(all,'adjustments'),'attotals')
 el(p,'div',state.env+' 最终完成 '+ratio(same,'complete')+'　｜　全矩阵　最终完成 '+ratio(all,'complete')+'　精度达标 '+ratio(all,'accurate')+'　联合达标 '+ratio(all)+'　原判据通过 '+ratio(all,'originalOK'),'attotals')
 el(p,'div','联合达标　V2 → 自适应　｜　'+state.env+'　'+both(same)+'　　新增试次　'+both(fresh)+'　　全部　'+both(all),'attotals')
 el(p,'div','人类遥操作回放 · 预录意图配合在线修正，未接入实时操作者。'+(run?.tuning?'当前为 E5-L2 整定样本。':'')+'同次纠偏、补擦或等待确认均计入用时。','atdesc')
 if(run){
  const detail=['种子 '+run.seed]
  if(run.noVideo)detail.push('未进入有效任务段，计入失败')
  else{
   detail.push((run.finished?'任务段 ':'中断前 ')+fmt(run.elapsed)+' s')
   detail.push(run.adjustments?'追加 '+run.adjustments+' 次动作，计划延长 '+fmt(run.extraSeconds)+' s':'无追加离散动作')
   if(run.oldPeak!=null)detail.push('位置峰值 '+fmt(run.oldPeak)+' → '+fmt(run.peak)+' mm')
   if(run.windMean!=null)detail.push('满幅风速均值 '+fmt(run.windMean)+' m/s')
   if(run.task==='insert'&&run.level!=='free')detail.push('允许轻触'+(run.complete?'通过':'未通过')+'，零触碰'+(run.strict?'通过':'未通过'))
  }
  el(p,'div',detail.join('　·　'),'atdesc')
 }
 const bar=el(p,'div',null,'atbar')
 if(run)link(bar,'同种子 AeroTouchV2','?paper=aerotouchv2&trial='+run.previous)
 if(!run?.wipeRound)link(bar,'E4-L3 擦板复跑','?paper=aerotouchadaptive&trial='+wipeRepeat[0].id)
 link(bar,'原评分逐次 CSV','../aerotouch-adaptive.csv')
 link(bar,'原评分汇总 CSV','../aerotouch-adaptive-summary.csv')
 el(bar,'button','方法与评分说明').onclick=()=>$('info').showModal()
 const table=(title,id,headers)=>{
  const d=el(p,'details',null,'atcompare')
  d.id=id;d.open=opened.has(id);el(d,'summary',title)
  const grid=el(el(d,'div',null,'scroll'),'table'),tr=el(el(grid,'thead'),'tr')
  for(const h of headers)el(tr,'th',h)
  return el(grid,'tbody')
 }
 if(run?.wipeRound)wipeComparison(p,el,link,ratio,table)
 const interrupted=xs=>xs.length-count(xs,'finished')
 const crash=all.filter(r=>r.terminal==='CRASH').length
 const groups=table('按工况和任务查看　·　'+interrupted(all)+' 次中断，含 '+crash+' 次非计划落地或失高','adaptiveGroups',['范围','最终完成','精度达标','V2 联合','自适应联合','追加动作试次','中断'])
 const line=(label,xs)=>{
  const row=el(groups,'tr')
  for(const v of [label,ratio(xs,'complete'),ratio(xs,'accurate'),ratio(xs,'oldJoint'),ratio(xs),count(xs,'adjustments'),interrupted(xs)])el(row,'td',v)
 }
 for(const env of ['E1','E2','E3','E4','E5'])line(env,all.filter(r=>r.env===env))
 for(const level of ['L1','L2','L3'])line('接触 · '+level,all.filter(r=>r.level===level))
 for(const [key,label] of Object.entries(tasks))line(label,all.filter(r=>r.task===key))
 line('新增试次',fresh);line('E5-L2 整定',all.filter(r=>r.tuning));line('全部',all)
 el(groups.parentElement.parentElement.parentElement,'p','新增试次中，V2 未达标而自适应联合达标 '+fresh.filter(r=>!r.oldJoint&&r.joint).length+' 次，反向变化 '+fresh.filter(r=>r.oldJoint&&!r.joint).length+' 次。每个组合只有 4 次。','atdesc')
 const tbody=table('逐次对照　·　点击种子查看回放，未联合达标的试次排在前面','adaptiveTrials',['工况','任务','种子','V2 联合','自适应联合','任务','精度','位置 mm','姿态 °','追加动作','用时 s'])
 for(const r of [...all].sort((a,b)=>Number(a.joint)-Number(b.joint))){
  const tr=el(tbody,'tr')
  if(r===run)tr.setAttribute('aria-current','true')
  el(tr,'td',r.env+(r.level==='free'?'':' · '+r.level));el(tr,'td',tasks[r.task])
  link(el(tr,'td'),r.seed,'?paper=aerotouchadaptive&trial='+r.id)
  for(const k of ['oldJoint','joint','complete','accurate'])el(tr,'td',r[k]?'通过':'未通过',r[k]?'':'bad')
  for(const x of [r.peak,r.deg,r.adjustments,r.elapsed])el(tr,'td',x==null?'—':fmt(x))
 }
}

function renderFast(p){
 const all=fastRuns, same=all.filter(r=>r.env===state.env)
 const cell=same.filter(r=>r.level===(free(state.env)?'free':state.level)&&r.task===state.task)
 const count=(rows,field)=>rows.filter(r=>r[field]).length
 const ratio=(rows,field='joint')=>rows.length?count(rows,field)+'/'+rows.length:'—'
 const both=rows=>ratio(rows,'oldJoint')+' → '+ratio(rows)
 const el=(parent,tag,text,cls)=>{
  const x=document.createElement(tag)
  if(cls)x.className=cls
  if(text!=null)x.textContent=text
  parent.append(x)
  return x
 }
 const link=(p,title,url)=>{const a=el(p,'a',title);a.href=url;return a}
 const opened=new Set([...p.querySelectorAll('details[open]')].map(d=>d.id))
 p.replaceChildren()
 el(p,'strong','AeroTouchFast · '+all[0].version.toUpperCase()+'　'+(run?.wipeRound?'主矩阵 · ':'')+state.env+' · '+(free(state.env)?'无接触':state.level)+' · '+tasks[state.task]+'　最终完成 '+ratio(cell,'complete')+'　精度达标 '+ratio(cell,'accurate')+'　联合达标 '+ratio(cell))
 const delta=(v,unit)=>v==null?'—':(v>0?'+':'')+fmt(v)+' '+unit
 const s=fastSummary
 el(p,'div','组合 '+s.cells+' / 55　·　已核验 '+all.length+' / 220　·　当前组合 '+cell.length+' / 4　·　Adaptive → Fast　最终完成 '+ratio(all,'oldOk')+' → '+ratio(all,'complete')+'　联合达标 '+both(all),'attotals')
 el(p,'div','同种子双方均完成的 '+s.paired+' 对，Fast 相对 Adaptive 的变化中位数　操作用时 '+delta(s.secondsDeltaMedian,'s')+'　全程用时 '+delta(s.durationDeltaMedian,'s')+'　前三轴摆幅 '+delta(s.armDegDeltaMedian,'°'),'attotals')
 const high=s.high
 if(state.task==='wipe'&&high.n)el(p,'div','高负载擦板 · E3–E5 · 5 N　最终完成 '+high.complete+'/'+high.n+'　首遍擦净 '+high.firstClean+'/'+high.n+'　按序且正常结束 '+high.wipeOrder+'/'+high.n+'　联合达标 '+high.joint+'/'+high.n+'　操作用时 '+delta(high.secondsDeltaMedian,'s')+'　前三轴摆幅 '+delta(high.armDegDeltaMedian,'°'),'atdesc')
 const wipes=cell.filter(r=>r.level!=='free'&&r.task==='wipe')
 if(wipes.length)el(p,'div','当前组合　首遍擦净 '+ratio(wipes,'firstClean')+'　64 点按序触发 '+ratio(wipes,'observedOrder')+'　按序且正常结束 '+ratio(wipes,'wipeOrder')+'　原判据 '+ratio(wipes,'originalOK')+(run?.wipeRmsN!=null?'　当前擦垫接触力 RMS '+fmt(run.wipeRmsN)+' N，峰值 '+fmt(run.wipePeakN)+' N':''),'atdesc')
 el(p,'div','预录遥操作意图，在线全身规划与自适应纠偏。中断计入失败，补擦计入用时。未跑种子不计入分母。','atdesc')
 if(all.some(r=>r.priorUnscored))el(p,'div','运行记录　调度进程两次中断，影响 3 次 L3 书写和 4 次无接触试验。先前两次书写已触发跟踪保护。矩阵计同配置补跑结果，原记录见逐次 CSV。','atdesc')

 if(run){
  const detail=['种子 '+run.seed]
  if(run.noVideo)detail.push('未进入有效任务段，计入失败')
  else{
   detail.push((run.finished?'任务段 ':'中断前 ')+fmt(run.elapsed)+' s')
   detail.push(run.adjustments?'追加 '+run.adjustments+' 次动作，计划延长 '+fmt(run.extraSeconds)+' s':'无追加离散动作')
   if(run.oldPeak!=null)detail.push('位置峰值 '+fmt(run.oldPeak)+' → '+fmt(run.peak)+' mm')
   if(run.sweepMmS!=null&&run.oldSweepMmS!=null)detail.push('两排主擦平均速率 '+fmt(run.oldSweepMmS)+' → '+fmt(run.sweepMmS)+' mm/s')
   if(run.priorUnscored)detail.push('同配置补跑。原记录 '+run.priorProgress)
   if(run.plannerStop)detail.push(run.reason)
   if(run.armDeg!=null && run.oldArmDeg!=null)detail.push('前三轴摆幅 '+fmt(run.oldArmDeg)+'° → '+fmt(run.armDeg)+'°')
   if(run.duration!=null)detail.push('全程 '+fmt(run.oldDuration)+' → '+fmt(run.duration)+' s')
   if(run.clockAudit)detail.push('按实际笔画时间复核 '+(run.inkExecuted?'通过':'未通过')+'（不计入主评分）')
   if(run.windMean!=null)detail.push('满幅风速均值 '+fmt(run.windMean)+' m/s')
   if(run.task==='insert'&&run.level!=='free')detail.push('允许轻触'+(run.complete?'通过':'未通过')+'，零触碰'+(run.strict?'通过':'未通过'))
  }
  el(p,'div',detail.join('　·　'),'atdesc')
 }
 const bar=el(p,'div',null,'atbar')
 if(run)link(bar,'同种子 AeroTouchAdaptive','index.html?paper=aerotouchadaptive&trial='+run.previous)
 link(bar,'逐次配对 CSV','../aerotouch-fast.csv')
 link(bar,'分组汇总 CSV','../aerotouch-fast-summary.csv')
 el(bar,'button','方法与评分说明').onclick=()=>$('info').showModal()
 const table=(title,id,headers)=>{
  const d=el(p,'details',null,'atcompare')
  d.id=id;d.open=opened.has(id);el(d,'summary',title)
  const grid=el(el(d,'div',null,'scroll'),'table'),tr=el(el(grid,'thead'),'tr')
  for(const h of headers)el(tr,'th',h)
  return el(grid,'tbody')
 }
 const interrupted=xs=>xs.length-count(xs,'finished')
 const crash=all.filter(r=>r.terminal==='CRASH').length
 const groups=table('按工况和任务查看　·　'+interrupted(all)+' 次中断，含 '+crash+' 次非计划落地或失高','fastGroups',['范围','最终完成','精度达标','Adaptive 联合','Fast 联合','追加动作试次','中断'])
 const line=(label,xs)=>{
  const row=el(groups,'tr')
  for(const v of [label,ratio(xs,'complete'),ratio(xs,'accurate'),ratio(xs,'oldJoint'),ratio(xs),count(xs,'adjustments'),interrupted(xs)])el(row,'td',v)
 }
 for(const env of ['E1','E2','E3','E4','E5'])line(env,all.filter(r=>r.env===env))
 for(const level of ['L1','L2','L3'])line('接触 · '+level,all.filter(r=>r.level===level))
 for(const [key,label] of Object.entries(tasks))line(label,all.filter(r=>r.task===key))
 line('全部',all)
 const tbody=table('逐次对照　·　点击种子查看回放，未联合达标的试次排在前面','fastTrials',['工况','任务','种子','Adaptive 联合','Fast 联合','任务','精度','位置 mm','姿态 °','追加动作','用时 s'])
 for(const r of [...all].sort((a,b)=>Number(a.joint)-Number(b.joint))){
  const tr=el(tbody,'tr')
  if(r===run)tr.setAttribute('aria-current','true')
  el(tr,'td',r.env+(r.level==='free'?'':' · '+r.level));el(tr,'td',tasks[r.task])
  link(el(tr,'td'),r.seed,'?paper=aerotouchfast&trial='+r.id)
  for(const k of ['oldJoint','joint','complete','accurate'])el(tr,'td',r[k]?'通过':'未通过',r[k]?'':'bad')
  for(const x of [r.peak,r.deg,r.adjustments,r.elapsed])el(tr,'td',x==null?'—':fmt(x))
 }
}

function renderProgress(){
 if(isFast())return renderFast($('progress'))
 if(isAdaptive())return renderAdaptive($('progress'))
 if(isV2())return renderV2($('progress'))
 const p=$('progress')
 if(aero()){
  const side=state.env==='E5'
  const all=rows().filter(r=>(r.source==='e5')===side), count=f=>all.filter(f).length, n=all.length
  const head=document.createElement('strong')
  const cell=all.filter(r=>r.task===state.task&&r.env===state.env&&r.level===(free(state.env)?'free':state.level))
  const pct=(x,total)=>total?Number((100*x/total).toFixed(1))+'%':'—'
  const hits=cell.filter(r=>r.complete).length
  const current=all.filter(r=>r.env===state.env)
  const h=current.filter(r=>r.complete).length
  const overall=count(r=>r.complete),wind=isHeadwind()
  head.textContent='当前格最终完成 '+hits+'/'+cell.length+'（'+pct(hits,cell.length)+'）'
  const totals=document.createElement('div')
  totals.className='attotals'
  totals.textContent=(side?'E5 左侧风 6 m/s':wind?'迎风 L2':'无风 E1–E4')+'　最终完成 '+overall+'/'+n+'（'+pct(overall,n)+'）　精度达标 '+count(r=>r.accurate)+'/'+n+'　联合达标 '+count(r=>r.accurate&&r.complete)+'/'+n
  const envLine=wind||side?'':'　'+state.env+' 最终完成 '+h+'/'+current.length+'（'+pct(h,current.length)+'）'
  const line=document.createElement('div')
  line.className='atdesc'
  line.textContent=run?.wind?'插件回读均速 '+run.wind.mean.toFixed(2)+' m/s · 峰值 '+run.wind.peak.toFixed(2)+' m/s · 平均风载 '+run.wind.mean_load.toFixed(2)+' N · 满幅 '+run.wind.duration.toFixed(1)+' s':isHeadwind()?'风扰试次未获得完整操作窗口，详见记录。':'同种子对照'
  if(side&&run?.wind){
   line.textContent+='　面向板从左向右 · 向右均值 '+run.wind.rightward.toFixed(2)+' m/s'
   totals.textContent+='　同种子 E4 无风成功 '+count(r=>r.oldSuccess)+'/'+n+'，联合 '+count(r=>r.oldSuccess&&r.oldAccuracy)+'/'+n
  }
  if(run&&(!run.windCase||side)){
   const refCut=side&&aeroRuns.find(r=>r.id===run.calm)?.finished===false
   line.textContent+='　位置峰值（mm） · '+run.baseName+' '+fmt(run.oldPeak)+(refCut?'（截至中断）':'')+' → 本次 '+fmt(run.stats[0]?.[2])+(run.finished?'':'（截至中断）')
  }
  if(!wind&&!side){
   const first=count(r=>r.firstSuccess)
   totals.textContent+='　按首次尝试计 '+first+'/'+n
   if(cell.some(r=>r.handoverRetry))line.textContent+='　种子 973387 首次因悬停检查脚本异常未进入任务，表内为同种子补测。'
  }
  if(run?.fixtureMetric!=null){
   const name=run.task==='insert'?'最小间隙（mm）':'旋阀终角（°）'
   line.textContent+='　'+name+(run.windCase&&!side?'':' · '+run.baseName+' '+fmt(run.fixtureOld)+' → ')+fmt(run.fixtureMetric)
  }
  const bar=document.createElement('div')
  bar.className='atbar'
  const link=(label,url,download=false)=>{
   const a=document.createElement('a');a.textContent=label;a.href=url
   if(download)a.download=''
   bar.append(a)
  }
  if(run){
   if(side)link('同种子 E4 无风 · AeroTouch','?'+new URLSearchParams({paper:'aerotouch',trial:run.calm}))
   else link(wind?'WBC 改进 · 无风参考':'对照 WBC 改进 · 同种子','?'+new URLSearchParams({paper:'wbc-improved',trial:run.baseline}))
   for(const other of aeroRuns.filter(r=>r.seed===run.seed&&r.source!==run.source&&r.level===run.level&&r.task===run.task)){
    if(side||other.source==='e5'&&wind)continue
    link(other.source==='e5'?'同种子 E5 左侧风':other.windCase?'同种子迎风 9.5 m/s':'同种子 E4 无风','?'+new URLSearchParams({paper:'aerotouch',trial:other.id}))
   }
  }
  const stem=side?'../aerotouch-e5':'../aerotouch'
  link('成功率汇总 CSV',stem+'-summary.csv',true)
  link(side?'E5 逐次 CSV':'无风与迎风 CSV',stem+'.csv',true)
  button(bar,'方法与评分说明',()=>$('info').showModal())
  p.replaceChildren(head,'　联合达标 '+cell.filter(r=>r.complete&&r.accurate).length+'/'+cell.length+envLine,totals,line,bar)
  if(side){
   const levelsTable=document.createElement('details')
   levelsTable.className='atcompare'
   levelsTable.innerHTML='<summary>按任务比较 E4 无风与 E5 左侧风</summary><div class="scroll"><table><thead><tr><th>任务</th><th>E4 成功</th><th>E5 成功</th><th>E4 联合</th><th>E5 联合</th><th>E5 L1 联合</th><th>L2 联合</th><th>L3 联合</th></tr></thead><tbody></tbody></table></div>'
   for(const [id,label] of Object.entries(tasks)){
    const taskRows=all.filter(r=>r.task===id)
    const row=levelsTable.querySelector('tbody').insertRow()
    const ratio=(data,pred)=>data.filter(pred).length+'/'+data.length
    if(id===state.task)row.setAttribute('aria-current','true')
    const joint=r=>r.complete&&r.accurate
    for(const text of [label,ratio(taskRows,r=>r.oldSuccess),ratio(taskRows,r=>r.complete),ratio(taskRows,r=>r.oldSuccess&&r.oldAccuracy),ratio(taskRows,joint),...['L1','L2','L3'].map(l=>ratio(taskRows.filter(r=>r.level===l),joint))])
     row.insertCell().textContent=text
   }
   const note=document.createElement('p')
   note.textContent='两组都使用当前 AeroTouch 控制器。联合达标要求任务与精度同时通过。各档仅四次，风向或控制器的独立作用仍需专门对照。'
   levelsTable.append(note)
   p.append(levelsTable)
  }
  const details=document.createElement('details')
  details.className='atcompare'
  details.innerHTML='<summary>全部试次对照 · 点击种子查看回放</summary><div class="scroll"><table><thead><tr><th>工况</th><th>任务</th><th>档位</th><th>次序</th><th>种子</th><th>完成</th><th>精度</th><th>位置 mm</th><th>姿态 °</th><th>无风基线联合</th></tr></thead><tbody></tbody></table></div>'
  if(side)details.querySelector('th:last-child').textContent='E4 无风联合'
  for(const r of [...all].sort((a,b)=>a.env.localeCompare(b.env)||Object.keys(tasks).indexOf(a.task)-Object.keys(tasks).indexOf(b.task)||a.level.localeCompare(b.level)||a.replicate-b.replicate)){
   const tr=details.querySelector('tbody').insertRow()
   if(run?.id===r.id)tr.setAttribute('aria-current','true')
   tr.insertCell().textContent=r.env
   tr.insertCell().textContent=tasks[r.task]
   tr.insertCell().textContent=r.level==='free'?'—':r.level
   tr.insertCell().textContent=r.replicate
   const a=document.createElement('a')
   a.href='?'+new URLSearchParams({paper:'aerotouch',trial:r.id})
   a.textContent=r.seed
   tr.insertCell().append(a)
   const pass=yes=>{const td=tr.insertCell();td.textContent=yes?'通过':'未通过';if(!yes)td.className='bad'}
   pass(r.complete);pass(r.accurate)
   for(const value of r.stats)tr.insertCell().textContent=fmt(value?.[2])
   pass(r.oldSuccess&&r.oldAccuracy)
  }
  const foot=document.createElement('p')
  foot.textContent='位置和姿态列为峰值。中断试次显示截至中断的记录，可能包含保护切换。'+(side?'对照为同种子的 AeroTouch E4 无风试次。每格四次，不能单独归因于风。':isHeadwind()?'R7 为无风历史记录，风况不同，不能将差异全部归因于控制器。':'WBC 改进同组联合达标 '+count(r=>r.oldSuccess&&r.oldAccuracy)+'/'+n+'。各次飞行有运行波动，单次差异不代表因果效应。')
  details.append(foot)
  details.querySelector('summary').textContent='全部试次对照 · '+n+' 次，点击种子查看回放'
  p.append(details)
  return
 }
 const wasOpen=p.querySelector('details')?.open
 if(!toolMode())return
 const all=rows(), group=all.filter(r=>r.env===state.env)
 const ratio=(list,predicate)=>list.filter(predicate).length+'/'+list.length
 const success=r=>r.complete, joint=r=>r.complete&&r.accurate
 const title=document.createElement('strong')
 title.textContent=state.env+(state.env==='E5'?' 左侧风 6 m/s':'')+'　最终完成 '+ratio(group,success)+'　精度达标 '+ratio(group,r=>r.accurate)+'　联合达标 '+ratio(group,joint)
 p.replaceChildren(title)
 const totals=document.createElement('div')
 totals.className='attotals'
 const byLoad=levels(state.env).filter(l=>l!=='free').map(l=>l+' 成功 '+ratio(group.filter(r=>r.level===l),success))
 const scope=(improved()&&isE4Archive)||state.firstRound?'含当前历史批次':'全工况'
 totals.textContent=[...byLoad,scope+'成功 '+ratio(all,success),'联合达标 '+ratio(all,joint)].join('　')
 p.append(totals)
 const mapping=document.createElement('div')
 mapping.className='mapping'
 mapping.textContent='E1、E2 仅跟踪，E3–E5 有接触。插装允许销套轻触，侵入 ≤0.30 mm、离线峰值力 ≤5 N。联合达标要求同一次任务与精度均通过。'
 if(state.task==='valve')mapping.textContent+=' 单向一圈，无需反转回零。接触 L2、L3 夹爪随轮滚转。'
 if(state.task==='bulb')mapping.textContent+=' 末关节 F 连续旋转，保留速度、力矩与联锁保护。'
 p.append(mapping)
 const bar=document.createElement('div')
 bar.className='atbar'
 p.append(bar)
 function link(text,url,download=false){
  const a=document.createElement('a');a.href=url;a.textContent=text
  if(download)a.download=''
  bar.append(a)
  return a
 }
 if(run&&['E4','E5'].includes(state.env)){
  const env=state.env==='E5'?'E4':'E5'
  const other=all.find(r=>r.task===run.task&&r.seed===run.seed&&r.level===run.level&&r.env===env)
  if(other)link(env==='E4'?'同种子 E4 无风':'同种子 E5 侧风','?trial='+other.id)
 }
 if(improved()&&state.env==='E4'){
  const pair=(isE4Archive?latestRuns:archivedE4).find(r=>r.sealed===run?.sealed)
  if(pair)link(isE4Archive?'当前为首轮，查看同种子复验':'当前为复验，查看同种子首轮','?paper=wbc-improved&trial='+pair.id).dataset.round='switch'
  link('首轮 E4 明细','../wbc-improved-e4-r1.csv',true)
 }
 if(run?.replacedValve)link('原固定姿态录像（未计入）',dataURL+run.replacedValve+'/video.mp4')
 if(!improved()&&run?.bulbSpin&&run.env==='E4')link('原时钟首轮 L1 录像（未计入）','../bulb-first-e4.mp4')
 const pair=state.firstRound?db.repeatByPrior.get(run?.id):db.priorByRepeat.get(run?.id)
 if(pair){
  const wipe=state.task==='wipe'
  const text=wipe?(state.firstRound?'当前为复跑，查看同种子首轮':'当前为首轮，查看同种子复跑'):(state.firstRound?'查看连续旋转':'查看旧版分段')
  link(text,'?trial='+pair.id).id='pairedRun'
 }
 link((improved()?'WBC 改进':'WBC 整定')+' · 对齐版 220 次 CSV','../wbc-'+(improved()?'pro':'w2')+'-aligned.csv',true)
 const details=document.createElement('details')
 details.open=!!wasOpen
 details.innerHTML='<summary>各任务验证计数</summary><div class="scroll"><table><thead><tr><th>任务</th><th>工况</th><th>负载</th><th>已验证</th><th>最终完成</th><th>精度达标</th></tr></thead><tbody></tbody></table></div>'
 for(const e of conditions())for(const k of Object.keys(tasks))for(const l of (noContact(e)?['free']:Object.keys(db.levels))){
  const list=rows().filter(r=>r.task===k&&r.level===l&&r.env===e)
  const row=details.querySelector('tbody').insertRow()
  button(row.insertCell(),tasks[k],()=>navigate({task:k,level:l,env:e}))
  row.insertCell().textContent=e
  row.insertCell().textContent=l==='free'?'无负载':levelName(l,k)
  row.insertCell().textContent=list.length+' / 4'
  for(const field of ['complete','accurate'])row.insertCell().textContent=list.length?list.filter(r=>r[field]).length:'—'
 }
 p.append(details)
}
function renderTable(){
 const data=rows().filter(r=>r.task===state.task).sort(trialOrder)
 const stats=$('stats');stats.replaceChildren()
 csv=[['轮次或策略','任务','工况','负载','试次','最终完成','首遍擦净','精度达标','联合达标','原始判据','位置最小 mm','位置平均 mm','位置最大 mm','姿态最小 °','姿态平均 °','姿态最大 °','试次编号']]
 function add(list,e,l,individual=false){
  const line=document.createElement('tr'),key=e+l
  const active=e===state.env&&l===(free(e)?'free':state.level)
  line.className=individual?('sample'+(list[0]===run?' selected':'')):('group'+(active?' current':''))
  const n=list.length
  const counts=['complete','firstClean','accurate','joint','originalOK'].map(k=>n&&list.every(r=>r[k]!=null)?list.filter(r=>r[k]).length:'—')
  const values=[0,1].flatMap(i=>{
   const meta=list.map(r=>r.stats[i]).filter(Boolean)
   if(!meta.length)return ['—','—','—']
   return [Math.min(...meta.map(a=>a[0])),meta.reduce((s,a)=>s+a[1],0)/meta.reduce((s,a)=>s+a[3],0),Math.max(...meta.map(a=>a[2]))].map(fmt)
  })
  const name=l==='free'?loadLabel(l):levelName(l)
  const select=()=>navigate({env:e,level:l,trial:individual?list[0].id:null})
  const cell=line.insertCell()
  button(cell,individual?'查看':e,select).title=envs[e]
  line.insertCell().textContent=individual?'s'+list[0].seed:name
  const times=line.insertCell()
  if(n&&!individual){
   const expand=button(times,icon(opened===key?'down':'right')+n,event=>{event.stopPropagation();opened=opened===key?'':key;renderTable()})
   expand.className='expand';expand.setAttribute('aria-expanded',opened===key);expand.title='查看各试次'
  }else times.textContent=n||'—'
  for(const v of [...counts,...values])line.insertCell().textContent=v
  line.onclick=event=>{if(!event.target.closest('button'))select()}
  stats.append(line)
  if(!individual)csv.push([e==='E2'&&state.paper==='wbc'&&['wipe','bulb'].includes(state.task)?((state.task==='wipe')!==!!state.firstRound?'W2 首轮':'W2 复跑'):versions[state.paper][state.version],tasks[state.task],e,loadLabel(l),n,...counts,...values,individual?list[0].id:'汇总'])
  if(!individual&&opened===key)for(const r of list)add([r],e,l,true)
 }
 for(const e of conditions())for(const l of levels(e))add(data.filter(r=>r.env===e&&r.level===l),e,l)
 $('note').textContent=toolMode()&&noContact(state.env)?state.env+' 以完整走完轨迹计为成功。全程及操作段覆盖率均 ≥ 99.9%、位置峰值 ≤ 10 mm、姿态峰值 ≤ 5° 计为精度达标。':state.task==='write'&&toolMode()?'书写按笔型分档。最终完成按 19 笔的接触、覆盖、抬笔和偏离情况判定。整定不计入统计。':'按工况和负载分组，成功与达标分别计次。平均值按有效采样点计算。点击试次数查看明细，— 表示暂无数据。'
}
function download(){
 const url=URL.createObjectURL(new Blob(['\ufeff'+csv.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const link=document.createElement('a');link.href=url;link.download=state.version+'-'+state.task+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function renderEvents(){
 $('events').replaceChildren()
 const entries=run.events.filter(([,t])=>t>=0&&t<=run.end+.001)
 if(!entries.some(([,t])=>t<.01))entries.unshift(['开始',0])
 if(!entries.some(([,t])=>t>=run.end-.01))entries.push([run.finished?'结束':'中断',run.end])
 events=entries.sort((a,b)=>a[1]-b[1]).map(([name,t])=>{
  const b=button($('events'),(labels[name]||name)+'<time>'+time(t)+'</time>',()=>seek(t))
  return {t,b}
 })
}
function nearest(rows,t,column=0){
 let lo=0,hi=rows.length-1
 while(lo<hi){const m=(lo+hi)>>1;if(rows[m][column]<t)lo=m+1;else hi=m}
 return rows[lo&&t-rows[lo-1][column]<rows[lo][column]-t?lo-1:lo]
}
function convert(t,reverse=false){
 if(!series.map)return t+(reverse?series.offset:-series.offset)
 const a=series.map,k=reverse?1:0
 let i=0,j=a.length-1
 while(i+1<j){const m=(i+j)>>1;if(a[m][k]<t)i=m;else j=m}
 const r=(t-a[i][k])/(a[j][k]-a[i][k])
 return a[i][1-k]+r*(a[j][1-k]-a[i][1-k])
}
function draw(){
 if(!series||!run||!$('plots').clientWidth)return
 if(toolMode()&&series.trajectory){
  charts=Tracking.render(series,run.end,seek,nearest,draw)
  update(elapsed)
  return
 }
 $('trackBar').hidden=true
 $('plots').innerHTML=[['位置','mm'],['姿态','°']].map(([label,unit])=>'<section class="chart"><h2><i></i>末端'+label+'误差<output></output><small>'+unit+'</small></h2><div class="graph" aria-label="末端'+label+'误差曲线"></div></section>').join('')
 charts=Array.from(document.querySelectorAll('.graph'),(el,i)=>{
  const w=el.clientWidth,h=el.clientHeight,idx=i+1
  if(!w)return null
  const peak=run.stats[i][2]||1
  const unit=10**Math.floor(Math.log10(peak/4))
  const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit*4>=peak)*unit
  const max=step*4,top=7,left=36,right=w-17,bottom=h-24
  const x=t=>left+t/run.end*(right-left),y=v=>bottom-v/max*(bottom-top)
  let markup='<defs><linearGradient id="area'+i+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--series)" stop-opacity=".16"/><stop offset="1" stop-color="var(--series)" stop-opacity=".015"/></linearGradient></defs>'
  for(let n=0;n<=4;n++){
   const cy=y(n*step)
   markup+='<path stroke="#dce5eb" stroke-dasharray="4 4" d="M'+left+' '+cy+'H'+right+'"/><text x="'+(left-7)+'" y="'+(cy+4)+'" text-anchor="end">'+Number((n*step).toPrecision(4))+'</text>'
  }
  const ticks=w>360?6:4
  for(let n=0;n<=ticks;n++){
   const t=run.end*n/ticks
   markup+='<text x="'+x(t)+'" y="'+(h-5)+'" text-anchor="middle">'+Number(t.toFixed(1))+(n===ticks?' s':'')+'</text>'
  }
  let path='',area='',last=-1
  for(const row of series.pose){
   const t=row[0],cx=x(t).toFixed(2),cy=y(row[idx]).toFixed(2),gap=t-last>.061
   if(gap&&last>=0)area+='L'+x(last)+' '+bottom+'Z'
   const point=cx+' '+cy
   path+=(gap?'M':'L')+point
   area+=(gap?'M'+cx+' '+bottom:'')+'L'+point
   last=t
  }
  area+='L'+x(last)+' '+bottom+'Z'
  el.innerHTML='<svg role="img" viewBox="0 0 '+w+' '+h+'">'+markup+'<path d="'+area+'" fill="url(#area'+i+')"/><path d="'+path+'" fill="none" stroke="var(--series)" stroke-width="1.45" stroke-linejoin="round"/></svg><div class="marker"><i></i></div>'
  const pick=e=>seek((e.clientX-el.getBoundingClientRect().left-left)/(right-left)*run.end)
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);pick(e)}
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))pick(e)}
  return {x,y,idx,marker:el.lastChild,out:el.parentNode.querySelector('output')}
 }).filter(Boolean)
 update(elapsed)
}
function paintWind(){
 if(!video?.wind)return
 const right=video.wind.paint(elapsed)
 if(right==null)return
 const label='Gazebo · 侧风 → '+right.toFixed(2)+' m/s'
 if($('replayLabel').textContent!==label)$('replayLabel').textContent=label
}
function update(t){
 elapsed=Math.max(0,Math.min(run.end,t))
 paintWind()
 $('now').textContent=time(elapsed);$('clock').value=elapsed
 $('clock').style.setProperty('--pct',elapsed/run.end*100+'%')
 if(series?.bulbTurns){
  const [,out,into]=nearest(series.bulbTurns,elapsed)
  $('threadReadout').hidden=false
  $('threadReadout').textContent='旋出 '+out.toFixed(3)+' 圈　旋入 '+into.toFixed(3)+' 圈'
 }
 const point=series&&nearest(series.pose,elapsed)
 for(const c of charts){
  if(c.paint){c.paint(elapsed,point);continue}
  c.marker.style.left=c.x(elapsed)+'px'
  const dot=c.marker.firstChild
  dot.hidden=!point||Math.abs(point[0]-elapsed)>.021
  c.out.textContent=dot.hidden?'—':point[c.idx].toFixed(2)
  if(!dot.hidden)dot.style.top=(c.y(point[c.idx])-7)+'px'
 }
 const current=events.findLastIndex(event=>event.t<=elapsed+.001)
 events.forEach(({b},i)=>{
  if(i===current&&!b.classList.contains('current')){
   const box=$('events')
   if(b.offsetTop+b.offsetHeight>box.scrollTop+box.clientHeight||b.offsetTop<box.scrollTop)box.scrollTop=b.offsetTop-8
   if(box.scrollWidth>box.clientWidth)box.scrollLeft=b.offsetLeft-6
  }
  b.classList.toggle('current',i===current);b.classList.toggle('past',i<current)
 })
}
function seek(t){
 if(!series||!video||!video.duration)return
 update(t);video.currentTime=convert(elapsed,true)
}
function setPlaying(on){
 $('play').innerHTML=icon(on?'pause':'play');$('play').ariaLabel=on?'暂停':'播放'
}
function stop(){
 cancelAnimationFrame(frame)
 if(video)video.pause()
 setPlaying(false)
}
function tick(){
 if(!video||video.paused)return
 if(!video.seeking){
  const t=convert(video.currentTime)
  if(t>=run.end){stop();seek(run.end);return}
  update(t)
 }
 frame=requestAnimationFrame(tick)
}
async function toggle(){
 if($('play').disabled)return
 if(!video.paused){stop();return}
 if(elapsed>=run.end-.01)seek(0)
 const v=video
 try{await v.play();if(video===v&&!v.paused){setPlaying(true);tick()}}
 catch(e){if(video===v&&e.name!=='AbortError')failure(e)}
}
// Serve the plots from Pages and keep the larger movie files in the same repository.
const improvedMedia='https://raw.githubusercontent.com/YalingMa0510/AeroTouch/a1efb00ffa5598ee6830aedff81bcf577f7819b3/wbc-improved/'
const e4Media=isE4Archive?'https://raw.githubusercontent.com/YalingMa0510/AeroTouch/87650f0b4ce6c9d9656d80a752bd7c1bcb21733d/wbc-e4/':'https://raw.githubusercontent.com/YalingMa0510/AeroTouch/63138a4637b435c3247bf78d4632ba8818eb2f2c/wbc-e4-r7/'
async function fetchReplay(url,options){
 const fast=url.startsWith(fastMedia),adaptive=url.startsWith(adaptiveMedia),v2=url.startsWith(v2Media),aligned=url.startsWith(alignedMedia)
 const remote=fast||adaptive||aligned||v2||url.startsWith(aeroMedia)
 const file=remote?url.slice((fast?fastMedia:adaptive?adaptiveMedia:aligned?alignedMedia:v2?v2Media:aeroMedia).length):''
 if(adaptive&&Object.hasOwn(wipeBlobs,file))url=wipeMedia+file
 const blob=wipeBlobs[file]??(remote?(fast?fastBlobs:adaptive?adaptiveBlobs:aligned?alignedBlobs:v2?v2Blobs:aeroBlobs)[file]:null)
 for(let attempt=0;attempt<6;attempt++){
  if(options?.signal?.aborted)throw new DOMException('Aborted','AbortError')
  const alternate=blob&&attempt===2
  const src=alternate?'https://api.github.com/repos/YalingMa0510/AeroTouch/git/blobs/'+blob:
     attempt&&remote?url+'?retry='+attempt:url
  try{
   const opts=alternate?{...options,headers:{Accept:'application/vnd.github.raw+json'}}:
     attempt?{...options,cache:'reload'}:options
   const response=await fetch(src,opts)
   if(response.ok||attempt===5||(!remote&&response.status<500))return response
  }catch(e){if(e.name==='AbortError'||attempt===5)throw e}
  await new Promise(resolve=>setTimeout(resolve,[350,700,1350,2400,4000][attempt]))
 }
}
async function readImprovedSeries(record){
 const response=await fetchReplay(record.aligned?alignedMedia+record.id+'.bin':record.fast?fastMedia+record.id+'.bin':record.adaptive?adaptiveMedia+record.id+'.bin':record.v2?v2Media+record.id+'.bin':(record.aero?aeroMedia+record.source+'/':record.env==='E4'?e4Media:'../p3/')+record.seed+'.bin')
 if(!response.ok)throw Error('曲线暂时无法读取，请刷新重试')
 const raw=response.body.pipeThrough(new DecompressionStream('gzip'))
 return new Response(raw).json()
}
function releaseMovie(v){
 v.request?.abort()
 if(v.movieURL)URL.revokeObjectURL(v.movieURL)
}
async function setMovie(v,record,station){
 if(!record.improved&&!record.aligned){v.src=dataURL+record.id+'/'+mediaPath(station);return}
 releaseMovie(v)
 const request=new AbortController()
 v.request=request
 const file=record.seed+(station?'-station.mp4':'-video.mp4')
 const response=await fetchReplay(record.aligned?alignedMedia+record.id+'-video.mp4':record.fast?fastMedia+record.id+(station?'-station.mp4':'-video.mp4'):record.adaptive?adaptiveMedia+record.id+(station?'-station.mp4':'-video.mp4'):record.v2?v2Media+record.id+(station?'-station.mp4':'-video.mp4'):(record.aero?aeroMedia+record.source+'/':record.env==='E4'?e4Media:improvedMedia)+file,{signal:request.signal})
 if(!response.ok)throw Error('录像暂时无法读取，请刷新重试')
 const bytes=await response.arrayBuffer()
 if(v!==video||request.signal.aborted)return
 v.movieURL=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}))
 v.src=v.movieURL
}
async function openVideo(gen){
 const base=dataURL+run.id+'/'
 const v=document.createElement('video')
 video=v;v.playsInline=true;v.muted=true;v.preload='auto';v.ariaLabel=tasks[state.task]+' Gazebo 回放'
 $('screen').append(v)
 const meta=new Promise((resolve,reject)=>{
  v.onloadedmetadata=resolve
  v.onerror=()=>reject(Error('录像无法读取，请完整解压并使用 Chrome 或 Edge 播放'))
 })
 if(run.env==='E5'){
  E5Field.create(v,run.id).then(field=>{
   if(gen!==generation)return
   v.wind=field
   $('screen').append(field.canvas)
   paintWind()
  }).catch(()=>{
   if(gen===generation)$('replayLabel').textContent='风场加载失败，请刷新'
  })
 }
 const dataReady=run.improved||run.aligned?readImprovedSeries(run):get(base+'series.json')
 const [data]=await Promise.all([dataReady,meta,setMovie(v,run,run.station)])
 if(gen!==generation)return
 if(data.valveAngle&&run.angleEvents){
  const points=new Map(data.valveAngle.map(p=>[p[0],p]))
  for(const p of run.angleEvents)points.set(p[0],p)
  data.valveAngle=[...points.values()].sort((a,b)=>a[0]-b[0])
 }
 series=data
 v.onseeked=()=>{if(gen===generation){paintWind();$('loading').hidden=true;$('play').disabled=false}}
 v.onended=()=>{if(gen===generation){stop();update(run.end)}}
 v.playbackRate=parseFloat($('speed').value)
 draw();seek(0)
}
function failure(e){$('error').hidden=false;$('error').textContent=e.message}
async function init(){
 $('help').onclick=()=>$('info').showModal()
 db=await get('replay.json')
 // Only the 16 re-flown W2 valve trials replace old ids. E5 is an additional group.
 const score=r=>Object.assign(r,alignedArchive[r.id]||{})
 const replaced=new Set(alignedRuns.map(r=>r.replacedValve).filter(Boolean))
 const newW2=alignedRuns.filter(r=>r.source==='new')
 db.runs=db.runs.filter(r=>r.source==='fh').concat(improvedRuns.map(score),alignedRuns.filter(r=>r.improved),aeroRuns,v2Runs,adaptiveRuns,fastRuns)
 db.board=await get('board.json')
 db.order=await get('order.json')
 for(const r of [...improvedRuns,...alignedRuns,...aeroRuns,...v2Runs,...adaptiveRuns,...fastRuns])db.order[r.id]=r.replicate
 const refresh=async()=>{
  const [source,writing,ideal,stations,repeat,e3]=await Promise.all([get('live.json'),get('boardruns.json'),get('ideal.json'),get('stations.json'),get('e2.json'),get('e3.json')])
  const live=structuredClone(source), e2=structuredClone(repeat)
  // Default to the same E2 wipe round as the audited matrix. Keep the repeat selectable.
  const swapWipe=(a,b)=>a.map(r=>r.task==='wipe'?b.find(v=>v.task===r.task&&v.seed===r.seed):r)
  e2.runs=swapWipe(repeat.runs,repeat.previous)
  e2.previous=swapWipe(repeat.previous,repeat.runs)
  for(const [l,tool] of Object.entries(writing.levels))db.levels[l].write=tool
  for(const r of writing.runs)db.order[r.id]=r.replicate
  live.runs.push(...writing.runs)
  live.message=live.runs.length===60?'正式验证完成 · 5 项任务，15 组各 4 次，共 60 次。整定不计入统计。':'原四项任务已完成 48 次验证。'+writing.message
  for(const r of ideal.runs){
   db.order[r.id]=r.replicate
   r.station=stations.includes(r.id)
  }
  db.priorById=new Map()
  db.priorByRepeat=new Map()
  db.repeatByPrior=new Map()
  for(const prior of e2.previous||[]){
   const repeat=e2.runs.find(r=>r.task===prior.task&&r.seed===prior.seed&&r.replicate===prior.replicate)
   db.priorById.set(prior.id,prior)
   db.priorByRepeat.set(repeat.id,prior)
   db.repeatByPrior.set(prior.id,repeat)
   db.order[prior.id]=prior.replicate
  }
  for(const r of [...e2.runs,...e3.runs])db.order[r.id]=r.replicate
  live.runs.push(...ideal.runs,...e2.runs,...e3.runs)
  live.runs=live.runs.filter(r=>!replaced.has(r.id)).map(score).concat(newW2)
  live.message=ideal.message+'　'+e2.message+'　'+e3.message+'　E4 '+live.message
  if(JSON.stringify(db.live)===JSON.stringify(live))return
  db.live=live;db.runs=db.runs.filter(r=>r.source!=='new').concat(live.runs)
  applyCompletion()
  if(state.version==='new'){
   const updated=live.runs.find(r=>r.id===run?.id)
   if(updated&&!updated.noVideo&&JSON.stringify(updated)===JSON.stringify(run)){
    run=updated
    renderProgress()
    renderTable()
    const list=rows()
    renderMatrix()
    options($('trial'),list.filter(r=>r.task===state.task&&r.env===state.env&&r.level===run.level).sort(trialOrder).map(trialLabel),run.id)
   }else navigate({trial:updated?.id},false)
  }
 }
 await refresh()
 $('matrixMetric').onchange=renderMatrix
 $('matrixDownload').onclick=exportMatrix
 for(const b of $('papers').querySelectorAll('button'))b.onclick=()=>{
  const paper=b.dataset.paper
  if(paper===state.paper)return
  if(paper===state.paper)return
  const version=paper==='aerotouchfast'?'atfast':paper==='aerotouchadaptive'?'atadaptive':paper==='aerotouchv2'?'v2':paper==='aerotouch'?'aerotouch':paper==='wbc-improved'?'improved':paper==='flyinghand'?'fixed':'new'
  // Some W2 repeats have a different public id. Match the experiment, not the file name.
  const pair=paper==='wbc-improved'&&state.paper==='wbc'||paper==='wbc'&&improved()
  if(paper==='aerotouchfast'||paper==='aerotouchadaptive'||paper==='aerotouchv2'||paper==='aerotouch'&&(isV2()||isAdaptive()||isFast())){
   const version=paper==='aerotouchfast'?'atfast':paper==='aerotouchadaptive'?'atadaptive':paper==='aerotouchv2'?'v2':'aerotouch'
   const env=state.env,level=noContact(env)?'free':state.level
   const pair=db.runs.find(r=>group(r)===version&&r.env===env&&r.task===state.task&&r.level===level&&r.seed===run?.seed)
   navigate({paper,version,env,level,trial:pair?.id})
   return
  }
  if(paper==='aerotouch'||aero()&&['wbc','wbc-improved'].includes(paper)){
   const env=state.env,level=noContact(env)?'free':state.level
   const match=db.runs.find(r=>group(r)===version&&r.env===env&&r.task===state.task&&r.level===level&&r.seed===run?.seed)
   navigate({paper,version,env,level,trial:match?.id})
   return
  }
  const trial=pair&&run?db.runs.find(r=>group(r)===version&&r.seed===run.seed&&
   r.env===run.env&&r.level===run.level&&r.task===run.task)?.id:undefined
  navigate({paper,version,trial})
 }
 for(const [k,label] of Object.entries(tasks)){
  button($('tasks'),icon(k)+label,()=>navigate({task:k})).dataset.task=k
 }
 for(const k of ['env','level','trial','version'])$(k).onchange=()=>navigate({[k]:$(k).value})
 $('download').onclick=download
 $('play').onclick=$('movie').onclick=toggle
 $('scene').onclick=e=>e.stopPropagation()
 $('scene').onchange=()=>{
  if(!run?.station||!series||!video)return
  const v=video,t=elapsed,resume=!v.paused
  stop()
  $('loading').textContent='正在切换视角…'
  $('loading').hidden=false;$('play').disabled=true
  v.onloadedmetadata=()=>{
   if(v!==video)return
   v.playbackRate=parseFloat($('speed').value)
   if(resume)v.addEventListener('seeked',()=>{if(v===video&&v.paused)toggle()},{once:true})
   seek(t)
  }
  v.onerror=()=>{if(v===video)$('loading').textContent='视角载入失败，请重新选择试次'}
  setMovie(v,run,$('scene').value==='station').catch(error=>{
   if(video===v&&error.name!=='AbortError')$('loading').textContent=error.message
  })
 }
 $('reset').onclick=()=>seek(0)
 $('speed').onchange=()=>{if(video)video.playbackRate=parseFloat($('speed').value)}
 $('clock').oninput=()=>seek(+$('clock').value)
 $('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('player').requestFullscreen()
 document.querySelector('.matrixbox h2').onclick=()=>$('showMatrix').setAttribute('aria-expanded',document.querySelector('.matrixbox').classList.toggle('open'))
 window.onpopstate=restore
 Tracking.setup(draw)
 let width=0
 new ResizeObserver(([entry])=>{
  if(width!==entry.contentRect.width){width=entry.contentRect.width;draw()}
 }).observe($('plots'))
 restore()
}
init().catch(failure)
