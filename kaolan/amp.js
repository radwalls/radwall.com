// 48 kHz mono input -> stereo. No I/O or asynchronous work on the render thread.
const db=x=>10**(x/20),tau=2*Math.PI
class Filter{
 constructor(){this.s=0;this.t=0}
 tune(type,hz,q,g=0){
  const w=tau*hz/48000,c=Math.cos(w),a=Math.sin(w)/(2*q),b=10**(g/40),r=1/(1+a/b)
  this.d=-2*c*r;this.e=(1-a/b)*r
  this.a=type?.5*(1+type*c)*r:(1+a*b)*r
  this.b=type?-2*type*this.a:this.d;this.c=type?this.a:(1-a*b)*r
 }
 tick(x){let y=this.a*x+this.s;this.s=this.b*x-this.d*y+this.t;this.t=this.c*x-this.e*y;return y}
}
class Line{
 constructor(n){this.b=new Float32Array(n);this.n=n;this.i=0;this.filter=0;this.dc=0}
 tap(t){let p=t|0,m=t-p;return this.b[(this.i-p)&65535]*(1-m)+this.b[(this.i-p-1)&65535]*m}
 put(x){this.b[this.i]=x;if(++this.i===this.n)this.i=0}
}
class Space{
 constructor(ch){
  this.combs=[1116,1188,1277,1356,1422,1491,1557,1617].map(t=>new Line(Math.floor((t+ch*23)*48000/44100)))
  this.diff=[556,441,341,225].map(t=>new Line(Math.floor((t+ch*23)*48000/44100)))
  this.mod=new Line(65536);this.delay=new Line(65536)
 }
 room(x,r){
  let y=0
  for(let j=0;j<8;j++){let l=this.combs[j],v=l.b[l.i];l.filter+=.812*(v-l.filter);l.put(x+r*l.filter);y+=v}
  for(let j=0;j<4;j++){let l=this.diff[j],v=l.b[l.i];l.put(y+v*.5);y=v-y}
  return y
 }
}
// Three original preamp circuits with oversampled saturation and speaker voicing.
// Speaker filters run at 48 kHz, with two close-mic curves and a second cab.
class Circuit {
 constructor(){
  this.f=Array.from({length:13},()=>new Filter())
  const settings=[
   [1,58,.73],[0,111,1.65,5],[0,348,.92,-3.7],[0,705,3.6,-2.9],
   [0,1510,2.3,3.2],[0,2280,3.6,-3.6],[0,3170,2.5,5.5],
   [0,4400,3.2,3.1],[0,5840,3.4,-5.5],[-1,5750,.72],[-1,6600,.62],
   [-1,3100,.77],[0,2050,1.45,3.4]]
  this.f.forEach((f,i)=>f.tune(...settings[i]))
  this.reset()
 }
 reset(){
  this.prev=this.dc=this.body=this.top=this.sag=this.plate=this.roll=0
  for(const f of this.f)f.s=f.t=0
 }
 render(x,y,gates,n,mode,lite,kind,blend){
  const clean=mode===2,lead=mode===1,steps=lite?1:4
  const rate=-tau/(48000*steps)
  const hp=1-Math.exp(rate*(lead?92:155)),lp=1-Math.exp(rate*(lead?3900:5500)),roll=1-Math.exp(rate*10900)
  const f=this.f,pre=lead?12:17,post=lead?4.8:3.7
  for(let i=0;i<n;i++){
   const v=x[i],delta=(v-this.prev)/steps
   let sum=0
   for(let k=1;k<=steps;k++){
    let s=this.prev+delta*k
    if(clean){
     s=Math.tanh(s*2.8+.085)-.08479588
    }else{
     let a=Math.tanh(s*pre+.16)-.1586485
     this.body+=hp*(a-this.body)
     const b=Math.tanh((a-.86*this.body)*post-.11)+.10955847
     this.top+=lp*(b-this.top)
     s=Math.tanh(this.top*(lead?1.78:1.35)+.12*a)
    }
    this.plate+=roll*(s-this.plate)
    this.roll+=roll*(this.plate-this.roll)
    sum+=this.roll
   }
   this.prev=v
   const a=sum/steps
   this.dc+=.004*(a-this.dc)
   this.sag+=(Math.abs(a)-this.sag)*(Math.abs(a)>this.sag?.003:.00023)
   const direct=(a-this.dc)*gates[i]*(clean?.38:lead?.108:.19)/(1+(lead?.51:.26)*this.sag)
   let z=direct
   for(let j=0;j<11;j++)z=f[j].tick(z)
   const edge=f[11].tick(z),focus=f[12].tick(z)
   y[i]=kind===2?direct:kind===1?.57*edge+.43*focus:z+blend*(edge-z)
  }
 }
}

class Kaolan extends AudioWorkletProcessor{
 constructor(options){
  super()
  let {module,voices,config}=options.processorOptions
  if(module&&voices){
  this.e=new WebAssembly.Instance(module).exports
  let mem=this.e.memory.buffer
  new Uint8Array(mem,this.e.raw()).set(new Uint8Array(voices))
  this.x=new Float32Array(mem,this.e.source(),128);this.y=new Float32Array(mem,this.e.result(),128)
  this.gain=new Float32Array(mem,this.e.envelope(),128)
  }else{
   this.circuit=new Circuit()
   this.x=new Float32Array(128);this.y=new Float32Array(128);this.gain=new Float32Array(128)
  }
  this.v=config.params.slice();this.eq=Array.from({length:10},()=>new Filter())
  this.fx=[new Space(0),new Space(1)];this.tmp=[0,0];this.delayed=[0,0]
  this.env=this.gate=this.comp=this.hold=this.frames=this.pin=this.pout=this.mix=this.phase=this.power=0
  this.lag=this.next=this.v[13]*48;this.fade=1
  this.input=db(config.input);this.output=db(config.output);this.configure(config)
  // Initialise the full model with silence before the node is connected.
  if(this.e)for(let j=0;j<65;j++)this.e.amp(config.mode,+config.lite,128)
  this.power=+config.listen
  this.port.onmessage=({data:m})=>{
   if(m.config)this.configure(m.config)
   if(m.probe){this.signal=m.probe;this.capture=new Float32Array(105600);this.pos=0}
   if(m.cancel)this.capture=null
  }
 }
 configure(c){
  if(this.c?.mode!==c.mode||this.c?.lite!==c.lite){
   this.e?.clear();this.circuit?.reset();this.power=0
   this.x.fill(0)
   // Prewarming is spread across normal render calls with the output faded in.
   this.warm=0
  }
  this.c=c
 }
 prepare(n){
  let c=this.c,v=this.v,eq=this.eq,m=c.mode
  for(let i=0;i<v.length;i++)v[i]+=(c.params[i]-v[i])*(1-Math.exp(-n/480))
  eq[0].tune(1,30+v[1]**2*(m===2?1.1:1.75),.64)
  eq[1].tune(0,1350,.74,v[1]*.46);eq[2].tune(1,v[9],.707)
  eq[3].tune(0,103,.95,(v[7]-5)*1.4);eq[4].tune(0,218,.82,(v[3]-5)*1.65-1.6)
  eq[5].tune(0,m===1?965:760,.83,(v[4]-5)*1.8);eq[6].tune(0,2450,.75,(v[5]-5)*1.55)
  eq[7].tune(0,4800,1.1,(v[6]-5)*1.65);eq[8].tune(-1,v[10],.69);eq[9].tune(0,3820,3.4,m===2?-.5:-1.8)
  if(this.fade>=1&&Math.abs(this.lag-c.params[13]*48)>.1){this.next=c.params[13]*48;this.fade=0}
 }
 process(inputs,outputs){
  let o=outputs[0],n=o[0].length,c=this.c,v=this.v,eq=this.eq,m=c.mode,clean=m===2
  let src=inputs[0][c.channel]||inputs[0][0]
  if(n%16)throw new Error('Unsupported render size')
  this.prepare(n)
  const input=db(c.input),output=db(c.output),threshold=c.params[0]<=-85?0:db(v[0])
  const drive=db((v[2]-5)*(clean?3.6:3.1)+(m===0?-3:0)),trim=db((clean?13:m===0?4:5)+v[18]-(v[2]-5)*(clean?1.5:.32))
  const depth=v[11]*v[20]*.0055,repeat=v[12]*v[21]*.01,room=v[15]*v[22]*.013,decay=.7+.28*(.16+v[16]*.008)
  for(let start=0;start<n;start+=128){
   let count=Math.min(128,n-start)
   for(let i=0;i<count;i++){
    let raw=src?.[start+i]||0
    this.input+=(input-this.input)*.004
    let a=raw*this.input,pk=Math.abs(a)
    this.pin=Math.max(this.pin,pk);this.env=Math.max(pk,this.env*.996)
    if(this.env>=threshold)this.hold=m===0?390:1200;else if(this.hold>0)this.hold--
    let open=this.hold>0||(this.gate>.8&&this.env>.56*threshold)
    this.gate+=((open?1:0)-this.gate)*(open?.19:m===0?.006:.0014)
    this.gain[i]=this.gate;this.comp+=(pk-this.comp)*(pk>this.comp?.006:.00023)
    let x=eq[1].tick(eq[0].tick(raw))*drive*this.input*(clean?1.32/Math.sqrt(1+this.comp*24):1)
    this.x[i]=x/(1+.25*Math.abs(x))
   }
   if(this.e){
    this.e.amp(m,+c.lite,count);this.e.cab(c.params[17],v[8]*.01,count)
   }else this.circuit.render(this.x,this.y,this.gain,count,m,c.lite,c.params[17],v[8]*.01)
   for(let i=0;i<count;i++){
    let a=this.y[i]
    for(let k=2;k<10;k++)a=eq[k].tick(a)
    a*=trim
    for(let j=0;j<2;j++){
     let f=this.fx[j],s=f.mod.tap(690+154*Math.sin(this.phase+j*1.7));f.mod.put(a)
     this.tmp[j]=a*(1-depth*.64)+s*depth
     let r=j?1:.75,echo=f.delay.tap(this.lag*r)
     if(this.fade<1)echo+=(f.delay.tap(this.next*r)-echo)*this.fade
     this.delayed[j]=echo
    }
    if(this.fade<1&&(this.fade+=1/960)>=1)this.lag=this.next
    this.phase+=v[19]*tau/48000;if(this.phase>tau)this.phase-=tau
    for(let j=0;j<2;j++){
     let d=this.fx[j].delay;d.filter+=.44*(this.delayed[1-j]-d.filter);d.dc+=.022*(d.filter-d.dc)
     d.put(this.tmp[j]+(d.filter-d.dc)*v[14]*.01);this.tmp[j]+=this.delayed[j]*repeat
    }
    this.output+=.003*(output-this.output)
    this.power+=(+c.listen-this.power)*.009
    this.mix+=(+c.bypass-this.mix)*.008
    let mono=(this.tmp[0]+this.tmp[1])*.015
    let probe=0
    if(this.capture){
     const idx=(this.pos-14400)%28800
     if(this.pos>=14400&&idx<this.signal.length&&this.pos<100800)probe=this.signal[idx]
     this.capture[this.pos++]=src?.[start+i]||0
     if(this.pos===this.capture.length){
      this.port.postMessage({capture:this.capture},[this.capture.buffer]);this.capture=null
     }
    }
    for(let j=0;j<2;j++){
     let wet=this.fx[j].room(mono,decay),x=(this.tmp[j]+1.08*room*wet)*this.output
     x+=this.mix*((src?.[start+i]||0)*this.output-x)
     if(Math.abs(x)>.77)x=Math.sign(x)*(.77+.21*Math.tanh((Math.abs(x)-.77)/.21))
     let y=this.capture?probe:x*this.power
     this.pout=Math.max(this.pout,Math.abs(y));o[j][start+i]=y
    }
   }
  }
  this.frames+=n
  if(this.frames>=2048){
   this.port.postMessage({meter:[this.pin,this.pout],block:n});this.frames=this.pin=this.pout=0
  }
  return true
 }
}
registerProcessor('kaolan',Kaolan)
