// Three identical band-limited probes at a known sample position on the render clock.
function probeSignal(){
 let a=new Float32Array(1536),seed=135,lo=0,hi=0
 for(let i=0;i<a.length;i++){
  seed=seed*16807%2147483647
  hi+=.63*(seed/1073741824-1-hi);lo+=.08*(hi-lo)
  a[i]=.075*(hi-lo)*Math.sin(Math.PI*i/a.length)**2
 }
 return a
}
function analyse(input){
 let ref=probeSignal(),energy=ref.reduce((s,x)=>s+x*x,0),hits=[]
 for(let r=0;r<3;r++){
  let base=14400+r*28800,score=0,pos=0,sum=0
  for(let i=0;i<ref.length;i++)sum+=input[base+i]**2
  for(let k=0;k<24000;k++){
   let start=base+k
   if(sum>1e-8){
    let dot=0
    for(let i=0;i<ref.length;i++)dot+=input[start+i]*ref[i]
    let ratio=Math.abs(dot)/Math.sqrt(sum*energy)
    if(ratio>score){score=ratio;pos=k}
   }
   sum+=input[start+ref.length]**2-input[start]**2
  }
  if(score>.19&&pos>0)hits.push(pos/48)
 }
 hits.sort((a,b)=>a-b)
 let valid=hits.filter(t=>hits.some(u=>Math.abs(t-u)<4&&t!==u)||hits.filter(u=>t===u).length>=2)
 if(valid.length<2)return null
 return {ms:valid.length===3?valid[1]:(valid[0]+valid[1])/2,spread:valid.at(-1)-valid[0],count:valid.length}
}
