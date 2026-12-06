import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(readFileSync(new URL("../lib/fulfill-order.ts", import.meta.url), "utf8"), {
  compilerOptions: {module: ts.ModuleKind.CommonJS},
}).outputText;

function setup(productId, rpcResult) {
  const calls = [];
  const admin = {
    from: () => ({select: () => ({eq: () => ({single: async () => ({data: {product_id: productId}})})})}),
    rpc: async (name, input) => {
      calls.push([name, input.p_order_id]);
      return rpcResult;
    },
  };
  const modules = {
    "@/lib/supabase/admin": {createAdminClient: () => admin},
    "@/lib/plans": {getProduct: () => null},
    "@/lib/tools/commerce/all-tools-pass": {allToolsPassOffer: id => id === "tool_pass_7d"},
    "@/lib/sasi-software/catalog": {softwareOffer: () => null},
    "@/lib/sasi-marketplace/fees": {isMarketProductId: id => id.startsWith("sasi-market:")},
    "@/lib/usd-products": {getUsdBalanceProduct: () => null},
  };
  const exports = {};
  vm.runInNewContext(source, {exports, require: path => modules[path]});
  return {calls, fulfill: exports.fulfillPaidOrder};
}

for (const [productId, expectedRpc] of [
  ["tool_pass_7d", "lingxi_fulfill_paid_tool_pass"],
  ["sasi-market:57bc041c-0c40-495f-b827-3173637ac1b1", "sasi_market_record_verified_sale"],
]) {
  test(`${productId} requires payment verification before granting any entitlement`, async () => {
    const {calls, fulfill} = setup(productId, {data: {ok: true, alreadyPaid: true}});
    const unverified = await fulfill("test-order");
    assert.equal(unverified.ok, false);
    assert.equal(unverified.error, "PROVIDER_PAYMENT_VERIFICATION_REQUIRED");
    assert.equal(calls.length, 0);

    const verifiedRetry = await fulfill("test-order", true);
    assert.equal(verifiedRetry.ok, true);
    assert.equal(verifiedRetry.alreadyPaid, true);
    assert.deepEqual(calls, [[expectedRpc, "test-order"]]);
  });

  test(`${productId} reports a failed grant for a verified payment`, async () => {
    const {calls, fulfill} = setup(productId, {error: {code: "TEST_RPC_FAILURE"}});
    const result = await fulfill("test-order", true);
    assert.equal(result.ok, false);
    assert.ok(result.error);
    assert.deepEqual(calls, [[expectedRpc, "test-order"]]);
  });
}
