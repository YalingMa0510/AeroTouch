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
const versions={aerotouchv2:{v2:'E1–E4 无风 · E5 左侧风'},aerotouch:{aerotouch:'E1–E4 无风 · E5 左侧风',aerowind:'迎风 9.5 m/s · L2'},'wbc-improved':{improved:'P3 组合方案 · 连续悬停验证'},wbc:{new:'本轮 · W2 重新整定'},flyinghand:{fixed:'固定参数 · 独立测试',adaptive:'分场景参数 · 独立测试'}}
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
const trialLabel=(r,i)=>[r.id,'第 '+(db.order[r.id]??i+1)+' 次 · 种子 '+r.seed]
const group=r=>r.source==='fh'?r.policy:r.source==='e5'?'aerotouch':r.source
// The eight repeats use the original seeds. Count one round at a time.
const rows=()=>db.runs.filter(r=>group(r)===state.version).map(r=>state.firstRound&&r.task===state.task?(db.priorByRepeat.get(r.id)||r):r)
const improved=()=>state.paper==='wbc-improved'
const isV2=()=>state.paper==='aerotouchv2'
const aero=()=>state.paper==='aerotouch'||isV2()
const isHeadwind=()=>['aerowind'].includes(state.version)
const toolMode=()=>state.paper==='wbc'||improved()||aero()
const conditions=()=>aero()&&isHeadwind()?['E4']:Object.keys(envs).filter(e=>aero()||e!=='E5')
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
 $('loadMetric').textContent=loadMetrics[task]+(aero()?'（E3、E4、E5）':'（仅 E3、E4）')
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
function renderMatrix(){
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
    const hits=list.filter(r=>r.complete).length
    const b=button(m,list.length?hits+'/'+list.length:'—',()=>navigate({task:t,env:e,level:l}))
    b.dataset.cell=t+'-'+key
    b.title=name+' · '+key+' '+(t==='write'&&l!=='free'&&available?db.levels[l].write.tool+' · ':'')+desc+' · '+(list.length?'任务成功 '+hits+' 次，共 '+list.length+' 次':available?'暂无记录':'书写未配置分档负载')
    b.disabled=!available
    b.setAttribute('aria-label',b.title)
    b.setAttribute('aria-pressed',available&&task===t&&env===e&&(l==='free'||level===l))
    if(list.length)b.className=hits===list.length?'filled allPassed':hits?'filled':'filled noPass'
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
 const note=$('outcomeNote')
 note.replaceChildren()
 note.hidden=true
 $('outcomes').hidden=!trial
 for(const [id,passed,yes,no] of [
  ['status',trial?.complete,'任务成功','任务失败'],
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
 if(trial.v2){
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
 $('improvedInfo').hidden=!improved()
 $('originalInfo').hidden=improved()||aero()
 $('aeroInfo').hidden=!aero()||isV2()
 $('v2Info').hidden=!isV2()
 for(const el of document.querySelectorAll('.e5guide'))el.hidden=!aero()||isHeadwind()
 if(!aero()&&state.env==='E5')state.env='E4'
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
 for(const b of $('papers').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.paper===paper)
 $('workspace').hidden=paper==='more';$('pending').hidden=paper!=='more'
 if(paper==='more'){if(push)history.pushState(null,'',prefix+'paper=more');return}
 const all=rows()
 if(!free(env)&&!db.levels[state.level])state.level='L1'
 const level=free(env)?'free':state.level
 const matches=all.filter(r=>r.task===task&&r.env===env&&r.level===level).sort(trialOrder)
 run=matches.find(r=>r.id===changes.trial)||matches[0]
 const url=new URLSearchParams({paper,task,env,level,version})
 if(run)url.set('trial',run.id)
 history[push?'pushState':'replaceState'](null,'',prefix+url)
 document.title=tasks[task]+' · '+(isV2()?'AeroTouch V2.1 仿真':aero()?'AeroTouch 仿真':improved()?'WBC 改进':paper==='wbc'?'WBC 整定':'Flying Hand')+' · AeroTouch'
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
 if(run?.aero)$('provenance').textContent=(run.v2?'AeroTouch V2.1 · ':'AeroTouch · ')+(run.env==='E5'?'E5 左侧风 6 m/s':run.windCase?'迎风 9.5 m/s · L2':'E1–E4 无风')+' · '+run.id+' · Gazebo 连杆与工装回放'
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
 const trialId=q.get('trial')||''
 const r=db.runs.find(r=>r.id===trialId)||db.runs.find(r=>r.bulbSpin&&r.replaces===trialId)||db.runs.find(r=>r.valveTarget===360&&(r.env==='E1'?r.id.replace(/-clock1$/,''):r.id).replace('-v360b-val-valve-','-val-valve-')===trialId)||db.priorById.get(q.get('trial'))
 const paper=r?(r.v2?'aerotouchv2':r.aero?'aerotouch':r.improved?'wbc-improved':r.source==='fh'?'flyinghand':'wbc'):['wbc-improved','flyinghand','aerotouch','aerotouchv2'].includes(q.get('paper'))?q.get('paper'):q.get('view')==='flyinghand'?'flyinghand':'wbc'
 const list=versions[paper]||versions.wbc
 const version=r?group(r):Object.hasOwn(list,q.get('version'))?q.get('version'):(paper==='aerotouchv2'?'v2':paper==='aerotouch'?'aerotouch':paper==='wbc-improved'?'improved':paper==='wbc'?'new':'fixed')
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
 node('strong',p,'V2.1　当前格任务成功 '+rate(cell)+'　·　精度达标 '+count(cell,'accurate')+'/'+cell.length+'　·　联合达标 '+count(cell,'both')+'/'+cell.length)
 node('div',p,label+'　任务成功 '+rate(sel)+'　·　同口径 AeroTouch '+rate(sel,'oldOk')+'　·　联合达标 '+rate(sel,'both'),'attotals')
 node('div',p,'全部工况　任务成功 '+rate(all)+'　·　同口径 AeroTouch '+rate(all,'oldOk')+'　·　联合达标 '+rate(all,'both'),'attotals')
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
 link(bar,'逐次结果 CSV','../aerotouch-v2.csv')
 link(bar,'工况汇总 CSV','../aerotouch-v2-summary.csv')
 node('button',bar,'方法与评分说明').onclick=()=>$('info').showModal()
 const summary=node('details',p,null,'atcompare')
 node('summary',summary,'按任务查看成功率和中断次数')
 const grid=node('table',node('div',summary,null,'scroll')),cols=node('tr',node('thead',grid))
 for(const h of ['全部工况','任务成功','原版同口径','联合达标','中断','原判据通过'])node('th',cols,h)
 const body=node('tbody',grid)
 for(const t of [...Object.keys(tasks),'all']){
  const xs=t==='all'?all:all.filter(r=>r.task===t),row=node('tr',body)
  for(const v of [tasks[t]||'合计',rate(xs),rate(xs,'oldOk'),rate(xs,'both'),xs.length-count(xs,'finished'),rate(xs,'strict')])node('td',row,v)
 }
 node('p',summary,'含 E1、E2 无接触跟踪，E3 至 E5 接触任务。中断表示未正常完成全程。')
 const d=node('details',p,null,'atcompare v2trials');d.open=!!open
 node('summary',d,'对照全部 '+all.length+' 次 · 点击种子查看回放')
 node('div',d,'全组任务成功 '+rate(all)+'　·　原零触碰口径 '+rate(all,'strict')+'　·　精度达标 '+rate(all,'accurate')+'　·　联合达标 '+rate(all,'both'),'attotals')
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

function renderProgress(){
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
  head.textContent='当前格任务成功 '+hits+'/'+cell.length+'（'+pct(hits,cell.length)+'）'
  const totals=document.createElement('div')
  totals.className='attotals'
  totals.textContent=(side?'E5 左侧风 6 m/s':wind?'迎风 L2':'无风 E1–E4')+'　任务成功 '+overall+'/'+n+'（'+pct(overall,n)+'）　精度达标 '+count(r=>r.accurate)+'/'+n+'　联合达标 '+count(r=>r.accurate&&r.complete)+'/'+n
  const envLine=wind||side?'':'　'+state.env+' 任务成功 '+h+'/'+current.length+'（'+pct(h,current.length)+'）'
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
 if(improved()){
  const all=rows(),hits=(list,key)=>list.filter(r=>r[key]).length
  const e4=all.filter(r=>r.env==='E4')
  const group=state.env==='E4'?e4:all.filter(r=>r.env!=='E4')
  const shown=state.env==='E4'?'E4':'E1–E3'
  const total=document.createElement('strong')
  const rate=Number((100*hits(group,'complete')/group.length).toFixed(1))
  total.textContent=shown+' 任务成功 '+hits(group,'complete')+'/'+group.length+'（'+rate+'%）'
  p.replaceChildren(total,'　精度达标 '+hits(group,'accurate')+'/'+group.length)
  const loads=state.env==='E4'
  for(const name of loads?Object.keys(db.levels):['E1','E2','E3']){
   const list=group.filter(r=>(loads?r.level:r.env)===name)
   const label=document.createElement('span')
   label.style.whiteSpace='nowrap'
   label.textContent=name+' 成功 '+hits(list,'complete')+'/'+list.length
   p.append('　',label)
  }
  if(loads){
   const fail=new Map()
   for(const r of group.filter(r=>!r.complete)){
    const k=tasks[r.task]+' '+r.level
    fail.set(k,(fail.get(k)||0)+1)
   }
   if(fail.size){
    const note=document.createElement('div')
    note.textContent='未通过的用例　'+[...fail].map(([name,n])=>name+' 共 '+n+' 例').join('、')
    p.append(note)
   }
  }
  if(loads){
   const pair=(isE4Archive?latestRuns:archivedE4).find(r=>r.sealed===run?.sealed)
   const bar=document.createElement('div')
   const tag=document.createElement('strong')
   tag.textContent=isE4Archive?'当前为首轮记录':'当前为完整复验'
   if(pair&&run){
    const ref=isE4Archive?run:pair
    tag.textContent+=' · 种子 '+run.seed+' 首轮'+(ref.complete?'成功':'失败')+' → 复验成功'
   }
   bar.append(tag,'　')
   if(pair){
    const link=document.createElement('a')
    link.href='?'+new URLSearchParams({paper:'wbc-improved',task:pair.task,env:'E4',level:pair.level,trial:pair.id})
    link.textContent=isE4Archive?'查看同种子复验结果 →':'对照同种子首轮回放'
    link.style.color='var(--teal)'
    link.dataset.round='switch'
    bar.append(link)
   }
   p.append(bar)
  }
  const other=button(p,loads?'查看 E1–E3':'查看 E4（'+hits(e4,'complete')+'/'+e4.length+'）',
   ()=>navigate({env:loads?'E3':'E4',level:state.level==='free'?'L1':state.level}))
  other.style.cssText='margin-left:1em;color:var(--teal);font-weight:600'
  for(const [name,text] of [['wbc-improved-e4','复验 E4 明细'],['wbc-improved-e4-r1','首轮 E4 明细'],['wbc-improved','最新 160 次 CSV']]){
   const link=document.createElement('a')
   link.href='../'+name+'.csv'
   link.download='AeroTouch-'+name+'.csv'
   link.textContent=text
   link.style.color='var(--teal)'
   p.append('　',link)
  }
 }else p.textContent=db.live.message
 if(!improved()&&run?.bulbSpin){
  const group=rows().filter(r=>r.bulbSpin)
  const contact=group.filter(r=>r.lamp),free=group.filter(r=>!r.lamp)
  const passed=list=>list.filter(r=>r.complete).length+'/'+list.length
  p.textContent='无接触轨迹完成 '+passed(free)+'　接触换灯成功 '+passed(contact)+'　精度达标 '+group.filter(r=>r.accurate).length+'/'+group.length
  const link=document.createElement('a')
  link.href='../bulb-spin.csv'
  link.download='AeroTouch-bulb-spin.csv'
  link.textContent='下载逐次明细 CSV'
  link.style.color='var(--teal)'
  p.append('　',link)
 }
 if(!improved()&&run?.valveTarget===360){
  const group=rows().filter(r=>r.valveTarget===360)
  const count=key=>group.filter(r=>r[key]).length
  p.textContent='单圈验证 '+group.length+' 次　任务成功 '+count('complete')+' 次　精度达标 '+count('accurate')+' 次　走完全程 '+count('finished')+' 次'
  if(run.env==='E1')p.append(' · PX4 时钟修复后整组复跑，首轮另存')
  const link=document.createElement('a')
  link.href='../valve360.csv'
  link.download='AeroTouch-valve360.csv'
  link.textContent='下载逐次明细 CSV'
  link.style.color='var(--teal)'
  p.append('　',link)
 }
 if(!improved()&&run?.bulbSpin&&run.env==='E4'){
  const note=document.createElement('div')
  note.className='mapping'
  note.textContent='E4 复跑中，11 次在旋出前中断，L3 第 4 次在新灯入座后松夹。'
  const link=document.createElement('a')
  link.href='../bulb-first-e4.mp4'
  link.textContent='原时钟首轮 L1 成功录像（不计入复跑）'
  link.style.color='var(--teal)'
  note.append('　',link)
  p.append(note)
 }
 if(!toolMode())return
 const mapping=document.createElement('div')
 mapping.className='mapping'
 mapping.textContent='E1、E2 无接触，工装仅作静态参考。E3、E4 考虑接触摩擦力。仅 E2、E4 加入滞后、噪声和关节摩擦。四种工况均无风。'
 if(improved())mapping.textContent='每轮每例仅飞一次，交接前中止计失败。E3、E4 的阀门 L2、L3 和擦板 L3 修正了接触驱动模型。'
 p.append(mapping)
 const pair=state.firstRound?db.repeatByPrior.get(run?.id):db.priorByRepeat.get(run?.id)
 if(pair){
  const line=document.createElement('div')
  line.className='mapping'
  line.textContent=state.task==='bulb'?(state.firstRound?'正在查看旧版分段夹持。　':'可对照同种子的旧版。夹具和运动轨迹均有调整。　'):'E2 擦黑板按'+(state.firstRound?'首轮':'复跑')+'计数，沿用相同参数和种子。　'
  const switchRun=button(line,state.task==='bulb'?(state.firstRound?'查看连续旋转':'查看旧版分段'):state.firstRound?'查看同种子复跑':'查看同种子首轮',()=>navigate({trial:pair.id}))
  switchRun.id='pairedRun'
  p.append(line)
 }
 const details=document.createElement('details')
 details.open=!!wasOpen
 details.innerHTML='<summary>各任务验证计数</summary><div class="scroll"><table><thead><tr><th>任务</th><th>工况</th><th>负载</th><th>已验证</th><th>任务成功</th><th>精度达标</th></tr></thead><tbody></tbody></table></div>'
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
 csv=[['轮次或策略','任务','工况','负载','试次','任务成功','精度达标','位置最小 mm','位置平均 mm','位置最大 mm','姿态最小 °','姿态平均 °','姿态最大 °','试次编号']]
 function add(list,e,l,individual=false){
  const line=document.createElement('tr'),key=e+l
  const active=e===state.env&&l===(free(e)?'free':state.level)
  line.className=individual?('sample'+(list[0]===run?' selected':'')):('group'+(active?' current':''))
  const n=list.length
  const counts=['complete','accurate'].map(k=>n?list.filter(r=>r[k]).length:'—')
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
  if(!individual)csv.push([e==='E2'&&state.paper==='wbc'&&['wipe','bulb'].includes(state.task)?(state.firstRound?'W2 首轮':'W2 复跑'):versions[state.paper][state.version],tasks[state.task],e,loadLabel(l),n,...counts,...values,individual?list[0].id:'汇总'])
  if(!individual&&opened===key)for(const r of list)add([r],e,l,true)
 }
 for(const e of conditions())for(const l of levels(e))add(data.filter(r=>r.env===e&&r.level===l),e,l)
 $('note').textContent=toolMode()&&noContact(state.env)?state.env+' 以完整走完轨迹计为成功。全程及操作段覆盖率均 ≥ 99.9%、位置峰值 ≤ 10 mm、姿态峰值 ≤ 5° 计为精度达标。':state.task==='write'&&toolMode()?'书写按笔型分档。任务成功按 19 笔的接触、覆盖、抬笔和偏离情况判定。整定不计入统计。':'按工况和负载分组，成功与达标分别计次。平均值按有效采样点计算。点击试次数查看明细，— 表示暂无数据。'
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
function update(t){
 elapsed=Math.max(0,Math.min(run.end,t))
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
 const v2=url.startsWith(v2Media)
 const remote=v2||url.startsWith(aeroMedia)
 const file=remote?url.slice((v2?v2Media:aeroMedia).length):''
 const blob=remote?(v2?v2Blobs:aeroBlobs)[file]:null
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
 const response=await fetchReplay(record.v2?v2Media+record.id+'.bin':(record.aero?aeroMedia+record.source+'/':record.env==='E4'?e4Media:'../p3/')+record.seed+'.bin')
 if(!response.ok)throw Error('曲线暂时无法读取，请刷新重试')
 const raw=response.body.pipeThrough(new DecompressionStream('gzip'))
 return new Response(raw).json()
}
function releaseMovie(v){
 v.request?.abort()
 if(v.movieURL)URL.revokeObjectURL(v.movieURL)
}
async function setMovie(v,record,station){
 if(!record.improved){v.src=dataURL+record.id+'/'+mediaPath(station);return}
 releaseMovie(v)
 const request=new AbortController()
 v.request=request
 const file=record.seed+(station?'-station.mp4':'-video.mp4')
 const response=await fetchReplay(record.v2?v2Media+record.id+(station?'-station.mp4':'-video.mp4'):(record.aero?aeroMedia+record.source+'/':record.env==='E4'?e4Media:improvedMedia)+file,{signal:request.signal})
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
 const dataReady=run.improved?readImprovedSeries(run):get(base+'series.json')
 const [data]=await Promise.all([dataReady,meta,setMovie(v,run,run.station)])
 if(gen!==generation)return
 if(data.valveAngle&&run.angleEvents){
  const points=new Map(data.valveAngle.map(p=>[p[0],p]))
  for(const p of run.angleEvents)points.set(p[0],p)
  data.valveAngle=[...points.values()].sort((a,b)=>a[0]-b[0])
 }
 series=data
 v.onseeked=()=>{if(gen===generation){$('loading').hidden=true;$('play').disabled=false}}
 v.onended=()=>{if(gen===generation){stop();update(run.end)}}
 v.playbackRate=parseFloat($('speed').value)
 draw();seek(0)
}
function failure(e){$('error').hidden=false;$('error').textContent=e.message}
async function init(){
 $('help').onclick=()=>$('info').showModal()
 db=await get('replay.json')
 db.runs=db.runs.filter(r=>r.source==='fh').concat(improvedRuns,aeroRuns,v2Runs)
 db.board=await get('board.json')
 db.order=await get('order.json')
 for(const r of [...improvedRuns,...aeroRuns,...v2Runs])db.order[r.id]=r.replicate
 const refresh=async()=>{
  const [live,writing,ideal,stations,e2,e3]=await Promise.all([get('live.json'),get('boardruns.json'),get('ideal.json'),get('stations.json'),get('e2.json'),get('e3.json')])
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
  live.message=ideal.message+'　'+e2.message+'　'+e3.message+'　E4 '+live.message
  if(JSON.stringify(db.live)===JSON.stringify(live))return
  db.live=live;db.runs=db.runs.filter(r=>r.source!=='new').concat(live.runs)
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
 for(const b of $('papers').querySelectorAll('button'))b.onclick=()=>{
  const paper=b.dataset.paper
  if(paper===state.paper)return
  const version=paper==='aerotouchv2'?'v2':paper==='aerotouch'?'aerotouch':paper==='wbc-improved'?'improved':paper==='flyinghand'?'fixed':'new'
  // Some W2 repeats have a different public id. Match the experiment, not the file name.
  const pair=paper==='wbc-improved'&&state.paper==='wbc'||paper==='wbc'&&improved()
  if(paper==='aerotouchv2'||paper==='aerotouch'&&isV2()){
   const version=paper==='aerotouchv2'?'v2':'aerotouch'
   const env=state.env,level=noContact(env)?'free':state.level
   const pair=db.runs.find(r=>group(r)===version&&r.env===env&&r.task===state.task&&r.level===level&&r.seed===run?.seed)
   navigate({paper,version,env,level,trial:pair?.id})
   return
  }
  if(paper==='aerotouch'||aero()&&paper==='wbc-improved'){
   const env=state.env==='E5'?'E4':state.env,level=free(env)?'free':state.level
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
