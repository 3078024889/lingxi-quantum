import assert from "node:assert/strict";
import test from "node:test";
import worker from "./index.mjs";

const env = { INGEST_URL: "https://ingest.example.test", INGEST_SECRET: "test-only" };

test("forwards the decoded text and full attachment in a multipart message", async (t) => {
  const attachment = Buffer.from("灵犀场临时邮箱验收\n");
  const raw = [
    "From: Sender <qa@example.test>",
    "To: temp+fixture@example.test",
    "Subject: Mail acceptance 482916",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="acceptance-fixture"',
    "",
    "--acceptance-fixture",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: quoted-printable",
    "",
    "Body code: 482916",
    "--acceptance-fixture",
    'Content-Type: text/plain; name="acceptance.txt"',
    'Content-Disposition: attachment; filename="acceptance.txt"',
    "Content-Transfer-Encoding: base64",
    "",
    attachment.toString("base64"),
    "--acceptance-fixture--",
    "",
  ].join("\r\n");

  const requests = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, env.INGEST_URL);
    assert.equal(options.headers["x-temp-mail-ingest-secret"], env.INGEST_SECRET);
    const body = JSON.parse(options.body);
    assert.equal(body.text.trim(), "Body code: 482916");
    assert.equal(body.subject, "Mail acceptance 482916");
    assert.equal(body.to, "temp+fixture@example.test");
    assert.equal(body.attachments.length, 1);
    assert.equal(body.attachments[0].name, "acceptance.txt");
    assert.deepEqual(Buffer.from(body.attachments[0].data, "base64"), attachment);
    return Response.json({ accepted: true });
  });

  await worker.email({
    raw: new Blob([raw]).stream(),
    rawSize: Buffer.byteLength(raw),
    from: "qa@example.test",
    to: "temp+fixture@example.test",
    setReject(reason) { assert.fail(reason); },
  }, env);
  assert.equal(requests.mock.callCount(), 1);
});
