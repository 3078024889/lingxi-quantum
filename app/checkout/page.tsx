"use client";
import MiniPaymentBoundary from "@/components/MiniPaymentBoundary";
import {detectMiniPaymentContext,openMiniWechatTopup} from "@/lib/mini/payment-client";

import { useEffect, useState, useRef, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import LingxiMiniIcon from "@/components/LingxiMiniIcon";
import Bi from "@/components/Bi";
import { getProduct } from "@/lib/plans";
import type {Product} from "@/lib/plans";
import {isMarketProductId} from "@/lib/sasi-marketplace/fees";
import { useLingxiLang } from "@/lib/lingxi-i18n";
import { uiCopy, validForCopy } from "@/lib/ui-copy";
import { createClient } from "@/lib/supabase/client";

// v259：二维码中间加一个小色块+文字，区分"这是哪家的码"——不是去用
// 微信/支付宝的官方图标（那是他们的注册商标，不能拿来用），是用
// 我们自己的文字徽标做视觉区分。徽标控制在二维码宽度的18%左右，
// 二维码本身用的是M级纠错（能容忍最多15%左右的图案遮挡仍可扫描），
// 加这么大一块徽标不会导致扫不出来。
async function addCenterBadge(qrDataUrl: string, label: string, bg: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(qrDataUrl); return; }
      ctx.drawImage(img, 0, 0);
      const badgeSize = img.width * 0.2;
      const cx = img.width / 2;
      const cy = img.height / 2;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(cx - badgeSize / 2 - 6, cy - badgeSize / 2 - 6, badgeSize + 12, badgeSize + 12, 8);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(cx - badgeSize / 2, cy - badgeSize / 2, badgeSize, badgeSize, 6);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.floor(badgeSize * 0.32)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, cx, cy + 1);
      resolve(canvas.toDataURL());
    };
    img.onerror = () => resolve(qrDataUrl);
    img.src = qrDataUrl;
  });
}

// v260：把天数换成人话——"365天"不如直接说"一年"，"30天"不如说
// "一个月"，付款前一眼就能看懂到期是多久，不用自己心算。


// 支付前先展示商品、金额、账号与支付方式；只有用户主动提交支付后才创建
// 网关订单，避免用户只浏览确认页就留下无意义的 pending 订单。
type PayStatus = "loading" | "review" | "waiting" | "success" | "error";
type PaymentMethod = "wechat" | "alipay";

function CheckoutInner() {
  const params = useSearchParams() ?? new URLSearchParams();
  const router = useRouter();
  const { lang } = useLingxiLang();
  const langEn = lang !== "zh";
  const t = (zh: string, en: string) => uiCopy(lang, zh, en);

  const productId = params.get("productId") ?? "";
  const submissionId = params.get("submissionId") ?? undefined;
  const contentName = params.get("name") ?? "";
  const redirectParam=params.get("redirect")??"/account/orders";
  // Local-only post-checkout navigation (defends against malicious redirect parameters).
  const redirectTo=redirectParam.startsWith("/")&&!redirectParam.startsWith("//")&&!redirectParam.includes("\\")&&redirectParam.length<=512?redirectParam:"/account/orders";
  const [remoteMarketProduct,setRemoteMarketProduct]=useState<Product|null>(null);
  const [marketProductLoading,setMarketProductLoading]=useState(isMarketProductId(productId));
  const [marketProductCanBuy,setMarketProductCanBuy]=useState(false);
  const product = getProduct(productId) || remoteMarketProduct;
  useEffect(()=>{
    if(!isMarketProductId(productId)){setRemoteMarketProduct(null);setMarketProductLoading(false);setMarketProductCanBuy(false);return;}
    let active=true;setMarketProductLoading(true);setMarketProductCanBuy(false);
    fetch("/api/sasi/marketplace/product?id="+encodeURIComponent(productId),{cache:"no-store"})
      .then(r=>r.ok?r.json():null)
      .then(x=>{
        if(!active)return;
        setRemoteMarketProduct(x?.product||null);
        setMarketProductCanBuy(x?.availableCny===true||x?.available===true);
      }).catch(()=>{if(active)setRemoteMarketProduct(null)})
      .finally(()=>{if(active)setMarketProductLoading(false)});
    return()=>{active=false};
  },[productId]);

  const [status, setStatus] = useState<PayStatus>("loading");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [error, setError] = useState("");
  const [checkingNow, setCheckingNow] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(params.get("method")==="alipay"?"alipay":"wechat");
  const [alipayAvailable, setAlipayAvailable] = useState(false);
  const [wechatAvailable, setWechatAvailable] = useState(false);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [refreshingProviders, setRefreshingProviders] = useState(false);
  const [softwareAvailable,setSoftwareAvailable]=useState(false);
  useEffect(()=>{
    if(product?.group!=="software")return;
    let alive=true;
    fetch("/api/sasi/software/catalog",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(v=>{
      if(alive)setSoftwareAvailable(v?.products?.[product.id]?.availableCny===true);
    }).catch(()=>{});
    return()=>{alive=false};
  },[product?.id,product?.group]);
const orderIdRef = useRef<string | null>(null);
  const codeUrlRef = useRef<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(false);
  const startedRef = useRef(false);

  function selectPaymentMethod(next:PaymentMethod){
    if(next===paymentMethod||status==="loading"||status==="success"||checkingNow)return;
    if(pollRef.current){clearInterval(pollRef.current);pollRef.current=null;}
    setPaymentMethod(next);
    setQrDataUrl("");
    setError("");
    setStatus("review");
    // Keep the existing WeChat order and its prepay data for a switch back.
    // Choosing Alipay creates its own order only after the next explicit submit.
  }

  // v262：微信内置浏览器场景——微信自己不允许在自己的浏览器里弹二维码
  // 让用户"自己扫自己"，这条路径必须走JSAPI（直接在当前页面里唤起
  // 微信原生收银台），不是Native扫码。isWechatBrowser只在浏览器端判断
  // （navigator只在客户端存在），SSR阶段先当作false，不影响首屏渲染。
  const isWechatBrowser =
    typeof navigator !== "undefined" && /MicroMessenger/i.test(navigator.userAgent);
  // 微信网页授权只使用已经备案、配置好的唯一主域。分享链接可能来自
  // .com、www.cn 或 www.com；不能把当前 host 原样交给 OAuth，否则
  // Cookie、授权 state 与回跳地址会分裂。客户端也做一次主域归一化，
  // 作为 CDN / 中间件缓存尚未更新时的第二道保护。
  const currentHostname = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
  const isWechatCanonicalDomain = currentHostname === "lingxifield.cn";
  const cnSwitchUrl = typeof window !== "undefined" ? (() => {
    const canonical = new URL(window.location.href);
    canonical.protocol = "https:";
    canonical.hostname = "lingxifield.cn";
    canonical.port = "";
    return canonical.toString();
  })() : "";
  const jsapiParamsRef = useRef<{
    appId: string; timeStamp: string; nonceStr: string; package: string; signType: "RSA"; paySign: string;
  } | null>(null);
  const wechatCode = params.get("code") ?? undefined;
  const wechatState = params.get("state") ?? undefined;

  function invokeWeixinPay(
    jsapi: { appId: string; timeStamp: string; nonceStr: string; package: string; signType: string; paySign: string },
    onOk: () => void,
    onFail: (msg: string) => void
  ) {
    const w = window as unknown as {
      WeixinJSBridge?: { invoke: (event: string, params: unknown, cb: (res: { err_msg: string }) => void) => void };
    };
    const run = () => {
      w.WeixinJSBridge!.invoke("getBrandWCPayRequest", jsapi, (res) => {
        if (res.err_msg === "get_brand_wcpay_request:ok") onOk();
        else if (res.err_msg === "get_brand_wcpay_request:cancel") onFail(t("已取消支付", "Payment canceled"));
        else onFail(res.err_msg || t("支付调起失败", "Failed to open WeChat Pay"));
      });
    };
    if (typeof w.WeixinJSBridge === "undefined") {
      document.addEventListener("WeixinJSBridgeReady", run, false);
    } else {
      run();
    }
  }

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setBuyerEmail(data.user?.email ?? "");
    });
  }, []);

  // One authoritative runtime capability endpoint: avoid racing a second
  // Alipay status fetch against the channel selection and disabling a ready method.
  const refreshProviders = useCallback(async () => {
    setRefreshingProviders(true);
    try {
      const response = await fetch("/api/pay/providers", {
        cache: "no-store", credentials: "same-origin",
      });
      if (!response.ok) throw new Error("PAYMENT_PROVIDER_STATUS_UNAVAILABLE");
      const channels = await response.json() as {wechat?: boolean; alipay?: boolean};
      const wx = channels.wechat === true;
      const ali = channels.alipay === true;
      setWechatAvailable(wx);
      setAlipayAvailable(ali);
      setPaymentMethod(current =>
        (current === "wechat" && wx) || (current === "alipay" && ali)
          ? current : wx ? "wechat" : ali ? "alipay" : "wechat"
      );
      if (wx || ali) setError("");
    } catch {
      // Never show an unverified payment method as enabled.
      setWechatAvailable(false);
      setAlipayAvailable(false);
    } finally {
      setProvidersLoaded(true);
      setRefreshingProviders(false);
    }
  }, []);

  useEffect(() => { void refreshProviders(); }, [refreshProviders]);

  const checkPaidOnce = async (manual = false) => {
    if (!orderIdRef.current || doneRef.current) return;
    if (manual) setCheckingNow(true);
    try {
      const qRes = await fetch(`/api/pay/wechat/query?orderId=${orderIdRef.current}`);
      const qData = await qRes.json();
      if (qData.paid && !doneRef.current) {
        doneRef.current = true;
        if (pollRef.current) clearInterval(pollRef.current);
        setStatus("success");
        setTimeout(() => { router.push(redirectTo); }, 1800);
      } else if (qData.unlockError) {
        setError(`支付已确认到账，但结果处理时出现问题：${qData.unlockError}。请稍后在「账户 → 订单与使用记录」里重试，不用重新付款。`);
      } else if (manual) {
        setError("");
      }
    } catch {
      // 单次查询失败不用管，下一次再试就行。
    } finally {
      if (manual) setCheckingNow(false);
    }
  };

  const checkPaidOnceRef=useRef(checkPaidOnce);checkPaidOnceRef.current=checkPaidOnce;
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") checkPaidOnceRef.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // 用户主动选择微信并提交后，再创建微信网关订单。
  const createOrder = async (): Promise<boolean> => {
    setStatus("loading");
    setError("");

    // 微信内置浏览器 + 还没拿到code —— 先去做静默网页授权换code，
    // 换完微信会自动跳回这个页面（原有的productId等query会保留），
    // 到时候wechatCode就会有值，会走下面的JSAPI分支，不会再走这里。
    // 所有微信内入口先统一到备案主域；参数完整保留，用户不再遇到
    // "不允许的授权回跳地址"，OAuth 与登录 Cookie 也始终保持同源。
    if (isWechatBrowser && !isWechatCanonicalDomain) {
      window.location.replace(cnSwitchUrl);
      return false;
    }

    if (isWechatBrowser && !wechatCode && isWechatCanonicalDomain) {
      try {
        const redirectUri = window.location.href.split("#")[0];
        const res = await fetch(`/api/pay/wechat/oauth-url?redirectUri=${encodeURIComponent(redirectUri)}`);
        const data = await res.json();
        if (!res.ok || !data.url) {
          setStatus("error");
          setError((data.error || "微信网页授权初始化失败"));
          return false;
        }
        window.location.href = data.url;
        return false; // 页面即将跳转，不用再往下走
      } catch {
        setStatus("error");
        setError(t("连接场域时出错，请稍后再试。", "Error connecting to the field — please try again."));
        return false;
      }
    }

    try {
      const res = await fetch("/api/pay/wechat/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, submissionId, ...(wechatCode ? { code: wechatCode, state: wechatState } : {}) }),
      });
      const rawText = await res.text();
      let data: {
        codeUrl?: string;
        orderId?: string;
        error?: string;
        detail?: string;
        jsapi?: { appId: string; timeStamp: string; nonceStr: string; package: string; signType: "RSA"; paySign: string };
      };
      try {
        data = JSON.parse(rawText);
      } catch {
        setStatus("error");
        setError(`场域连接超时或服务暂时不可用，请稍后再试。（状态码 ${res.status}）`);
        return false;
      }
      if (!res.ok || !data.orderId || (!data.codeUrl && !data.jsapi)) {
        // 微信的code是一次性的——如果是重试导致的失败（用户点了"重试"，
        // 但code已经在第一次请求里用掉了），不要停在一个用户看不懂的
        // 报错上，直接把code从地址栏摘掉、重新走一次静默授权，对用户
        // 来说感觉不到中间这一步，只是稍微多等一下。
        // v267修复严重bug：这里原来只要"在微信里 && 有code"就无条件
        // 重新走一次授权，一旦下单本身持续失败（比如环境变量还没生效、
        // 商户配置有问题），就会变成 授权→失败→再授权→再失败 的死循环，
        // 用户看到的就是页面卡在"正在生成场域订单……"一直刷新、永远
        // 不出结果，而且完全看不到真正的报错原因。现在只允许自愈一次：
        // 地址栏里带上 lxretry 标记，第二次进来就不再重定向，直接把
        // 真实报错显示出来。
        const alreadyRetried = params.get("lxretry") === "1";
        if (isWechatBrowser && wechatCode && !alreadyRetried) {
          const clean = new URL(window.location.href);
          clean.searchParams.delete("code");
          clean.searchParams.delete("state");
          clean.searchParams.set("lxretry", "1");
          try {
            const redirectUri = clean.toString();
            const r2 = await fetch(`/api/pay/wechat/oauth-url?redirectUri=${encodeURIComponent(redirectUri)}`);
            const d2 = await r2.json();
            if (r2.ok && d2.url) { window.location.href = d2.url; return false; }
          } catch { /* 掉到下面正常报错分支 */ }
        }
        setStatus("error");
        setError(data.error==="SELF_PURCHASE_NOT_ALLOWED"
          ?t("你正在使用商品的卖家账户，不能购买自己的商品。","You are signed in as this product's seller and cannot buy your own product.")
          :(data.error || "创建订单失败") + (data.detail ? ` (${data.detail})` : ""));
        return false;
      }
      orderIdRef.current = data.orderId;
      if (data.jsapi) jsapiParamsRef.current = data.jsapi;
      if (data.codeUrl) codeUrlRef.current = data.codeUrl;
      setStatus("review");
      return true;
    } catch {
      setStatus("error");
      setError(t("连接场域时出错，请稍后再试。", "Error connecting to the field — please try again."));
      return false;
    }
  };

  const createAlipayOrder = async () => {
    setStatus("loading");
    setError("");
    try {
      const res = await fetch("/api/pay/alipay/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, submissionId, returnPath: redirectTo }),
      });
      const data = await res.json() as { url?: string; orderId?: string; error?: string };
      if (!res.ok || !data.url || !data.orderId) {
        setStatus("error");
        setError(data.error==="SELF_PURCHASE_NOT_ALLOWED"
          ?t("你正在使用商品的卖家账户，不能购买自己的商品。","You are signed in as this product's seller and cannot buy your own product.")
          :data.error || t("支付宝订单创建失败", "Could not create the Alipay order"));
        return;
      }
      orderIdRef.current = data.orderId;
      window.location.assign(data.url);
    } catch {
      setStatus("error");
      setError(t("连接支付宝时出错，请稍后再试。", "Could not connect to Alipay — please try again."));
    }
  };

  // 第二步：用户点"立即支付"。微信内置浏览器场景走JSAPI——直接唤起
  // 微信原生收银台，不展示二维码（微信不允许在自己的浏览器里弹码给
  // 自己扫）；其它场景保持原来的Native扫码。
  const payNow = async () => {
    if(paymentMethod==="wechat"&&product?.group==="production"&&await detectMiniPaymentContext()){
      const opened=await openMiniWechatTopup(product.priceRmb);
      if(!opened)setError(t("暂时无法打开微信付款，请返回余额页面重试。","Could not open WeChat payment. Please return to your wallet and try again."));
      return;
    }
    if(product?.group==="market"&&!marketProductCanBuy){
      setError(t("该商品暂未开售，请稍后再来。","This listing is not yet approved for payment and delivery."));return;
    }
    if(product?.group==="software"&&!softwareAvailable){setError(t("这款软件暂未开售。","Software delivery and payment are not yet approved."));return;}
    if (!providersLoaded || (paymentMethod==="wechat"&&!wechatAvailable) || (paymentMethod==="alipay"&&!alipayAvailable)){
      setError(t("所选支付渠道尚未开放，请返回查看可用支付方式。","This payment provider is not yet available."));
      return;
    }
    if (paymentMethod === "alipay") {
      await createAlipayOrder();
      return;
    }
    if (!codeUrlRef.current && !jsapiParamsRef.current) {
      const created = await createOrder();
      if (!created) return;
    }
    if (jsapiParamsRef.current) {
      setStatus("waiting");
      invokeWeixinPay(
        jsapiParamsRef.current,
        () => {
          checkPaidOnce();
          pollRef.current = setInterval(() => { checkPaidOnce(); }, 3000);
        },
        (msg) => { setStatus("review"); setError(msg); }
      );
      return;
    }
    if (!codeUrlRef.current) return;
    setStatus("waiting");
    const rawDataUrl = await QRCode.toDataURL(codeUrlRef.current, { width: 600, margin: 4, errorCorrectionLevel: "M" });
    const dataUrl = await addCenterBadge(rawDataUrl, "微信", "#07C160");
    setQrDataUrl(dataUrl);
    pollRef.current = setInterval(() => { checkPaidOnce(); }, 3000);
  };

  useEffect(() => {
    if (!product || startedRef.current) return;
    startedRef.current = true;
    // V49R1: checkout now sells only SASI balance top-ups. The legacy
    // membership/unlock pre-check is removed; balance is consumable credit.
    setStatus("review");
  }, [product]);

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  if (!product) {
    if(marketProductLoading)return <p role="status" style={{padding:40,textAlign:"center"}}>{t("正在查询商品与购买权限…","Checking product availability…")}</p>;
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="text-[var(--lx-muted)]"><Bi zh="找不到这个产品，请返回重试。" en="Product not found — please go back and try again." /></p>
        <Link href="/account/orders" className="mt-4 inline-block text-[var(--lx-ink)] hover:text-[var(--lx-ink)]">
          <Bi zh="← 返回订单与使用记录" en="← Back to orders" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-16 lx-checkout-page">
      <h1 className="font-display text-2xl font-light text-[var(--lx-ink)]">
        <Bi zh="确认付款" en="Confirm payment" />
      </h1>
      <p className="mt-1 text-xs text-[var(--lx-faint)]">
        <Bi zh="请确认软件服务、交付内容与金额，无误后再提交支付" en="Confirm the software service, deliverable and amount before payment" />
      </p>

      {status === "loading" && (
        // v274：等待态也要有框。之前这里是一段裸文字浮在极光背景上，
        // 跟前后都有玻璃面板的页面割裂，看起来像页面坏了。
        <div className="lx11-legacy-panel mt-10 p-8 text-center">
          <p className="text-sm text-[var(--lx-faint)]"><Bi zh="正在确认访问权限……" en="Confirming your access…" /></p>
        </div>
      )}

      {(status === "review" || status === "waiting") && (
        <>
          {/* 场域订单卡——信息密度参照淘宝/天猫订单确认页（缩略图+
              标题+价格+买家信息+提交这几块一次性摆清楚，不用来回滑动
              才能看全），但措词全部换成灵犀场自己的语言："买家信息"
              换成"连接账号"，"数量"这种电商概念直接去掉（这里从来不是
              "买几件"，是"开启一次"），玻璃面板视觉延续全站风格，
              不套用淘宝的白底样式。 */}
          <div className="mt-6 overflow-hidden rounded-sm border border-[var(--lx-line)] bg-[var(--lx-panel)]/80 backdrop-blur-sm lx-checkout-card">
            <div className="flex items-center justify-between border-b border-[var(--lx-line)] bg-white/[0.03] px-5 py-3">
              <p className="text-[11px] uppercase tracking-widest2 text-[var(--lx-faint)]">
                <Bi zh="订单" en="Order" /> {orderIdRef.current ?? uiCopy(lang, "提交支付后生成", "Created on payment")}
              </p>
              <p className="text-[11px] uppercase tracking-widest2 text-[var(--lx-ink)]">
                <Bi zh="待支付" en="Pending" />
              </p>
            </div>

            <div className="flex items-start gap-4 px-5 py-4">
              <LingxiMiniIcon name="wallet" size="card"/>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg text-[var(--lx-ink)]"><Bi zh={product.name} en={product.nameEn} /></p>
                {submissionId && (
                  <p className="mt-1 truncate text-xs text-[var(--lx-muted)]">
                    <Bi zh="对应内容" en="Linked to" />：{contentName || `#${submissionId.slice(0, 8)}`}
                  </p>
                )}
                {product.type === "subscription" && product.days && (
                  <p className="mt-1 text-xs text-[var(--lx-ink)]/80">
                    {validForCopy(lang, product.days)}
                  </p>
                )}
                <p className="mt-1 text-xs text-[var(--lx-ink)]">
                  <Bi
                    zh="充值余额长期保留，仅在你主动使用 SASI 时扣除"
                    en="Top-up balance remains available and is deducted only when you use SASI"
                  />
                </p>
              </div>
              <p className="shrink-0 font-display text-2xl text-[var(--lx-ink)]">¥{product.priceRmb}</p>
            </div>

            {/* 权益说明——product.note本来就是"这次交换具体包含什么"的
                描述，这里单独用一个小标题把它摆出来，让它在付款前就是
                看得见的承诺，不是买完才知道。 */}
            <div className="border-t border-[var(--lx-line)] px-5 py-3">
              <p className="text-xs uppercase tracking-widest2 text-[var(--lx-faint)]">
                <Bi zh="本次数字服务包含" en="This Digital Service Includes" />
              </p>
              <p className="mt-1.5 text-xs leading-6 text-[var(--lx-muted)]">
                <Bi zh={product.note} en={product.noteEn} />
              </p>
            </div>

            {buyerEmail && (
              <div className="border-t border-[var(--lx-line)] px-5 py-3">
                <p className="text-xs text-[var(--lx-muted)]">
                  <Bi zh="付款账户" en="Payment account" />：{buyerEmail}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[var(--lx-line)] bg-white/[0.03] px-5 py-3">
              <p className="text-xs text-[var(--lx-muted)]"><Bi zh="应付总额" en="Total Due" /></p>
              <p className="font-display text-xl text-[var(--lx-ink)]">¥{product.priceRmb}</p>
            </div>
            {paymentMethod === "alipay" && (
              <div className="mt-3 border border-[#1677ff]/25 bg-[#1677ff]/10 px-4 py-3 text-xs leading-6 text-[var(--lx-muted)]">
                <Bi zh="建议在手机浏览器打开本页并使用支付宝，跳转与回到报告的体验更顺畅；电脑端也可继续使用支付宝网页收银台。" en="For the smoothest redirect and return experience, open this page in a mobile browser and use Alipay. Desktop Alipay checkout remains available." />
              </div>
            )}
          </div>

          {/* 支付方式选择 */}
          <div className="mt-6">
            <p className="text-xs uppercase tracking-widest2 text-[var(--lx-muted)]"><Bi zh="支付方式" en="Payment Method" /></p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {if(wechatAvailable)selectPaymentMethod("wechat")}}
                disabled={!wechatAvailable}
                aria-pressed={paymentMethod === "wechat"}
                className={`rounded-sm border p-4 text-center transition ${!wechatAvailable?"cursor-not-allowed opacity-60":paymentMethod === "wechat" ? "border-[var(--lx-line-strong)] bg-[var(--lx-soft)] text-[var(--lx-ink)]" : "border-[var(--lx-line)] text-[var(--lx-muted)] hover:border-white/25"}`}
              >
                <p className="font-display text-sm">{wechatAvailable&&paymentMethod === "wechat" ? "✓ " : ""}{uiCopy(lang, "微信支付", "WeChat Pay")}</p>
                {!wechatAvailable&&<p className="mt-1 text-[10px]">{uiCopy(lang,"暂未开放","Not yet available")}</p>}
              </button>
              <button
                type="button"
                onClick={() => { if (alipayAvailable) selectPaymentMethod("alipay"); }}
                disabled={!alipayAvailable}
                aria-pressed={paymentMethod === "alipay"}
                className={`rounded-sm border p-4 text-center transition ${paymentMethod === "alipay" ? "border-[#1677ff] bg-[#1677ff]/10 text-[#6ca7ff]" : alipayAvailable ? "border-[var(--lx-line)] text-[var(--lx-muted)] hover:border-white/25" : "cursor-not-allowed border-[var(--lx-line)] text-[var(--lx-faint)] opacity-60"}`}
              >
                <p className="font-display text-sm">{paymentMethod === "alipay" ? "✓ " : ""}{uiCopy(lang, "支付宝", "Alipay")}</p>
                <p className="mt-1 text-[10px] uppercase tracking-widest2">
                  {alipayAvailable ? uiCopy(lang, "网页安全收银台", "Secure web checkout") : uiCopy(lang, "审核完成后开放", "Pending approval")}
                </p>
              </button>
            </div>
          </div>

          {providersLoaded&&!wechatAvailable&&!alipayAvailable&&<div role="status" style={{padding:"14px 16px",border:"1px solid var(--lx-line)",borderRadius:12,marginTop:18,fontSize:13,lineHeight:1.8}}>
            <p>{isWechatCanonicalDomain
              ? t("当前国内站微信与支付宝渠道均未启用，因此不会创建收费订单，也不会扣款。可以重新检测支付状态，或前往余额与订单页面。","Both WeChat Pay and Alipay are currently unavailable in China. No charge or order will be created. Refresh the channel status or view your balance and orders.")
              : t("当前站点尚无已启用的支付渠道，不会自动创建收费订单。国内站可能提供不同的支付方式。","No payment provider is enabled on this site. No charge or order will be created. China may offer different payment methods.")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => void refreshProviders()} disabled={refreshingProviders} className="font-semibold text-[var(--lx-ink)] underline underline-offset-4 disabled:opacity-50">
                {refreshingProviders?t("正在检测…","Checking…"):t("重新检测支付渠道","Refresh payment channels")}
              </button>
              <Link href="/ai-wallet" className="font-semibold text-[var(--lx-ink)] underline underline-offset-4">{t("查看余额","View balance")}</Link>
              {!isWechatCanonicalDomain&&<a href={cnSwitchUrl} className="font-semibold underline underline-offset-4">{t("前往国内站","Go to China site")}</a>}
            </div>
          </div>}
          {product.group==="market"&&!marketProductCanBuy&&<p role="status" style={{color:"#a45634",marginTop:14,fontSize:13}}>{t("此卖家商品尚未开放支付与交付。","This seller listing is not currently available for purchase.")}</p>}
          {product.group==="software"&&!softwareAvailable&&<p role="status" style={{color:"#a45634",marginTop:14,fontSize:13}}>{t("这款软件正在准备中，开放购买后可在订单中获取文件。","This software is being prepared for sale.")}</p>}
          {status === "review" && (
            <button
              disabled={!providersLoaded || (product.group==="market"&&!marketProductCanBuy) || (product.group==="software"&&!softwareAvailable)}
              onClick={payNow}
              className="mt-8 w-full bg-lattice py-4 font-display text-sm uppercase tracking-widest2 text-[var(--lx-bg)] transition hover:bg-amber"
            >
              {providersLoaded&&!wechatAvailable&&!alipayAvailable
                ? t("支付通道未开放 · 查看原因","Payments unavailable · View reason")
                : `${lang === "zh" ? "立即支付" : lang === "ja" ? "今すぐ支払う" : lang === "ko" ? "지금 결제" : lang === "fr" ? "Payer maintenant" : lang === "de" ? "Jetzt bezahlen" : lang === "es" ? "Pagar ahora" : lang === "pt" ? "Pagar agora" : lang === "ar" ? "ادفع الآن" : "Pay Now"} · ¥${product.priceRmb}`}
            </button>
          )}

          {status === "review" && error && <p role="alert" className="mt-4 text-sm text-rose">{error}</p>}

          {status === "waiting" && jsapiParamsRef.current && (
            <div className="lx11-legacy-panel mt-8 p-6 text-center">
              <p className="text-sm leading-6 text-[var(--lx-ink)]">
                <Bi zh="正在唤起微信支付……如果没有自动弹出，请稍等或返回重试" en="Opening WeChat Pay… if nothing pops up, please wait or try again" />
              </p>
              <button
                onClick={() => checkPaidOnce(true)}
                disabled={checkingNow}
                className="mt-4 w-full border border-[var(--lx-line-strong)] bg-[var(--lx-panel)] py-3 text-xs uppercase tracking-widest2 text-[var(--lx-ink)] transition hover:bg-lattice hover:text-[var(--lx-bg)] disabled:opacity-50"
              >
                {checkingNow ? <Bi zh="正在查询…" en="Checking…" /> : <Bi zh="我已完成支付，帮我确认一下 →" en="I've paid — check now →" />}
              </button>
              {error && <p className="mt-3 text-xs text-rose">{error}</p>}
            </div>
          )}

          {status === "waiting" && paymentMethod === "wechat" && qrDataUrl && !jsapiParamsRef.current && (
            <div className="mt-8 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="微信支付二维码" className="mx-auto h-56 w-56 rounded-sm bg-white p-2" />
              <div className="mx-auto mt-4 max-w-sm rounded-sm border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4">
                <p className="text-sm leading-6 text-[var(--lx-ink)]">
                  <Bi zh="打开微信 · 扫一扫，完成支付后页面会自动跳转" en="Open WeChat and scan — the page will jump automatically once paid" />
                </p>
                {/* v261：之前这里写的"存到相册再扫"，微信支付官方文档
                    明确写了不支持这条路径（为了防止二维码截图被盗用/
                    钓鱼，微信统一关闭了"从相册识别二维码完成支付"这个
                    功能），照着做只会看到微信弹出报错，不是真的能走通
                    的办法。这里换成更准确的说明。 */}
                <p className="mt-2 text-xs leading-6 text-[var(--lx-muted)]">
                  <Bi
                    zh="出于支付安全考虑，微信不支持保存二维码到相册后再扫描付款——如果当前设备不方便直接扫码，可以换一台手机、用它的微信直接扫这张二维码"
                    en="For payment security, WeChat doesn't support scanning a saved QR code from your photo album — if this device isn't convenient for scanning directly, use a different phone's WeChat to scan this code instead"
                  />
                </p>
              </div>
              <button
                onClick={() => checkPaidOnce(true)}
                disabled={checkingNow}
                className="mt-4 w-full border border-[var(--lx-line-strong)] bg-[var(--lx-panel)] py-3 text-xs uppercase tracking-widest2 text-[var(--lx-ink)] transition hover:bg-lattice hover:text-[var(--lx-bg)] disabled:opacity-50"
              >
                {checkingNow ? <Bi zh="正在查询…" en="Checking…" /> : <Bi zh="我已完成支付，帮我确认一下 →" en="I've paid — check now →" />}
              </button>
              {error && <p className="mt-3 text-xs text-rose">{error}</p>}
            </div>
          )}
        </>
      )}

      {status === "success" && (
        <div className="lx11-legacy-panel mt-10 p-8 text-center">
          <p className="font-display text-2xl text-[var(--lx-ink)]">✓</p>
          <p className="mt-3 text-sm text-[var(--lx-ink)]"><Bi zh="支付完成" en="Payment complete" /></p>
          <p className="mt-3 text-xs leading-6 text-[var(--lx-muted)]">
            <Bi zh="正在带你去订单与使用记录……" en="Taking you to your orders…" />
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="mt-10 text-center">
          <p className="text-sm text-rose">{error}</p>
          {!isWechatCanonicalDomain ? (
            <a
              href={cnSwitchUrl}
              className="mt-4 inline-block bg-lattice px-6 py-2 text-xs uppercase tracking-widest2 text-[var(--lx-bg)] transition hover:bg-amber"
            >
              <Bi zh="切换到 lingxifield.cn 继续 →" en="Switch to lingxifield.cn →" />
            </a>
          ) : (
            <button
              onClick={payNow}
              className="mt-4 border border-[var(--lx-line-strong)] px-6 py-2 text-xs uppercase tracking-widest2 text-[var(--lx-ink)] transition hover:border-[var(--lx-line-strong)]"
            >
              <Bi zh="重试" en="Try Again" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <MiniPaymentBoundary>
      <Nav />
      <main className="pt-24">
        <Suspense fallback={<div className="py-24 text-center text-[var(--lx-muted)]">…</div>}>
          <CheckoutInner />
        </Suspense>
      </main>
      <Footer />
    </MiniPaymentBoundary>
  );
}
