"use client";
import {useEffect,useRef,useState} from 'react';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import PaidExportButton from './PaidExportButton';
import {installExportGate,ensureToolExportAccess,restoreExportAccess,type ExportAccessRequest} from '@/lib/tools/commerce/export-access-client';
import {METERED_EXPORT_TOOL_ID} from '@/lib/tools/commerce/metered-catalog';
import {savePaidTaskDraft,loadPaidTaskDraft,deletePaidTaskDraft} from '@/lib/tools/workspace/paid-task-draft';
import {downloadBlob} from '@/lib/tools/shared/download';
const TEXT={
 zh:['保存或发送结果','只付这一次，继续导出','继续','取消','暂时无法确认导出权限，请重试。','重试','今天免费的 1 次已用完。开通工具包更划算：7 天 29 元、30 天 99 元，100+ 工具随便用；也可以只付这一次。','登录后继续','文件已准备好，请继续保存或发送。','查看工具包（7 天 29 元 / 30 天 99 元）'],
 en:['Save or send your result','Pay just this once and export','Continue','Cancel','Export access could not be checked. Please retry.','Retry','Today’s free use is gone. An all-tools pass is better value: $29 for 7 days or $99 for 30 days, 100+ tools included — or pay just this once.','Sign in to continue','Your file is ready. Continue to save or send it.','See the all-tools pass ($29 / 7 days, $99 / 30 days)'],
 ja:['結果を保存・送信','今回だけ支払って書き出す','続ける','キャンセル','書き出しを確認できません。再試行してください。','再試行','本日の無料分を使い切りました。ツールパスがお得です：7日$29、30日$99で100以上のツールが使い放題。今回だけの支払いも可能です。','ログインして続ける','ファイルの準備ができました。保存・送信を続けてください。','ツールパスを見る（7日$29／30日$99）'],
 ko:['결과 저장 또는 보내기','이번만 결제하고 내보내기','계속','취소','내보내기를 확인할 수 없습니다. 다시 시도하세요.','재시도','오늘 무료 사용을 다 썼습니다. 도구 이용권이 더 경제적입니다: 7일 $29, 30일 $99로 100개 이상 도구 무제한. 이번만 결제할 수도 있습니다.','로그인 후 계속','파일이 준비되었습니다. 저장하거나 보내세요.','도구 이용권 보기 (7일 $29 / 30일 $99)'],
 fr:['Enregistrer ou envoyer','Payer cette fois et exporter','Continuer','Annuler','Impossible de vérifier l’accès. Réessayez.','Réessayer','L’usage gratuit du jour est épuisé. Le pass tout-en-un est plus avantageux : 29 $ / 7 jours, 99 $ / 30 jours, 100+ outils — ou payez seulement cette fois.','Se connecter','Le fichier est prêt. Continuez pour l’enregistrer ou l’envoyer.','Voir le pass tout-en-un (29 $ / 7 jours, 99 $ / 30 jours)'],
 de:['Ergebnis speichern oder senden','Nur diesmal zahlen und exportieren','Weiter','Abbrechen','Export konnte nicht geprüft werden. Erneut versuchen.','Erneut versuchen','Die kostenlose Nutzung heute ist verbraucht. Der All-Tools-Pass lohnt sich mehr: 29 $ / 7 Tage, 99 $ / 30 Tage, 100+ Tools — oder nur diesmal zahlen.','Anmelden und fortfahren','Die Datei ist bereit. Zum Speichern oder Senden fortfahren.','All-Tools-Pass ansehen (29 $ / 7 Tage, 99 $ / 30 Tage)'],
 es:['Guardar o enviar el resultado','Pagar solo esta vez y exportar','Continuar','Cancelar','No se pudo verificar el acceso. Reintenta.','Reintentar','Ya usaste lo gratis de hoy. El pase completo conviene más: 29 $ / 7 días, 99 $ / 30 días, más de 100 herramientas — o paga solo esta vez.','Iniciar sesión','El archivo está listo. Continúa para guardarlo o enviarlo.','Ver el pase completo (29 $ / 7 días, 99 $ / 30 días)'],
 pt:['Salvar ou enviar resultado','Pagar só esta vez e exportar','Continuar','Cancelar','Não foi possível verificar o acesso. Tente novamente.','Tentar novamente','O uso grátis de hoje acabou. O passe completo vale mais: US$ 29 / 7 dias, US$ 99 / 30 dias, mais de 100 ferramentas — ou pague só esta vez.','Entrar para continuar','O arquivo está pronto. Continue para salvar ou enviar.','Ver o passe completo (US$ 29 / 7 dias, US$ 99 / 30 dias)'],
 ar:['حفظ النتيجة أو إرسالها','ادفع لهذه المرة وصدّر','متابعة','إلغاء','تعذر التحقق من التصدير. أعد المحاولة.','إعادة المحاولة','انتهى الاستخدام المجاني اليوم. باقة الأدوات أوفر: 29 دولارًا / 7 أيام، 99 دولارًا / 30 يومًا، أكثر من 100 أداة — أو ادفع لهذه المرة فقط.','تسجيل الدخول','الملف جاهز. تابع للحفظ أو الإرسال.','عرض باقة الأدوات (29 دولارًا / 7 أيام، 99 دولارًا / 30 يومًا)']
} as const;
type Pending={request:ExportAccessRequest;paidUnits:number;loginRequired:boolean;phase:'payment'|'ready'|'error';resolve:(ok:boolean)=>void};
export default function ExportAccessProvider(){
 const {lang}=useLingxiLang(),c=TEXT[lang]||TEXT.en;
 const [pending,setPending]=useState<Pending|null>(null),pendingRef=useRef<Pending|null>(null),working=useRef(false),dialog=useRef<HTMLDialogElement>(null);
 function update(value:Pending|null){pendingRef.current=value;setPending(value)}
 async function check(request:ExportAccessRequest){
  const r=await fetch('/api/tools/free-export',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:request.id,toolId:request.toolId,units:request.units})});
  const data=await r.json().catch(()=>({}));
  if((r.status!==402&&!r.ok)||data.id!==request.id||typeof data.allowed!=='boolean')throw Error('EXPORT_CHECK_FAILED');
  if(!data.allowed&&(!Number.isSafeInteger(data.paidUnits)||data.paidUnits<1||data.paidUnits>request.units))throw Error('EXPORT_CHECK_FAILED');
  return data as {allowed:boolean;paidUnits:number;loginRequired:boolean};
 }
 useEffect(()=>{
  const uninstall=installExportGate(async request=>{
   if(working.current||pendingRef.current)return false;
   working.current=true;
   let data:Awaited<ReturnType<typeof check>>|null=null;try{data=await check(request)}catch{}finally{working.current=false}
   if(data?.allowed&&(request.intent!=='share'||navigator.userActivation?.isActive))return true;
   return new Promise<boolean>(resolve=>update({request,resolve,paidUnits:data?.paidUnits||0,loginRequired:data?.loginRequired||false,phase:data?(data.allowed?'ready':'payment'):'error'}));
  });
  const id=new URLSearchParams(location.search).get('resumeDraft');
  if(id)void loadPaidTaskDraft<{toolId:string;units:number;operation?:string}>(id).then(row=>{
   if(!row||row.toolId!==METERED_EXPORT_TOOL_ID||!row.file||row.state.toolId!==location.pathname.match(/\/tools\/([^/?#]+)/)?.[1])return;
   if(row.state.operation==='burn-note')return;
   const blob=row.file,name=row.fileName||'result';restoreExportAccess(blob,id,row.state.units);
   void ensureToolExportAccess(blob,name).then(()=>downloadBlob(blob,name)).catch(()=>{});
  }).catch(()=>{});
  return()=>{uninstall();pendingRef.current?.resolve(false)};
 },[]);
 useEffect(()=>{if(pending&&!dialog.current?.open)dialog.current?.showModal()},[pending]);
 function cancel(){pendingRef.current?.resolve(false);update(null)}
 async function retry(){const current=pendingRef.current;if(!current)return;try{const data=await check(current.request);update({...current,paidUnits:data.paidUnits,loginRequired:data.loginRequired,phase:data.allowed?'ready':'payment'})}catch{update({...current,phase:'error'})}}
 async function persist(){const current=pendingRef.current;if(!current)throw Error('NO_EXPORT');const r=current.request;await savePaidTaskDraft({id:r.id,toolId:METERED_EXPORT_TOOL_ID,file:r.blob,fileName:r.name,fileType:r.blob.type,state:{toolId:r.toolId,units:r.units,operation:r.operation}})}
 async function paid(){const current=pendingRef.current;if(!current)return;const data=await check(current.request);if(!data.allowed)throw Error('EXPORT_NOT_UNLOCKED');update({...current,phase:'ready'})}
 function continueNow(){const current=pendingRef.current;if(!current)return;current.resolve(true);update(null);if(!current.request.operation)void deletePaidTaskDraft(current.request.id)}
 if(!pending)return null;
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();cancel()}} aria-labelledby="export-access-title" className="w-[calc(100%-2rem)] max-w-lg rounded-2xl border bg-[var(--lx-panel)] p-5 text-[var(--lx-ink)] backdrop:bg-black/40">
  <h2 id="export-access-title" className="text-lg font-semibold">{c[0]}</h2><p className="my-3 break-all text-sm">{pending.request.name}</p>
  {pending.phase==='ready'?<><p>{c[8]}</p><button type="button" onClick={continueNow} className="my-3 rounded-xl border px-4 py-3">{c[2]}</button></>:pending.phase==='error'?<><p role="alert">{c[4]}</p><button type="button" onClick={retry} className="my-3 rounded-xl border px-4 py-3">{c[5]}</button></>:<><p className="mb-3">{c[6]}</p><PaidExportButton toolId={METERED_EXPORT_TOOL_ID} quantity={pending.paidUnits} draftId={pending.request.id} metadata={{exportRequestId:pending.request.id}} beforePayment={persist} onUnlocked={()=>Boolean(pendingRef.current?.request.blob)} onCompleted={paid} label={c[1]}/><a className="mt-3 block underline" target="_blank" rel="noopener noreferrer" href="/tools/pass">{c[9]}</a>{pending.loginRequired&&<a className="mt-3 block underline" target="_blank" rel="noopener noreferrer" href={`/account?next=${encodeURIComponent(location.pathname)}`}>{c[7]}</a>}</>}
  <button type="button" onClick={cancel} className="mt-3 rounded-xl border px-4 py-2">{c[3]}</button>
 </dialog>;
}
