import PostalMime from "postal-mime";

export default {
  async email(message,env){
    if(message.rawSize>2_000_000){
      message.setReject("Message exceeds the temporary mailbox size limit");
      return;
    }
    const parsed=await PostalMime.parse(message.raw);
    const text=(parsed.text||String(parsed.html||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()).slice(0,200000);
    const response=await fetch(env.INGEST_URL,{
      method:"POST",
      headers:{"content-type":"application/json","x-temp-mail-ingest-secret":env.INGEST_SECRET},
      body:JSON.stringify({
        to:message.to,
        from:parsed.from?.address||message.from,
        subject:parsed.subject||"(无主题)",
        text,
        sizeBytes:Number(message.rawSize||0),
      }),
    });
    if(!response.ok)throw new Error(`LINGXIFIELD_INGEST_${response.status}`);
    const result=await response.json();
    if(result.accepted===false){
      message.setReject("Temporary mailbox does not exist or has expired");
      return;
    }
    if(result.accepted!==true)throw new Error("LINGXIFIELD_INGEST_UNCONFIRMED");
  }
};
