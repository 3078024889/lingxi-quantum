// Indent element-only containers; text, CDATA and xml:space content stay intact.
export function formatXml(input:string):string{
 if(input.length>500000)throw Error('TOOL_RESULT_TOO_LARGE');
 const document=new DOMParser().parseFromString(input,'application/xml');
 if(document.querySelector('parsererror'))throw Error('XML');
 const serializer=new XMLSerializer();
 function format(node:Node,depth:number):string{
  if(depth>256)throw Error('TOOL_RESULT_TOO_LARGE');
  const indent='  '.repeat(depth);
  if(node.nodeType!==1)return indent+serializer.serializeToString(node);
  const element=node as Element,children=Array.from(node.childNodes);
  if(!children.length||element.getAttribute('xml:space')==='preserve'||children.some(child=>child.nodeType===3||child.nodeType===4))return indent+serializer.serializeToString(node);
  const opening=serializer.serializeToString(node.cloneNode(false)).replace(/\s*\/>$/,'>');
  return indent+opening+'\n'+children.map(child=>format(child,depth+1)).join('\n')+'\n'+indent+'</'+node.nodeName+'>';
 }
 const output=Array.from(document.childNodes).map(node=>format(node,0)).join('\n');
 const declaration=input.match(/^\s*(<\?xml\s[^?]*\?>)/)?.[1];
 const result=declaration&&!output.startsWith('<?xml')?declaration+'\n'+output:output;
 if(result.length>2*1024*1024)throw Error('TOOL_RESULT_TOO_LARGE');
 return result;
}
