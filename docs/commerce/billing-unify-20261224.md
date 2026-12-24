# 计费统一：取消按次，只走工具包（2026-12-24 产品拍板）

规则：每工具每账户每设备每天免费 1 次（管理员 10 次），超出开通全场工具包
（7 天 29 / 30 天 99 / 90 天 269 / 365 天 899，.cn 人民币、.com 美元同额）。
不再有按次/按页/按单位扣费。钱包余额、历史订单、已付费权益不动。

## 代码行为
- `toolPassCutoverRequested()` 无条件 true：新建单工具报价/补差/定价/支付
  （quote、quote/topup、pricing、pay/create、free-export 新单、food calculate
  旧通道、temp-mail batch 无报价、burn-after-read 无报价）全部 410 引导
  /tools/pass；已付费报价仍可恢复完成。
- 客户端 `TOOL_PASS_ENFORCED` 默认开（env=false 仅紧急回滚前端门控，
  服务端按次通道不重开）。
- 小程序 tool-pay create/balance 新单 410，已付费返回 paid。
- 价格提示/导出弹窗/支付页只引导工具包，九语言。

## 上线前置（缺一不可，否则免费/工具包门控 503）
1. DB 迁移已应用：tool_pass 相关 + 20261127123808（设备额度）+
   20261127130858（管理员每天 10 次）。
2. 环境变量：TOOL_PASS_BACKEND_READY=true、TOOL_PASS_COMMERCE_READY=true、
   LINGXIFIELD_PRIVACY_HASH_SECRET（≥32 字符）。
3. NEXT_PUBLIC_TOOL_PASS_ENFORCED 不要设为 false。
4. 工具包购买走钱包余额（lingxi_purchase_tool_pass）；充值入口保持。
5. 小程序同步：批量邮箱/工具按次商品下架，工具包商品上架后同步更新。

## 防滥用（保留，与计费无关）
access/quote/pay 各路由 rate limit + abuse guard 不变；免费额度按
账户+设备 cookie 计（IP 仅用于限流，不再单独计免费次数）。
