// Native LVGL v9 RGB565 and RGB565A8, 2-byte RLE blocks including the alpha plane.
// Avoid allocating temporary 32-bit PNG decode buffers at each city change.
function encode(canvas,alpha){
 const {width:w,height:h}=canvas,count=w*h
 const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data
 const raw=Buffer.alloc(count*(alpha?3:2))
 for(let i=0;i<count;i++){
  const p=4*i
  const rgb=((rgba[p]>>3)<<11)|((rgba[p+1]>>2)<<5)|(rgba[p+2]>>3)
  raw.writeUInt16LE(rgb,2*i)
  if(alpha)raw[2*count+i]=rgba[p+3]
  else if(rgba[p+3]!==255)throw Error('Transparent pixel in opaque artwork')
 }
 const words=new Uint16Array(raw.buffer,raw.byteOffset,raw.length/2)
 const out=Buffer.alloc(raw.length*2+24)
 let pos=24
 for(let i=0;i<words.length;){
  let n=1
  while(n<127&&i+n<words.length&&words[i]===words[i+n])n++
  if(n>=3){
   out[pos++]=n
   out.writeUInt16LE(raw.readUInt16LE(i*2),pos);pos+=2
  }else{
   while(i+n<words.length&&n<127){
    const j=i+n
    if(words[j]===words[j+1]&&words[j]===words[j+2])break
    n++
   }
   out[pos++]=128|n
   pos+=raw.copy(out,pos,i*2,(i+n)*2)
  }
  i+=n
 }
 out[0]=0x19;out[1]=alpha?0x14:0x12
 out.writeUInt16LE(8,2);out.writeUInt16LE(w,4);out.writeUInt16LE(h,6);out.writeUInt16LE(w*2,8)
 out.writeUInt32LE(1,12);out.writeUInt32LE(pos-24,16);out.writeUInt32LE(raw.length,20)
 return out.subarray(0,pos)
}
module.exports=encode
