const MAX_ATTACHMENT_BYTES = 1_500_000;
const MAX_ATTACHMENTS = 20;
const base64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

export function normalizeTempMailAttachments(value:unknown) {
  if (value === undefined) return {list:[],data:[]};
  if (!Array.isArray(value)||value.length>MAX_ATTACHMENTS) throw Error('ATTACHMENTS_INVALID');
  const list:{name:string;size:number}[]=[];
  const data:string[]=[];
  let total=0;
  for (const attachment of value) {
    const encoded=attachment?.data;
    if(typeof encoded!=='string'||encoded.length>2_000_000||!base64.test(encoded))throw Error('ATTACHMENTS_INVALID');
    const size=Buffer.from(encoded,'base64').length;
    total+=size;
    if(total>MAX_ATTACHMENT_BYTES)throw Error('ATTACHMENTS_TOO_LARGE');
    const name=Array.from(String(attachment?.name||'').replace(/[\u0000-\u001f\u007f/\\]/g,'_').trim()).slice(0,160).join('');
    list.push({name:name||`attachment-${list.length+1}`,size});
    data.push(encoded);
  }
  return {list,data};
}
