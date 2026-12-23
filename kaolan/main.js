'use strict'
if(location.hash)history.replaceState(null,'',location.pathname+location.search)
'use strict'
const $=id=>document.getElementById(id),each=(s,fn)=>document.querySelectorAll(s).forEach(fn)
const names=['Rhythm','Lead','Clean'],personalModels=['Generator 120   /   Plumes','Generator 120   /   Red','80s Clean   /   Comp']
const stockModels=['Umbra / Boost','Halo / Sustain','Glass / Comp']
let models=stockModels,voices=null
let outputEdited=false;let banks=[0,4,8].map(i=>patches[i][1].slice()),chosen=[0,4,8],mode=0,trim=[0,-6]
const controls=[
 ['Gate',-85,-25,1],['Tight',0,10,.1],['Gain',0,10,.1],['Bass',0,10,.1],['Middle',0,10,.1],['Treble',0,10,.1],['Presence',0,10,.1],['Depth',0,10,.1],
 ['Edge',0,100,1],['Low cut',30,180,1],['High cut',3500,16000,100],['Mix',0,100,1],['Mix',0,100,1],['Time',40,1000,1],['Feedback',0,82,1],['Mix',0,100,1],['Size',0,100,1],null,['Level',-18,12,.1],['Rate',.05,3,.01],['Input',-24,24,.1],['Output',-36,12,.1]]
const elems=[]
function val(i){return i>=20?trim[i-20]:banks[mode][i]}
function show(i){
 const v=val(i),el=elems[i],d=controls[i],p=(v-d[1])/(d[2]-d[1])
 let text=i===0?(v===-85?'Off':v+' dB'):i===9?v+' Hz':i===10?(v/1000).toFixed(1)+' kHz':i===13?v+' ms':i===19?v.toFixed(2)+' Hz':i>=18?v.toFixed(1)+' dB':i>=8?v+'%':v.toFixed(1)
 el.setAttribute('aria-valuenow',v);el.setAttribute('aria-valuetext',text)
 el.querySelector('output').textContent=text
 el.querySelector('.indicator').setAttribute('transform','rotate('+(-138+276*p)+' 50 50)')
 el.querySelector('.arc').setAttribute('stroke-dasharray',76.66667*p+' 100')
}
function change(i,n){
 const [,lo,hi,step]=controls[i],value=Number(Math.max(lo,Math.min(hi,Math.round(n/step)*step)).toFixed(2))
 if(i>=20){if(i===21)outputEdited=true;trim[i-20]=value;}else banks[mode][i]=value
 show(i);post();if([11,19,14,13,16].includes(i))graphs()
}
function addDial(container,i){
 let [name,lo,hi,step]=controls[i],el=document.createElement('div'),marks=''
 el.className='knob';el.tabIndex=0;el.setAttribute('role','slider')
 el.setAttribute('aria-label',container.replace('Row','')+' '+name)
 el.setAttribute('aria-valuemin',lo);el.setAttribute('aria-valuemax',hi)
 if(container==='amp')for(let a=0;a<31;a++)marks+='<path d="M50 2v'+(a%5?2:4)+'" transform="rotate('+(-138+a*9.2)+' 50 50)" stroke="#737978" stroke-width="1"/>'
 el.innerHTML='<label>'+name+'</label><svg viewBox="0 0 100 96" aria-hidden="true">'+marks+
 '<defs><linearGradient id="g'+i+'" x2=".18" y2="1"><stop stop-color="#45494c"/><stop offset="1" stop-color="#16191b"/></linearGradient></defs>'+
 '<g transform="rotate(132 50 50)" stroke-width="3"><circle pathLength="100" cx="50" cy="50" r="40.5" stroke="#494e50" stroke-dasharray="76.6667 100"/><circle class="arc" pathLength="100" cx="50" cy="50" r="40.5" stroke="var(--lime)"/></g>'+
 '<circle cx="50" cy="53" r="35" fill="#090a0b" stroke="#111"/><circle cx="50" cy="50" r="33" stroke="#111" fill="url(#g'+i+')"/><circle cx="50" cy="50" r="32" stroke="#838587" opacity=".26"/><circle cx="50" cy="50" r="29" stroke="#141618" opacity=".5" stroke-width="4" stroke-dasharray=".7 1.25"/><path class="indicator" d="M50 20V37" stroke="#f7f8f4" stroke-width="3.2" stroke-linecap="butt"/></svg><output></output>'
 let last,acc
 el.onpointerdown=e=>{el.focus({preventScroll:true});el.setPointerCapture(e.pointerId);last=e.clientY-e.clientX;acc=val(i)}
 el.onpointermove=e=>{if(!el.hasPointerCapture(e.pointerId))return
 const p=e.clientY-e.clientX;acc=Math.max(lo,Math.min(hi,acc+(last-p)*(hi-lo)/(e.shiftKey?1100:170)));last=p;change(i,acc)}
 el.ondblclick=()=>change(i,i>=20?[0,-6][i-20]:patches[chosen[mode]][1][i])
 el.onkeydown=e=>{let n={ArrowUp:val(i)+step,ArrowRight:val(i)+step,ArrowLeft:val(i)-step,ArrowDown:val(i)-step,Home:lo,End:hi}[e.key];if(n!==undefined){e.preventDefault();change(i,n)}}
 elems[i]=el;$(container).append(el);show(i)
}
function graphs(){
 const v=banks[mode]
 let waves='',delay='',room=''
 for(let j=0;j<3;j++){
  let path=''
  for(let x=0;x<=200;x++)path+=(x?'L':'M')+x+' '+(17+11*Math.sin(x*(.05+.04*v[19])+j*(.28+v[11]*.016))).toFixed(1)
  waves+='<path d="'+path+'" opacity="'+(1-j*.28)+'"/>'
 }
 function bar(x,h){return '<path d="M'+x+' '+(17-h)+'v'+(2*h)+'"/>'}
 for(let i=0;i<199;i+=6+Math.floor(v[13]/65)){
  let h=14*Math.exp(-i/(40+v[14]*1.3))
  delay+=bar(i+1,h)+bar(i+3,h*.5)+bar(i+5,h*.28)
 }
 for(let i=1;i<200;i+=3)room+=bar(i,15*Math.exp(-i/(32+v[16]*1.7))*(.42+.58*Math.abs(Math.sin(i*3.91))))
 ;[waves,delay,room].forEach((g,i)=>$(['chorusWave','delayWave','roomWave'][i]).innerHTML='<svg aria-hidden="true" viewBox="0 0 200 34" preserveAspectRatio="none">'+g+'</svg>')
}
let ctx,node,stream,source,player,session='off',ticket=0,listen=false,bypass=false,testing=false,alarm,recorded=null
let buffers=[],clip=0,ioVersion=0
const report=t=>$('status').textContent=t
function config(){return {params:banks[mode],mode,input:trim[0],output:trim[1],channel:session==='demo'?0:+$('channel').value,lite:$('quality').value==='lite',listen,bypass}}
function post(){node?.port.postMessage({config:config()})}
function display(){
 $('patch').value=chosen[mode];$('cab').value=String(banks[mode][17])
 document.querySelector('h1').textContent=names[mode];$('model').textContent=models[mode]
 each('[data-mode]',el=>{let on=+el.dataset.mode===mode;el.classList.toggle('on',on);el.setAttribute('aria-pressed',on)})
 elems.forEach((el,i)=>show(i));elems[8].classList.toggle('muted',!!banks[mode][17])
 each('[data-toggle]',el=>el.setAttribute('aria-checked',!!banks[mode][+el.dataset.toggle]))
 graphs();post()
}
function switchTo(ch){let old=mode;mode=ch;display();if(old!==ch&&session==='demo')play()}
function label(id,t){$(id).querySelector('span').textContent=t}
function labels(){
 const live=session==='live',demo=session==='demo'
 label('start',live?'Stop audio':'Start audio');label('demo',demo?'Stop demo':'Try demo')
 $('demo').setAttribute('aria-label',demo?'Stop demo':'Try demo')
 $('start').classList.toggle('lime',!live)
 $('connect').textContent=live?'Disconnect':'Connect input'
 $('monitor').hidden=!live
 $('monitor').textContent=listen?'Mute monitor':'Enable monitor'
 $('monitor').setAttribute('aria-pressed',live&&listen)
 $('run').textContent=live?'Run test':'Connect input'
 $('engine').textContent=(voices?'NAM A2 · ':'Kaolan · ')+($('quality').value==='lite'?'Lite':'Full')
 $('ioState').textContent=live?(listen?'Monitoring is on.':'Input connected. Monitoring is muted.'):''
}
function resetResult(){
 recorded=null;$('lat').innerHTML='— <small>ms</small>';$('result').textContent='— ms'
 $('detail').textContent='This measures the browser and device path under load. It excludes amp coloration and effect tails.'
}
function updateStats(){
 const tr=stream?.getAudioTracks()[0]?.getSettings(),ms=n=>n>0?(n*1000).toFixed(1)+' ms':'— ms'
 $('sr').textContent=ctx?ctx.sampleRate/1000+' kHz':'— kHz'
 $('inputLat').textContent=ms(tr?.latency)
 $('outputLat').textContent=ms((ctx?.baseLatency||0)+(ctx?.outputLatency||0))
 if(!ctx)$('block').textContent='— frames'
}
function meters(values){
 each('.meter',(el,i)=>{
  let v=values[i]?20*Math.log10(values[i]):-Infinity
  el.querySelector('span').textContent=v<-70?'< -70 dB':v.toFixed(1)+' dB'
  el.querySelector('i').style.setProperty('--rest',Math.max(0,Math.min(100,-v/60*100))+'%')
 })
}
function stop(){
 $('problem').hidden=true;
 ticket++;clip++;ioVersion++;clearTimeout(alarm);testing=false
 stream?.getTracks().forEach(t=>t.stop());stream=null
 player?.stop();player=null;source?.disconnect();source=null;node?.disconnect();node=null
 if(ctx){ctx.close().catch(()=>{});ctx=null}
 listen=false;session='off';meters([0,0]);updateStats();labels();$('run').disabled=false
 report('Audio off · Use headphones for live monitoring.')
}
const get=async url=>{let r=await fetch(url);if(!r.ok)throw new Error('Could not load '+url);return r.arrayBuffer()}
let compiled
async function createEngine(id){
 const ac=ctx=new AudioContext({latencyHint:'interactive',sampleRate:48000})
 const resume=ac.resume()
 if(voices&&!compiled)compiled=get('engine.wasm').then(b=>WebAssembly.compile(b)).catch(e=>{compiled=null;throw e})
 const [module]=await Promise.all([voices?compiled:null,ac.audioWorklet.addModule('amp.js?v=4'),resume])
 if(ticket!==id)return
 if(ac.sampleRate!==48000)throw Error('This audio device needs a 48 kHz browser context.')
 if($('sink').value!=='default'&&ac.setSinkId)await ac.setSinkId($('sink').value)
 if(ticket!==id)return
 const work=node=new AudioWorkletNode(ac,'kaolan',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCountMode:'max',channelInterpretation:'discrete',processorOptions:{module,voices,config:config()}})
 work.port.onmessage=({data})=>{
  if(work!==node)return
  if(data.meter){meters(data.meter);$('block').textContent=data.block+' frames'}
  if(data.capture&&testing)finishTest(data.capture)
 }
 work.onprocessorerror=()=>{if(work===node)fail(Error('Audio engine stopped. Restart audio or choose Lite in settings.'))}
 work.connect(ac.destination)
 ac.onstatechange=()=>{if(ctx===ac&&ac.state==='suspended')report('Audio suspended. Restart audio to resume.')}
 updateStats()
}
function fail(e){
 const text=({NotAllowedError:'Input blocked. Open this site in Chrome and allow microphone access in site settings.',NotFoundError:'No audio input found. Connect an interface and try again.',NotReadableError:'Audio input unavailable. Check the device or close other audio apps.',OverconstrainedError:'The selected device is unavailable. Choose the system default.'})[e.name]||e.message
 stop();$('problem').textContent=text;$('problem').hidden=false;report(text);$('ioState').textContent=text;$('detail').textContent=text
}
async function devices(){
 if(!navigator.mediaDevices?.enumerateDevices)return
 const list=await navigator.mediaDevices.enumerateDevices()
 for(const [id,kind] of [['device','audioinput'],['sink','audiooutput']]){
  let el=$(id),selected=el.value;el.length=1
  list.filter(x=>x.kind===kind&&x.deviceId&&!['default','communications'].includes(x.deviceId)).forEach((dev,i)=>el.add(new Option(dev.label||'Device '+(i+1),dev.deviceId)))
  if(Array.from(el.options).some(o=>o.value===selected))el.value=selected
 }
}
async function attach(){
 let ver=++ioVersion,want=$('device').value
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Open in a secure browser tab to access your input.')
 let st=await navigator.mediaDevices.getUserMedia({audio:{deviceId:want?{exact:want}:undefined,channelCount:{ideal:2},sampleRate:{ideal:48000},latency:{ideal:0},echoCancellation:false,autoGainControl:false,noiseSuppression:false},video:false})
 if(ver!==ioVersion||!ctx){st.getTracks().forEach(t=>t.stop());return}
 source?.disconnect();stream?.getTracks().forEach(t=>t.stop());stream=st
 const track=st.getAudioTracks()[0]
 track.onended=()=>{if(stream===st)fail(Error('Input disconnected. Reconnect your device.'))}
 source=ctx.createMediaStreamSource(st);source.connect(node)
 let channels=track.getSettings().channelCount||1
 $('channel').options[1].disabled=channels<2;if(channels<2)$('channel').value='0'
 await devices();if(ver!==ioVersion)return
 if(!want||Array.from($('device').options).some(o=>o.value===want))$('device').value=want
 if(!want)$('device').options[0].textContent='Default · '+(track.label||'Input')
 session='live';listen=false;post();labels();updateStats();resetResult()
 report('Input connected · Monitoring muted. Open audio settings to listen.')
}
async function live(show){
 stop();const id=ticket;session='loading';report('Connecting audio…')
 try{
  await createEngine(id);if(ticket!==id)return false
  await attach();if(ticket!==id)return false
  if(show&&!$('setup').open)$('setup').showModal()
  return true
 }catch(e){if(ticket===id)fail(e);return false}
}
async function play(){
 let token=++clip,ac=ctx,k=mode
 try{
  if(!buffers[k])buffers[k]=await ac.decodeAudioData(await get(names[k].toLowerCase()+'.wav'))
  if(token!==clip||ac!==ctx)return
  player?.stop();player=ac.createBufferSource();player.buffer=buffers[k];player.loop=true
  player.connect(node);player.start();listen=true;post();labels()
  report('Demo · Synthesized guitar through the live amp')
 }catch(e){if(token===clip)fail(e)}
}
$('demo').onclick=async()=>{
 if(session==='demo'){stop();return}
 stop();const id=ticket;session='loading';report('Loading amp…')
 try{await createEngine(id);if(ticket===id){session='demo';play()}}catch(e){if(ticket===id)fail(e)}
}
$('start').onclick=()=>session==='live'||session==='loading'?stop():live(true)
function openSetup(){labels();$('setup').showModal();devices().catch(()=>{})}
$('settings').onclick=openSetup
$('connect').onclick=()=>session==='live'?stop():live(false)
$('monitor').onclick=()=>{
 if(session==='live'){
  listen=!listen;ctx.resume();post();labels()
  report(listen?'Live monitoring · '+(stream.getAudioTracks()[0].label||'Input')+' · Ch '+(1+Number($('channel').value)):'Monitor muted · Open audio settings to listen.')
 }
}
$('apply').onclick=()=>$('setup').close()
$('device').onchange=()=>{resetResult();if(session==='live'){listen=false;post();labels();attach().catch(fail)}}
$('channel').onchange=()=>{listen=session==='demo';post();labels();resetResult()}
$('sink').disabled=!window.AudioContext?.prototype.setSinkId
$('sink').onchange=async()=>{
 if(ctx){listen=session==='demo';post();labels();try{await ctx.setSinkId($('sink').value);updateStats()}catch(e){$('sink').value='default';fail(e)}}
 resetResult()
}
$('quality').onchange=()=>{post();labels();resetResult()}
$('bypass').onclick=()=>{bypass=!bypass;$('bypass').setAttribute('aria-pressed',bypass);$('bypass').textContent=bypass?'Bypassed':'Bypass';post()}
$('measure').onclick=()=>{labels();$('test').showModal()}
$('route').onclick=()=>{$('test').close();openSetup()}
function cancelTest(){
 clearTimeout(alarm);testing=false;node?.port.postMessage({cancel:true})
 $('run').disabled=$('route').disabled=false;$('run').textContent='Run test'
}
$('test').onclose=()=>{if(testing){cancelTest();resetResult()}}
function finishTest(samples){
 cancelTest();recorded=analyse(samples);samples.fill(0)
 if(recorded){
  let v=recorded.ms.toFixed(2)
  $('lat').innerHTML=v+' <small>ms</small>';$('result').textContent=v+' ms'
  $('detail').textContent=recorded.count+' matching returns · '+recorded.spread.toFixed(2)+' ms spread. Includes acoustic travel if using a mic. Monitor stays muted.'
  report('Round trip measured · Monitor muted. Open audio settings to listen.')
 }else{
  $('result').textContent='No reliable return'
  $('detail').textContent='Check your input channel and routing. The three sounds must come back to the selected input within 500 ms. Try a line loop or a mic closer to the speaker.'
 }
}
$('run').onclick=async()=>{
 resetResult()
 if(session!=='live'){
  $('detail').textContent='Allow microphone access, then choose your return input in Audio settings.'
  if(!await live(false)||!$('test').open)return
  $('detail').textContent='Input connected. Check the return channel in Audio settings, then run the test again.'
  return
 }
 listen=false;post();labels();report('Input connected · Monitor muted.')
 try{
  await ctx.resume();if(!$('test').open||!node)return
  testing=true;$('run').disabled=$('route').disabled=true;$('run').textContent='Testing…'
  $('detail').textContent='Listening for three returns…';$('result').textContent='Testing…'
  node.port.postMessage({probe:probeSignal()})
  alarm=setTimeout(()=>{cancelTest();resetResult();$('detail').textContent='Audio timed out. Restart audio and keep this tab active.'},6500)
 }catch(e){cancelTest();fail(e)}
}
each('[data-mode]',b=>b.onclick=()=>switchTo(+b.dataset.mode))
each('[data-toggle]',b=>b.onclick=()=>{let i=+b.dataset.toggle;banks[mode][i]=1-banks[mode][i];display()})
names.forEach((n,k)=>{
 let group=document.createElement('optgroup');group.label=n
 for(let j=4*k;j<4*k+4;j++)group.append(new Option(patches[j][0],j))
 $('patch').append(group)
})
$('patch').onchange=()=>{let n=+$('patch').value,k=n>>2;chosen[k]=n;banks[k]=patches[n][1].slice();switchTo(k)}
$('cab').onchange=()=>{banks[mode][17]=+$('cab').value;display()}
for(const [container,indices] of Object.entries({amp:[0,1,2,3,4,5,6,7,18],cabRow:[8,9,10],chorusRow:[11,19],delayRow:[12,13,14],roomRow:[15,16],levels:[20,21]}))
 indices.forEach(i=>addDial(container,i))
setInterval(()=>{if(ctx)updateStats()},1000)
window.addEventListener('pagehide',stop)
display();labels()

const builtinCabs=['4×12 · Center + edge','4×12 · Focus']
function selectBank(data){
 stop();resetResult()
 voices=data
 if(!outputEdited)trim[1]=data?0:-6
 $('quality').value='full'
 models=data?personalModels:stockModels
 const cabs=data?['Mesa OS · SM57 + SM58','Mesa OS · Dual mic']:builtinCabs
 cabs.forEach((name,i)=>$('cab').options[i].textContent=name)
 $('quality').options[0].textContent=data?'Full · 8 channels':'Full · 4× oversampling'
 $('factory').hidden=!data
 $('bankState').textContent=data?'Local NAM bank loaded.':'Built-in tones selected.'
 const mic=data?'SM58':'Edge'
 elems[8].querySelector('label').textContent=mic
 elems[8].setAttribute('aria-label','cab '+mic)
 display();labels()
}
function bankStore(action,bank){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('kaolan-local',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('banks')
  req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'))
  req.onsuccess=()=>{
   const db=req.result
   const tx=db.transaction('banks',action==='get'?'readonly':'readwrite')
   const store=tx.objectStore('banks')
   const op=action==='put'?store.put(bank,'current'):store[action]('current')
   tx.oncomplete=()=>{db.close();resolve(op.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
function validBank(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==217356)return false
 const values=new Float32Array(bytes)
 return values.every(v=>Number.isFinite(v)&&Math.abs(v)<10000)&&values.some(v=>Math.abs(v)>.001)
}
let bankRevision=0
$('factory').onclick=async()=>{
 bankRevision++
 selectBank(null)
 try{await bankStore('delete')}catch{$('bankState').textContent='Clear site data to remove the saved bank.'}
}
$('bankButton').onclick=()=>$('bankFile').click()
$('bankFile').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 const revision=++bankRevision
 try{
  if(file.size!==217356)throw Error()
  const bytes=await file.arrayBuffer()
  if(revision!==bankRevision)return
  if(!validBank(bytes))throw Error()
  selectBank(bytes)
  try{
   await bankStore('put',bytes)
   if(revision===bankRevision)$('bankState').textContent='NAM bank saved in this browser.'
  }catch{$('bankState').textContent='Bank loaded for this tab only.'}
 }catch{$('bankState').textContent='Choose a valid Kaolan .voices bank.'}
 finally{e.target.value=''}
}
bankStore('get').then(bytes=>{
 if(!bankRevision&&session==='off'&&validBank(bytes))selectBank(bytes)
}).catch(()=>{$('bankState').textContent='Local storage unavailable. You can still open a bank for this tab.'})
