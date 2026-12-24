"use client";
import type { LingxiLang } from "@/lib/lingxi-i18n";
import {TEMP_MAIL_BATCH_SALES_ENABLED} from '@/lib/tools/temp-mail-policy';

export type TempMailTextKey =
  | "title" | "lead" | "usageHint" | "start" | "generate" | "generating"
  | "freeDaily" | "freeLeft" | "address" | "expires" | "copyEmail" | "copied"
  | "refresh" | "extend" | "destroy" | "inbox" | "autoRefresh" | "waiting"
  | "messages" | "code" | "copyCode" | "batchTitle" | "batchLead" | "working"
  | "generateCount" | "unitPrice" | "copyAll" | "exportCsv" | "myMailboxes"
  | "myMailboxesLead" | "openInbox" | "hasMail" | "waitingShort" | "latest"
  | "restore" | "restoring" | "noActive" | "paidAfterFree" | "refreshAll"
  | "serviceBusy" | "tooMany" | "freeLimit" | "signInRequired"
  | "paidBatchRequired" | "batchAlreadyUsed" | "batchSizeInvalid"
  | "batchCreateFailed" | "createFailed" | "refreshFailed" | "extendFailed"
  | "paymentFailed" | "signInForWorkspace" | "batchPaused" | "batchPausedBody";

type Dict=Record<TempMailTextKey,string>;

const en:Dict={
 batchPaused:'Batch generation is unavailable',batchPausedBody:'No new batch charges. Previously paid orders can still be recovered.',
 title:"Temporary Email",
 lead:"Create a disposable inbox for verification codes, sign-up confirmations and testing. It expires automatically when time runs out.",
 usageHint:"This page is your temporary inbox. Copy the address where you need it; new mail and verification codes appear here automatically.",
 start:"Create a temporary inbox in one click.",
 generate:"Create temporary email", generating:"Creating…",
 freeDaily:"1 free inbox per day (per account & IP); admins get 10 for testing. Beyond that, the ToolPass is better value.",
 freeLeft:"{count} free inboxes left today.",
 address:"Temporary email address", expires:"Time left", copyEmail:"Copy email", copied:"Copied",
 refresh:"Refresh", extend:"Add 10 minutes", destroy:"Destroy", inbox:"Inbox", autoRefresh:"Auto refresh",
 waiting:"Waiting for new mail…", messages:"messages", code:"Verification code", copyCode:"Copy code",
 batchTitle:"Batch temporary email", batchLead:"ToolPass users can create 11–100 inboxes at once (up to 100/day per account); all appear in your mailbox workspace. No per-batch charge.",
 working:"Working…", generateCount:"Create {count} inboxes", unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",
 copyAll:"Copy all", exportCsv:"Export CSV", myMailboxes:"My temporary mailboxes",
 myMailboxesLead:"Active inboxes stay here until they expire. Sign in and you can come back later—even from another device—to continue receiving mail.",
 openInbox:"Open inbox", hasMail:"{count} messages", waitingShort:"Waiting", latest:"Latest",
 restore:"Restore inbox", restoring:"Restoring…", noActive:"No active temporary inboxes.",
 paidAfterFree:"After today’s free inbox, the ToolPass covers this and 100+ tools.",
 refreshAll:"Refresh all", serviceBusy:"Service is recovering. Please try again shortly.",
 tooMany:"Too many requests. Please try again shortly.",
 freeLimit:"Today’s free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",
 signInRequired:"Sign in to use batch generation.", paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",
 batchAlreadyUsed:"This batch was already generated. Choose a new quantity to continue.",
 batchSizeInvalid:"Create 11–100 inboxes per batch.",
 batchCreateFailed:"Generation did not complete. You can retry this batch.",
 createFailed:"Unable to create an inbox right now.", refreshFailed:"Unable to refresh right now.",
 extendFailed:"Unable to extend right now.", paymentFailed:"Unable to open payment right now.",
 signInForWorkspace:"Sign in to keep active inboxes in your account and reopen them later."
};

const zh:Dict={
 batchPaused:'批量生成暂未开放',batchPausedBody:'批量生成暂未开放，已生成的邮箱不受影响。',
 title:"临时邮箱", lead:"即时生成可丢弃的收件箱，用来接收验证码、注册确认和测试邮件，到期自动销毁。",
 usageHint:"这个页面就是你的临时收件箱。复制邮箱去使用，新邮件和验证码会自动出现在这里。",
 start:"点击即可生成一个临时收件箱。", generate:"生成临时邮箱", generating:"正在生成…",
 freeDaily:"每天免费 1 次（每账户、每 IP）；管理员每天 10 次方便测试。超出后购买工具包更划算。",
 freeLeft:"今日免费还可生成 {count} 个。",
 address:"临时邮箱地址", expires:"剩余时间", copyEmail:"复制邮箱", copied:"已复制",
 refresh:"刷新", extend:"延长 10 分钟", destroy:"销毁", inbox:"收件箱", autoRefresh:"自动刷新",
 waiting:"正在等待新邮件…", messages:"封邮件", code:"验证码", copyCode:"复制验证码",
 batchTitle:"批量临时邮箱", batchLead:"开通工具包后可一次生成 11–100 个（每账户每天最多 100 个），全部进入临时邮箱工作台，不再按批收费。",
 working:"处理中…", generateCount:"生成 {count} 个邮箱", unitPrice:"工具包内含（7 天 29 元，100+ 工具不限次），不按批收费。",
 copyAll:"复制全部", exportCsv:"导出 CSV", myMailboxes:"我的临时邮箱",
 myMailboxesLead:"有效邮箱会一直留在这里直到到期。登录后，即使离开页面或换设备，也能回来继续收件。",
 openInbox:"打开收件箱", hasMail:"{count} 封邮件", waitingShort:"等待邮件", latest:"最新",
 restore:"恢复收件箱", restoring:"正在恢复…", noActive:"当前没有有效的临时邮箱。",
 paidAfterFree:"今日免费次数用完后，工具包可继续使用本工具和 100+ 工具。",
 refreshAll:"全部刷新", serviceBusy:"服务正在恢复，请稍后再试。",
 tooMany:"操作有点频繁，请稍后再试。",
 freeLimit:"今天的免费次数已用完；购买工具包更划算，一个包用 100+ 工具。",
 signInRequired:"批量生成需要先登录。", paidBatchRequired:"批量生成已包含在工具包内（7 天 29 元，100+ 工具不限次），开通后即可使用。",
 batchAlreadyUsed:"这次批量已经生成完成，请重新选择数量。",
 batchSizeInvalid:"每次批量可生成 11–100 个邮箱。",
 batchCreateFailed:"生成没有完成，本次支付仍可重试。",
 createFailed:"暂时无法生成，请稍后再试。", refreshFailed:"刷新失败，请稍后再试。",
 extendFailed:"暂时无法延长，请稍后再试。", paymentFailed:"暂时无法打开支付，请稍后再试。",
 signInForWorkspace:"登录后，有效邮箱会保存在你的账户中，离开页面后也能回来继续收件。"
};

const ja:Dict={...en,
 title:"一時メール",lead:"認証コード、登録確認、テスト用メールを受け取る使い捨て受信箱をすぐ作成できます。期限が切れると自動的に破棄されます。",
 usageHint:"このページが一時受信箱です。アドレスをコピーして使うと、新着メールや認証コードが自動的にここへ表示されます。",
 start:"ワンクリックで一時受信箱を作成します。",generate:"一時メールを作成",generating:"作成中…",
 freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",freeLeft:"本日の無料枠はあと {count} 個です。",
 address:"一時メールアドレス",expires:"残り時間",copyEmail:"アドレスをコピー",copied:"コピー済み",
 refresh:"更新",extend:"10分延長",destroy:"破棄",inbox:"受信箱",autoRefresh:"自動更新",waiting:"新着メールを待っています…",
 messages:"通",code:"認証コード",copyCode:"コードをコピー",batchTitle:"一括一時メール",
 batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"処理中…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"すべてコピー",exportCsv:"CSVを書き出す",
 myMailboxes:"マイ一時メール",myMailboxesLead:"有効な受信箱は期限まで保持されます。ログインすると後で別の端末からでも再開できます。",
 openInbox:"受信箱を開く",hasMail:"{count} 通",waitingShort:"待機中",latest:"最新",restore:"受信箱を復元",restoring:"復元中…",
 noActive:"有効な一時受信箱はありません。",paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",
 refreshAll:"すべて更新",serviceBusy:"サービスを復旧中です。しばらくしてから再試行してください。",tooMany:"操作が多すぎます。しばらくしてから再試行してください。",
 freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",signInRequired:"一括生成にはログインが必要です。",
 paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"This batch was already generated. Choose a new quantity to continue.",batchSizeInvalid:"1回に11〜100個作成できます。",
 batchCreateFailed:"Generation did not complete. You can retry this batch.",createFailed:"現在は作成できません。",refreshFailed:"更新できませんでした。",
 extendFailed:"延長できませんでした。",paymentFailed:"支払い画面を開けませんでした。",signInForWorkspace:"ログインすると、有効な受信箱をアカウントに保存して後で再開できます。"
};

const ko:Dict={...en,
 title:"임시 이메일",lead:"인증 코드, 가입 확인, 테스트 메일을 받을 일회용 받은편지함을 즉시 만듭니다. 시간이 끝나면 자동 삭제됩니다.",
 usageHint:"이 페이지가 임시 받은편지함입니다. 주소를 복사해 사용하면 새 메일과 인증 코드가 자동으로 여기에 표시됩니다.",
 start:"한 번의 클릭으로 임시 받은편지함을 만드세요.",generate:"임시 이메일 만들기",generating:"생성 중…",
 freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",freeLeft:"오늘 무료 받은편지함 {count}개 남음.",
 address:"임시 이메일 주소",expires:"남은 시간",copyEmail:"이메일 복사",copied:"복사됨",refresh:"새로고침",extend:"10분 연장",destroy:"삭제",
 inbox:"받은편지함",autoRefresh:"자동 새로고침",waiting:"새 메일을 기다리는 중…",messages:"개 메일",code:"인증 코드",copyCode:"코드 복사",
 batchTitle:"임시 이메일 일괄 생성",batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"처리 중…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"모두 복사",exportCsv:"CSV 내보내기",
 myMailboxes:"내 임시 이메일",myMailboxesLead:"유효한 받은편지함은 만료될 때까지 유지됩니다. 로그인하면 나중에 다른 기기에서도 다시 열 수 있습니다.",
 openInbox:"받은편지함 열기",hasMail:"메일 {count}개",waitingShort:"대기 중",latest:"최근",restore:"받은편지함 복원",restoring:"복원 중…",noActive:"활성 임시 받은편지함이 없습니다.",
 paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",refreshAll:"모두 새로고침",serviceBusy:"서비스 복구 중입니다. 잠시 후 다시 시도하세요.",
 tooMany:"요청이 너무 많습니다. 잠시 후 다시 시도하세요.",freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",
 signInRequired:"일괄 생성은 로그인이 필요합니다.",paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"This batch was already generated. Choose a new quantity to continue.",
 batchSizeInvalid:"배치당 11–100개를 생성할 수 있습니다.",batchCreateFailed:"Generation did not complete. You can retry this batch.",
 createFailed:"지금은 받은편지함을 만들 수 없습니다.",refreshFailed:"새로고침에 실패했습니다.",extendFailed:"연장할 수 없습니다.",paymentFailed:"결제를 열 수 없습니다.",
 signInForWorkspace:"로그인하면 활성 받은편지함을 계정에 보관하고 나중에 다시 열 수 있습니다."
};

const fr:Dict={...en,
 title:"E-mail temporaire",lead:"Créez immédiatement une boîte jetable pour recevoir codes de vérification, confirmations d’inscription et e-mails de test. Elle disparaît à l’expiration.",
 usageHint:"Cette page est votre boîte temporaire. Copiez l’adresse et utilisez-la : les nouveaux messages et codes apparaîtront ici automatiquement.",
 start:"Créez une boîte temporaire en un clic.",generate:"Créer un e-mail temporaire",generating:"Création…",freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",
 freeLeft:"Il reste {count} boîtes gratuites aujourd’hui.",address:"Adresse temporaire",expires:"Temps restant",copyEmail:"Copier l’adresse",copied:"Copié",refresh:"Actualiser",extend:"Ajouter 10 min",destroy:"Détruire",
 inbox:"Boîte de réception",autoRefresh:"Actualisation auto",waiting:"En attente de nouveaux messages…",messages:"messages",code:"Code de vérification",copyCode:"Copier le code",
 batchTitle:"E-mails temporaires en lot",batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"Traitement…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"Tout copier",exportCsv:"Exporter CSV",
 myMailboxes:"Mes boîtes temporaires",myMailboxesLead:"Les boîtes actives restent disponibles jusqu’à expiration. Connecté, vous pouvez revenir plus tard, même depuis un autre appareil.",
 openInbox:"Ouvrir",hasMail:"{count} messages",waitingShort:"En attente",latest:"Dernier",restore:"Restaurer",restoring:"Restauration…",noActive:"Aucune boîte temporaire active.",
 paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",refreshAll:"Tout actualiser",serviceBusy:"Service en cours de rétablissement. Réessayez bientôt.",
 tooMany:"Trop de requêtes. Réessayez bientôt.",freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",signInRequired:"Connectez-vous pour la génération en lot.",
 paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"Ce lot payé a déjà été généré.",batchSizeInvalid:"Créez 11 à 100 boîtes par lot.",
 batchCreateFailed:"La génération n’a pas abouti. Vous pouvez réessayer ce lot payé.",createFailed:"Impossible de créer une boîte maintenant.",refreshFailed:"Actualisation impossible.",
 extendFailed:"Impossible de prolonger.",paymentFailed:"Impossible d’ouvrir le paiement.",signInForWorkspace:"Connectez-vous pour garder vos boîtes actives dans votre compte et les rouvrir plus tard."
};

const de:Dict={...en,
 title:"Temporäre E-Mail",lead:"Erstelle sofort ein Wegwerf-Postfach für Bestätigungscodes, Registrierungen und Tests. Nach Ablauf wird es automatisch gelöscht.",
 usageHint:"Diese Seite ist dein temporäres Postfach. Adresse kopieren und verwenden – neue Mails und Codes erscheinen hier automatisch.",
 start:"Temporäres Postfach mit einem Klick erstellen.",generate:"Temporäre E-Mail erstellen",generating:"Wird erstellt…",freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",
 freeLeft:"Heute sind noch {count} kostenlose Postfächer verfügbar.",address:"Temporäre E-Mail-Adresse",expires:"Restzeit",copyEmail:"E-Mail kopieren",copied:"Kopiert",refresh:"Aktualisieren",extend:"10 Min. verlängern",destroy:"Löschen",
 inbox:"Posteingang",autoRefresh:"Auto-Aktualisierung",waiting:"Warte auf neue E-Mails…",messages:"Nachrichten",code:"Bestätigungscode",copyCode:"Code kopieren",
 batchTitle:"Temporäre E-Mails im Stapel",batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"Wird verarbeitet…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"Alle kopieren",exportCsv:"CSV exportieren",
 myMailboxes:"Meine temporären Postfächer",myMailboxesLead:"Aktive Postfächer bleiben bis zum Ablauf erhalten. Angemeldet kannst du später auch von einem anderen Gerät zurückkehren.",
 openInbox:"Posteingang öffnen",hasMail:"{count} Nachrichten",waitingShort:"Wartet",latest:"Neueste",restore:"Postfach wiederherstellen",restoring:"Wiederherstellen…",noActive:"Keine aktiven temporären Postfächer.",
 paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",refreshAll:"Alle aktualisieren",serviceBusy:"Dienst wird wiederhergestellt. Bitte gleich erneut versuchen.",
 tooMany:"Zu viele Anfragen. Bitte gleich erneut versuchen.",freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",signInRequired:"Für Stapelerstellung anmelden.",
 paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"Dieser bezahlte Stapel wurde bereits erstellt.",batchSizeInvalid:"11–100 Postfächer pro Stapel.",
 batchCreateFailed:"Erstellung nicht abgeschlossen. Der bezahlte Stapel kann erneut versucht werden.",createFailed:"Postfach kann derzeit nicht erstellt werden.",refreshFailed:"Aktualisierung fehlgeschlagen.",
 extendFailed:"Verlängerung fehlgeschlagen.",paymentFailed:"Zahlung kann derzeit nicht geöffnet werden.",signInForWorkspace:"Melde dich an, um aktive Postfächer im Konto zu behalten und später erneut zu öffnen."
};

const es:Dict={...en,
 title:"Correo temporal",lead:"Crea al instante un buzón desechable para códigos, confirmaciones de registro y pruebas. Se destruye automáticamente al vencer.",
 usageHint:"Esta página es tu buzón temporal. Copia la dirección y úsala; los mensajes y códigos aparecerán aquí automáticamente.",
 start:"Crea un buzón temporal con un clic.",generate:"Crear correo temporal",generating:"Creando…",freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",
 freeLeft:"Quedan {count} buzones gratis hoy.",address:"Dirección temporal",expires:"Tiempo restante",copyEmail:"Copiar correo",copied:"Copiado",refresh:"Actualizar",extend:"Añadir 10 min",destroy:"Destruir",
 inbox:"Bandeja de entrada",autoRefresh:"Actualización automática",waiting:"Esperando mensajes nuevos…",messages:"mensajes",code:"Código de verificación",copyCode:"Copiar código",
 batchTitle:"Correos temporales por lote",batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"Procesando…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"Copiar todos",exportCsv:"Exportar CSV",
 myMailboxes:"Mis buzones temporales",myMailboxesLead:"Los buzones activos permanecen hasta caducar. Con sesión iniciada puedes volver más tarde, incluso desde otro dispositivo.",
 openInbox:"Abrir buzón",hasMail:"{count} mensajes",waitingShort:"Esperando",latest:"Último",restore:"Restaurar buzón",restoring:"Restaurando…",noActive:"No hay buzones temporales activos.",
 paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",refreshAll:"Actualizar todos",serviceBusy:"El servicio se está recuperando. Inténtalo de nuevo en breve.",
 tooMany:"Demasiadas solicitudes. Inténtalo de nuevo en breve.",freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",signInRequired:"Inicia sesión para generar lotes.",
 paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"This batch was already generated. Choose a new quantity to continue.",batchSizeInvalid:"Crea 11–100 buzones por lote.",
 batchCreateFailed:"Generation did not complete. You can retry this batch.",createFailed:"No se puede crear un buzón ahora.",refreshFailed:"No se pudo actualizar.",
 extendFailed:"No se pudo ampliar.",paymentFailed:"No se pudo abrir el pago.",signInForWorkspace:"Inicia sesión para guardar los buzones activos en tu cuenta y volver a abrirlos después."
};

const pt:Dict={...en,
 title:"E-mail temporário",lead:"Crie na hora uma caixa descartável para códigos, confirmações de cadastro e testes. Ela é destruída automaticamente ao expirar.",
 usageHint:"Esta página é sua caixa temporária. Copie o endereço e use; novos e-mails e códigos aparecem aqui automaticamente.",
 start:"Crie uma caixa temporária em um clique.",generate:"Criar e-mail temporário",generating:"Criando…",freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",
 freeLeft:"Restam {count} caixas grátis hoje.",address:"Endereço temporário",expires:"Tempo restante",copyEmail:"Copiar e-mail",copied:"Copiado",refresh:"Atualizar",extend:"Adicionar 10 min",destroy:"Destruir",
 inbox:"Caixa de entrada",autoRefresh:"Atualização automática",waiting:"Aguardando novos e-mails…",messages:"mensagens",code:"Código de verificação",copyCode:"Copiar código",
 batchTitle:"E-mails temporários em lote",batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"Processando…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"Copiar tudo",exportCsv:"Exportar CSV",
 myMailboxes:"Minhas caixas temporárias",myMailboxesLead:"As caixas ativas ficam disponíveis até expirar. Logado, você pode voltar depois, inclusive em outro dispositivo.",
 openInbox:"Abrir caixa",hasMail:"{count} mensagens",waitingShort:"Aguardando",latest:"Mais recente",restore:"Restaurar caixa",restoring:"Restaurando…",noActive:"Nenhuma caixa temporária ativa.",
 paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",refreshAll:"Atualizar tudo",serviceBusy:"O serviço está se recuperando. Tente novamente em breve.",
 tooMany:"Muitas solicitações. Tente novamente em breve.",freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",signInRequired:"Entre para usar geração em lote.",
 paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"This batch was already generated. Choose a new quantity to continue.",batchSizeInvalid:"Crie 11–100 caixas por lote.",
 batchCreateFailed:"Generation did not complete. You can retry this batch.",createFailed:"Não foi possível criar uma caixa agora.",refreshFailed:"Falha ao atualizar.",
 extendFailed:"Não foi possível estender.",paymentFailed:"Não foi possível abrir o pagamento.",signInForWorkspace:"Entre para manter as caixas ativas na sua conta e reabri-las depois."
};

const ar:Dict={...en,
 title:"بريد مؤقت",lead:"أنشئ فوراً صندوق بريد مؤقتاً لاستقبال رموز التحقق ورسائل تأكيد التسجيل والاختبار، ويُحذف تلقائياً عند انتهاء المدة.",
 usageHint:"هذه الصفحة هي صندوق بريدك المؤقت. انسخ العنوان واستخدمه، وستظهر الرسائل الجديدة ورموز التحقق هنا تلقائياً.",
 start:"أنشئ صندوق بريد مؤقتاً بنقرة واحدة.",generate:"إنشاء بريد مؤقت",generating:"جارٍ الإنشاء…",freeDaily:"1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).",
 freeLeft:"تبقى {count} صناديق مجانية اليوم.",address:"عنوان البريد المؤقت",expires:"الوقت المتبقي",copyEmail:"نسخ البريد",copied:"تم النسخ",refresh:"تحديث",extend:"إضافة 10 دقائق",destroy:"إتلاف",
 inbox:"صندوق الوارد",autoRefresh:"تحديث تلقائي",waiting:"بانتظار رسائل جديدة…",messages:"رسائل",code:"رمز التحقق",copyCode:"نسخ الرمز",
 batchTitle:"بريد مؤقت دفعة واحدة",batchLead:"ToolPass: create 11–100 inboxes at once (max 100/day per account), managed in your workspace. No per-batch charge.",working:"جارٍ التنفيذ…",
 generateCount:"Create {count} inboxes",unitPrice:"Included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",copyAll:"نسخ الكل",exportCsv:"تصدير CSV",
 myMailboxes:"صناديق بريدي المؤقتة",myMailboxesLead:"تبقى الصناديق النشطة حتى انتهاء صلاحيتها. بعد تسجيل الدخول يمكنك العودة إليها لاحقاً حتى من جهاز آخر.",
 openInbox:"فتح الوارد",hasMail:"{count} رسائل",waitingShort:"بانتظار البريد",latest:"الأحدث",restore:"استعادة الصندوق",restoring:"جارٍ الاستعادة…",noActive:"لا توجد صناديق بريد مؤقتة نشطة.",
 paidAfterFree:"After today's free inbox, the ToolPass (¥29 / 7 days) covers this and 100+ tools.",refreshAll:"تحديث الكل",serviceBusy:"الخدمة قيد الاستعادة. حاول بعد قليل.",
 tooMany:"طلبات كثيرة جداً. حاول بعد قليل.",freeLimit:"Today's free inbox is used. Get the ToolPass to keep going — it covers 100+ tools.",signInRequired:"سجّل الدخول لاستخدام الإنشاء على دفعات.",
 paidBatchRequired:"Batch creation is included in the ToolPass (¥29 / 7 days, 100+ tools unlimited).",batchAlreadyUsed:"This batch was already generated. Choose a new quantity to continue.",batchSizeInvalid:"يمكن إنشاء 11–100 صندوق في كل دفعة.",
 batchCreateFailed:"Generation did not complete. You can retry this batch.",createFailed:"تعذر إنشاء صندوق بريد الآن.",refreshFailed:"تعذر التحديث.",
 extendFailed:"تعذر تمديد المدة.",paymentFailed:"تعذر فتح الدفع.",signInForWorkspace:"سجّل الدخول للاحتفاظ بالصناديق النشطة في حسابك وإعادة فتحها لاحقاً."
};

const map:Record<LingxiLang,Dict>={zh,en,ja,ko,fr,de,es,pt,ar};

const pausedCopy:Record<LingxiLang,[string,string,string]>={
 zh:['每天免费 1 次（每账户每 IP），管理员每天 10 次。','批量生成暂未开放','批量生成暂未开放，已生成的邮箱不受影响。'],
 en:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 ja:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 ko:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 fr:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 de:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 es:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 pt:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
 ar:['1 free inbox per day (per account & IP); admins 10/day. Beyond that, the ToolPass is better value (¥29 / 7 days).','Batch generation is unavailable','Batch generation is paused for now; existing inboxes are unaffected.'],
};

export function tempMailText(lang:LingxiLang,key:TempMailTextKey,vars:Record<string,string|number>={}){
 if(!TEMP_MAIL_BATCH_SALES_ENABLED){const copy=pausedCopy[lang]||pausedCopy.en;if(key==='freeDaily'||key==='freeLimit')return copy[0];if(key==='batchPaused')return copy[1];if(key==='batchLead'||key==='paidAfterFree'||key==='batchPausedBody')return copy[2];}
 let value=map[lang]?.[key]??en[key];
 for(const [k,v] of Object.entries(vars))value=value.replaceAll(`{${k}}`,String(v));
 return value;
}
