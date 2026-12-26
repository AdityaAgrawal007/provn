// A stand-in for the Northwind Labs server, following docs/api-contract.md. It records each
// request. It runs no checks: a test sets the results it answers with.
import { createServer } from "node:http";

const passed = { status: "passed", detail: "" };

export const RESULTS = {
  repo: passed,
  ownership: passed,
  skills: [
    { skill: "Python", status: "passed", detail: "" },
    { skill: "FastAPI", status: "failed", detail: "No FastAPI route was found." },
    { skill: "SQL", status: "not_checked", detail: "GitHub did not answer." },
  ],
  demo: { status: "not_checked", detail: "No demo address was given." },
  warnings: ["The repository is a fork."],
};

export async function stubServer(port = 0) {
  const stub = { requests: [], results: structuredClone(RESULTS), fail: null };
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    const body = text ? JSON.parse(text) : undefined;
    const { method, url } = request;
    stub.requests.push({ method, url, body });
    // Any origin, so a locally served page can use the stub too.
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, DELETE",
      "Access-Control-Allow-Headers": "Content-Type" };
    if (method === "OPTIONS") return response.writeHead(204, cors).end();
    const reply = (status, data) => {
      response.writeHead(status, { "Content-Type": "application/json", ...cors });
      response.end(JSON.stringify(data));
    };
    if (stub.fail) return reply(stub.fail.status, stub.fail.body);
    if (method === "POST" && url === "/api/code") {
      return reply(200, { codeId: "code-1", code: "provn-abc123", file: "provn-verify.txt",
        expiresAt: new Date(Date.now() + 3600000).toISOString() });
    }
    if (method === "POST" && url === "/api/precheck") return reply(200, { results: stub.results });
    if (method === "POST" && url === "/api/applications") {
      return reply(200, { interviewUrl: `${stub.url}/interview.html#int-token`,
        reviewUrl: `${stub.url}/review.html#rev-token`, manageToken: "manage-token" });
    }
    if (method === "GET" && url === "/api/review/rev-token") return reply(200, { checks: stub.results, flags: [] });
    if (method === "DELETE" && url === "/api/applications/manage-token") return reply(200, { ok: true });
    return reply(404, { error: "There is no such API address." });
  });
  await new Promise((resolve) => server.listen(port, resolve));
  stub.url = `http://127.0.0.1:${server.address().port}`;
  stub.close = () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); });
  return stub;
}
