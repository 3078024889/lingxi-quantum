type ImageFormat="png"|"gif"|"jpg"|"webp";
type ImageInfo={format:ImageFormat;width:number;height:number;exif:"present"|"absent"|"unchecked";gps:"present"|"absent"|"unchecked"};
const maxHeader=1024*1024;
const tag=(bytes:Uint8Array,start:number,length:number)=>String.fromCharCode(...bytes.subarray(start,start+length));

function hasGps(data:DataView,tiff:number,end:number):ImageInfo["gps"]{
  if(tiff+8>end)return "unchecked";
  const byteOrder=data.getUint16(tiff);
  if(byteOrder!==0x4949&&byteOrder!==0x4d4d)return "unchecked";
  const le=byteOrder===0x4949;
  if(data.getUint16(tiff+2,le)!==42)return "unchecked";
  const idf=tiff+data.getUint32(tiff+4,le);
  if(idf<tiff+8||idf+2>end)return "unchecked";
  const count=data.getUint16(idf,le);
  if(idf+2+count*12>end)return "unchecked";
  for(let i=0;i<count;i++)if(data.getUint16(idf+2+i*12,le)===0x8825)return "present";
  return "absent";
}

export async function inspectImageHeader(blob:Blob):Promise<ImageInfo|null>{
  const bytes=new Uint8Array(await blob.slice(0,maxHeader).arrayBuffer());
  const data=new DataView(bytes.buffer);
  let format:ImageFormat|undefined;
  let width=0,height=0,exif:ImageInfo["exif"]="unchecked",gps:ImageInfo["gps"]="unchecked";
  const length=bytes.length;
  if(length>=24&&bytes[0]===0x89&&tag(bytes,1,7)==="PNG\r\n\x1a\n"){
    format="png";
    width=data.getUint32(16);height=data.getUint32(20);
    for(let i=8;i+12<=length;){
      const size=data.getUint32(i),type=tag(bytes,i+4,4);
      if(i+12+size>length)break;
      if(type==="eXIf"){exif="present";gps=hasGps(data,i+8,i+8+size);break;}
      if(type==="IEND"){exif="absent";gps="absent";break;}
      i+=12+size;
    }
  }else if(length>=10&&/^GIF8[79]a$/.test(tag(bytes,0,6))){
    format="gif";
    width=data.getUint16(6,true);height=data.getUint16(8,true);
  }else if(length>=4&&bytes[0]===0xff&&bytes[1]===0xd8){
    format="jpg";
    for(let i=2;i+4<=length;){
      if(bytes[i++]!==0xff)break;
      while(i<length&&bytes[i]===0xff)i++;
      if(i+3>=length)break;
      const marker=bytes[i++];
      if(marker===0xda||marker===0xd9){
        if(exif==="unchecked"){exif="absent";gps="absent";}
        break;
      }
      if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
      const size=data.getUint16(i),start=i+2,end=i+size;
      if(size<2||end>length)break;
      if(marker===0xe1&&size>=16&&tag(bytes,start,6)==="Exif\x00\x00"){
        exif="present";gps=hasGps(data,start+6,end);
      }
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&size>=7){
        height=data.getUint16(start+1);width=data.getUint16(start+3);
      }
      i=end;
    }
  }else if(length>=30&&tag(bytes,0,4)==="RIFF"&&tag(bytes,8,4)==="WEBP"){
    format="webp";
    const variant=tag(bytes,12,4);
    if(variant==="VP8X"){
      width=1+bytes[24]+bytes[25]*256+bytes[26]*65536;height=1+bytes[27]+bytes[28]*256+bytes[29]*65536;
      if(!(bytes[20]&8)){exif="absent";gps="absent";}
      else exif="present";
    }else if(variant==="VP8L"&&bytes[20]===0x2f){
      const dims=data.getUint32(21,true);width=1+(dims&16383);height=1+((dims>>>14)&16383);
    }else if(variant==="VP8 "&&tag(bytes,23,3)==="\x9d\x01\x2a"){
      width=data.getUint16(26,true)&16383;height=data.getUint16(28,true)&16383;
    }
    for(let i=12;exif==="present"&&i+8<=length;){
      const size=data.getUint32(i+4,true);
      if(i+8+size>length)break;
      if(tag(bytes,i,4)==="EXIF"){
        const start=i+8+(tag(bytes,i+8,6)==="Exif\x00\x00"?6:0);
        gps=hasGps(data,start,i+8+size);break;
      }
      i+=8+size+(size&1);
    }
  }
  return format&&width>0&&height>0?{format,width,height,exif,gps}:null;
}
