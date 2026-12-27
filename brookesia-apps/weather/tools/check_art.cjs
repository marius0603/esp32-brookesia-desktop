// Independently decode the device files and compare with the original canvases.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),art=require(root+'/tools/city_views.cjs'),land=require(root+'/tools/landscapes.cjs')
const index=require(root+'/src/res/images/index.json')
let n=0,bytes=0
for(const entry of index.images){
 if(!/^(land|bay|scene)_/.test(entry.id))continue
 const b=fs.readFileSync(root+'/src/res/images/'+entry.src),raw=Buffer.alloc(b.readUInt32LE(20))
 let i=24,j=0
 while(i<b.length){
  const c=b[i++],len=c&127
  assert.ok(len>0 && j+len*2<=raw.length,entry.id)
  if(c&128){
   b.copy(raw,j,i,i+2*len)
   i+=2*len;j+=2*len
  }else{
   for(let k=0;k<len;k++){raw[j++]=b[i];raw[j++]=b[i+1]}
   i+=2
  }
 }
 assert.equal(b.length,i);assert.equal(raw.length,j)
 const [type,tag,sky,day]=entry.id.split('_')
 const canvas=type==='land'?art(tag):land(+tag,+sky,!Number(day),type==='bay')
 const data=canvas.getContext('2d').getImageData(0,0,entry.width,entry.height).data
 for(let k=0;k<data.length/4;k++){
  const v=raw.readUInt16LE(k*2)
  assert.equal(v>>11,data[k*4]>>3)
  assert.equal((v>>5)&63,data[k*4+1]>>2)
  assert.equal(v&31,data[k*4+2]>>3)
  if(type==='land')assert.equal(raw[2*entry.width*entry.height+k],data[k*4+3])
 }
 n++;bytes+=j
}
assert.equal(n,111)
console.log('Native image verification',n,'decoded bytes',bytes)
