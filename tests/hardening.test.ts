import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import app from "../src/app";

function startTestServer(): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        reject(new Error("Failed to bind test server"));
        return;
      }
      resolve({
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise<void>((res, rej) =>
            server.close((err) => (err ? rej(err) : res()))
          ),
      });
    });
  });
}

test("helmet headers, x-request-id, and 404 envelope with requestId", async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/tidak-ada`, {
      headers: { "x-request-id": "test-req-123" },
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-request-id"), "test-req-123");

    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.success, false);
    assert.equal(body.code, "NOT_FOUND");
    assert.equal(body.requestId, "test-req-123");
    assert.ok(!JSON.stringify(body).includes("stack"));
  } finally {
    await srv.close();
  }
});

test("401 unauthorized without token includes requestId and no stack trace", async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/me/profile`);
    assert.equal(res.status, 401);
    const reqIdHeader = res.headers.get("x-request-id");
    assert.ok(reqIdHeader && reqIdHeader.length > 0);

    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.success, false);
    assert.equal(body.code, "UNAUTHORIZED");
    assert.equal(body.requestId, reqIdHeader);
    assert.ok(!JSON.stringify(body).includes("stack"));
  } finally {
    await srv.close();
  }
});
