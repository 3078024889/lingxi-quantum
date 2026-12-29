import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("file tool access is claimed BEFORE any paid document normalization",()=>{
 const s=readFileSync(new URL("../components/tools/FileDropzone.tsx",import.meta.url),"utf8");
 const apply=s.slice(s.indexOf("const apply=useCallback("),s.indexOf("const promptKey"));
 const lock=apply.indexOf("pendingRef.current=true");
 const maxFiles=apply.indexOf("distinct.length>maxFiles");
 const localClaim=apply.indexOf("await claimToolStart(toolSlug,localUnits)");
 const officeLoop=apply.indexOf("for(const file of uniqueOfficeFiles)");
 const officeClaim=apply.indexOf("await claimToolStart(toolSlug,1)",officeLoop);
 const normalize=apply.indexOf("await normalizeDocumentFile(file,",officeLoop);
 const receipt=apply.indexOf("documentConversionReceipt(toolSlug,use?.requestId)",normalize);
 assert.ok(officeLoop>0&&officeClaim>officeLoop&&normalize>officeClaim&&receipt>normalize,
  "Each Office conversion must use its own prior account/IP authorization receipt");
 assert.ok(localClaim>lock&&lock>0&&lock<officeClaim,"Concurrent import must be serialized before authorization");
 assert.ok(maxFiles>0&&maxFiles<lock,"Overflowing batches must be rejected without charging");
 assert.match(apply.slice(receipt),/finally\s*\{\s*pendingRef\.current=false/,
  "Rejected or failed work must release the pending lock");
});
