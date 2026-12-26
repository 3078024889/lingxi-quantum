import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';

function compile(relativePath, dependencies={}, runtime={}) {
  const exports={};
  const source=readFileSync(new URL(relativePath,import.meta.url),'utf8');
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}});
  runInNewContext(outputText,{
    exports, ...runtime,
    require(name) {
      if(!(name in dependencies)) throw Error('Unexpected dependency: '+name);
      return dependencies[name];
    }
  });
  return exports;
}

test('PDF cover OCR excludes low-confidence clutter and flags the source page for review',async()=>{
 const canvas={width:1200,height:1600};
 const imagePage={
  getViewport:()=>({width:600,height:800,rotation:0}),
  getTextContent:async()=>({items:[]}),
  getOperatorList:async()=>({fnArray:[1]}),
 };
 const bounds={x0:25,x1:300,y0:40,y1:62};
 const {prepareTranslationDocument}=compile('../lib/tools/shared/document-translation.ts',{
  '@/lib/files/bounded-archive':{},
  'pdf-lib':{},
  './subtitle-document':{},
  './pdf-searchable-text':{},
  '@/lib/tools/pdf-render-client':{
   openPdf:async()=>({numPages:1,getPage:async()=>imagePage,destroy:async()=>{}}),
   loadPdfJs:async()=>({OPS:{paintImageXObject:1}}),
   renderPdfPage:async()=>({canvas}),
  },
  './ocr-runtime':{createOcrWorker:async()=>({
   recognize:async()=>({data:{blocks:[{paragraphs:[{lines:[
    {text:'A readable title',confidence:87,bbox:bounds},
    {text:'gi hk dep y',confidence:26,bbox:{...bounds,y0:100,y1:122}},
   ]}]}]}}),
   terminate:async()=>{},
  })},
 });
 const document=await prepareTranslationDocument({name:'cover.pdf',size:100},new AbortController().signal,{layout:'flow',source:'en'});
 assert.deepEqual(Array.from(document.segments,segment=>segment.text),['A readable title']);
 assert.deepEqual(Array.from(document.ocrReviewPages),[1]);
 assert.equal(canvas.width,1);
 document.dispose();
});

test('PDF text extraction keeps the continuation of a hanging bullet in the same translation segment',async()=>{
 const text=(str,x,y,width)=>({str,width,transform:[11,0,0,11,x,y]});
 const page={
  getViewport:()=>({width:600,height:800,rotation:0}),
  getTextContent:async()=>({items:[
   text('●',55,420,8),text('Field Relevance: Clarifies the complementary roles of sovereign',73,420,300),
   text('realization and relational emergence.',73,403,220),
   text('●',55,386,8),text('Next statement.',73,386,95),
  ]}),
 };
 const {prepareTranslationDocument}=compile('../lib/tools/shared/document-translation.ts',{
  '@/lib/files/bounded-archive':{},'pdf-lib':{},'./subtitle-document':{},'./pdf-searchable-text':{},
  '@/lib/tools/pdf-render-client':{openPdf:async()=>({numPages:1,getPage:async()=>page,destroy:async()=>{}})},
 });
 const document=await prepareTranslationDocument({name:'outline.pdf',size:100},new AbortController().signal,{layout:'flow'});
 assert.deepEqual(Array.from(document.segments,segment=>segment.text),[
  '● Field Relevance: Clarifies the complementary roles of sovereign realization and relational emergence.',
  '● Next statement.',
 ]);
 document.dispose();
});

test('retired translation endpoint never invokes a model for old clients',async()=>{
 const {POST}=compile('../app/api/tools/document-translate/route.ts',{
  'next/server':{NextResponse:{json:(body,options)=>({body,...options})}},
 });
 for(let i=0;i<3;i++){
  const result=await POST();assert.equal(result.status,410);
  assert.equal(result.body.error,'LOCAL_PROCESSING_REQUIRED');
 }
});

test('an incomplete translation uses the next provider without the streaming first-token timer', async()=>{
  const contract=compile('../lib/tools/document-translation-contract.ts');
  const providers=['primary','backup'].map((id,priority)=>({
    id,priority,wire:'openai',tasks:['knowledge'],canaryPercent:100,dailyShare:1,
    quality:1,speed:1,model:'test-model',apiKey:'fixture',baseUrl:'https://'+id+'.example.invalid',
  }));
  const timers=[], affinities=[];
  const {runExperienceText}=compile('../lib/sasi/experience/free-text-router.ts',{
    'server-only':{},
    './free-provider-config':{experienceProviders:()=>providers},
    './provider-state':{providerStates:async()=>({}),recordProviderRun:async()=>{}},
    './session-affinity':{getSessionAffinity:async()=>null,setSessionAffinity:async(_user,_session,id)=>affinities.push(id)},
    './canary':{canaryAllowed:()=>true},
  },{
    AbortController,
    setTimeout:(_callback,delay)=>timers.push(delay),
    clearTimeout:()=>{},
    fetch:async url=>({ok:true,json:async()=>({choices:[{message:{
      content:url.includes('primary')?'[]':'[{"id":"s0","text":"Complete translation"}]',
    }}]})}),
  });
  const result=await runExperienceText({
    region:'cn',task:'knowledge',userId:'fixture',sessionKey:'document-translate',
    messages:[{role:'user',content:'测试'}],
    validateText:text=>contract.parseTranslatedSegments(text,[{id:'s0',text:'测试'}]),
  });
  assert.equal(result.providerId,'backup');
  assert.equal(result.attempts,2);
  assert.deepEqual(affinities,['backup']);
  assert.deepEqual(timers,[60000,60000]);
});

test('free acceptance allows repeated document and subtitle uploads without allocating a daily use',async()=>{
  const runtime=free=>({
    process:{env:{NEXT_PUBLIC_TOOL_PASS_ENFORCED:'true',NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE:free}},
    AbortController,setTimeout,clearTimeout,
    fetch:async()=>({ok:false,json:async()=>({error:'DAILY_TOOL_FREE_USED'})}),
  });
  function client(flag){
    const env=runtime(flag);
    const acceptance=compile('../lib/tools/commerce/free-acceptance.ts',{
      '../advanced-catalog':{ADVANCED_TOOLS:[]},'../registry':{getTool:()=>undefined},
    },env);
    return compile('../lib/tools/commerce/tool-start-client.ts',{'./free-acceptance':acceptance,'../core-workspaces':{quotaToolSlug:slug=>slug}},env);
  }
  const free=client('true');
  for(const tool of ['document-translate','subtitle-translate','image-translator','video-translate','video-dubbing']){
    for(const requestId of ['first','second']){
      const result=await free.claimToolStart(tool,1,requestId);
      assert.equal(result.ok,true);
      assert.equal(result.requestId,requestId);
    }
  }
  const normal=client('false');
  await assert.rejects(normal.claimToolStart('document-translate',1,'normal'),/DAILY_TOOL_FREE_USED/);
});

test('local translation acceptance includes saving and sharing, while normal export remains gated',async()=>{
 for(const flag of ['true','false'])for(const tool of ['document-translate','image-translator','video-translate','video-dubbing']){
  const runtime={process:{env:{NEXT_PUBLIC_TOOL_FREE_ACCEPTANCE:flag}}};
  const acceptance=compile('../lib/tools/commerce/free-acceptance.ts',{'../advanced-catalog':{ADVANCED_TOOLS:[]},'../registry':{getTool:()=>undefined}},runtime);
  const client=compile('../lib/tools/commerce/export-access-client.ts',{
   './free-acceptance':acceptance,'./metered-catalog':{isMeteredTool:()=>true,isMeteredOperationTool:()=>false},
   './tool-start-client':{TOOL_PASS_ENFORCED:false},'./tool-route-slug':{toolSlugFromPathname:path=>path.split('/').pop()},
  },{...runtime,location:{pathname:'/tools/'+tool},WeakMap,crypto:{randomUUID:()=> 'fixture'}});
  const blob={};
  if(flag==='true'){
   await client.ensureToolExportAccess(blob,'translation.docx','save');
   await client.ensureToolExportAccess(blob,'translation.docx','share');
   assert.equal(client.isExportAccessGranted(blob),true);
  }else{
   assert.equal(client.isExportAccessGranted(blob),false);
   await assert.rejects(client.ensureToolExportAccess(blob,'translation.docx'),/EXPORT_ACCESS_NOT_READY/);
  }
 }
});
