// A dedicated worker lets the UI terminate pathological regular expressions.
self.onmessage = (event: MessageEvent<{text:string;query:string;caseSensitive:boolean}>) => {
  try {
    const {text,query,caseSensitive}=event.data;
    const expression=new RegExp(query,caseSensitive?"g":"gi");
    let count=0,index=-1;
    for(const match of text.matchAll(expression)) { if(index<0)index=match.index??-1; count++; }
    self.postMessage({count,index});
  } catch { self.postMessage({error:true}); }
};
export {};
