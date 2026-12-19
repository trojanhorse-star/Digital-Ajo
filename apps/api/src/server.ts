import Fastify from "fastify";
import { AjoService, type GroupConfig } from "../../../packages/core/src/index.js";

const app = Fastify({ logger: true });
const ajo = new AjoService();

app.get("/health", async () => ({ status: "ok", service: "digital-ajo-api", mode: "sandbox" }));

type CreateGroupBody = { config: Omit<GroupConfig, "startDate"> & { startDate: string }; payoutOrder: number[] };

app.post<{ Body: CreateGroupBody }>("/v1/groups", async (request, reply) => {
  try {
    const config: GroupConfig = { ...request.body.config, startDate: new Date(request.body.config.startDate) };
    const group = ajo.createGroup(config, request.body.payoutOrder);
    return reply.code(201).send({ group });
  } catch (error) {
    return reply.code(400).send({ error: error instanceof Error ? error.message : "Invalid group" });
  }
});

app.post<{
  Params: { groupId: string };
  Body: { cycleNumber: number; memberPosition: number; amountKobo: number; idempotencyKey: string };
}>("/v1/groups/:groupId/contributions/mock", async (request, reply) => {
  try {
    const payment = ajo.recordMockContribution({ groupId: request.params.groupId, ...request.body });
    return reply.code(201).send({ payment, sandbox: true });
  } catch (error) {
    return reply.code(400).send({ error: error instanceof Error ? error.message : "Contribution failed" });
  }
});

app.post<{
  Params: { groupId: string };
  Body: { cycleNumber: number };
}>("/v1/groups/:groupId/cycles/close", async (request, reply) => {
  try {
    const outcome = ajo.closeCycle(request.params.groupId, request.body.cycleNumber);
    return reply.send({ outcome, sandbox: true });
  } catch (error) {
    return reply.code(400).send({ error: error instanceof Error ? error.message : "Cycle close failed" });
  }
});

// Read-only sandbox admin view. This is deliberately not exposed as a production admin surface.
app.get("/v1/admin/snapshot", async () => ({ sandbox: true, ...ajo.snapshot() }));

app.get("/admin", async (_request, reply) => reply.type("text/html; charset=utf-8").send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Digital Ajo · Sandbox Admin</title>
  <style>
    :root { color-scheme: light; font-family: Inter, system-ui, sans-serif; background: #f4f7f4; color: #172a20; }
    body { margin: 0; padding: 28px 16px; }
    main { max-width: 900px; margin: auto; }
    header { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
    .mark { width: 48px; height: 48px; border-radius: 14px; background: #0f6b4a; color: #f4ebd0; display:grid; place-items:center; font-size:25px; font-weight:700; }
    h1 { margin: 0; font-size: 23px; } p { color:#64746a; margin:5px 0 0; }
    .notice { background:#fff4d9; border:1px solid #f0d89c; padding:13px 15px; border-radius:12px; margin:18px 0; }
    .stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; }
    .card { background:white; border:1px solid #e1e9e2; border-radius:14px; padding:16px; }
    .value { font-size:28px; font-weight:700; margin-top:8px; }
    pre { background:#14271d; color:#e2f1e6; padding:16px; border-radius:14px; overflow:auto; font-size:12px; line-height:1.5; }
    button { border:0; border-radius:10px; padding:10px 14px; background:#0f6b4a; color:white; font-weight:650; cursor:pointer; }
  </style>
</head>
<body><main>
  <header><div class="mark">₦</div><div><h1>Digital Ajo</h1><p>Sandbox administration</p></div></header>
  <div class="notice"><strong>Sandbox only.</strong> All payments and payouts shown here are simulated. No customer funds are moved.</div>
  <button id="refresh">Refresh snapshot</button>
  <section class="stats" style="margin:16px 0">
    <div class="card">Groups<div class="value" id="groups">—</div></div>
    <div class="card">Mock contributions<div class="value" id="payments">—</div></div>
    <div class="card">Simulated payouts<div class="value" id="payouts">—</div></div>
    <div class="card">Ledger transactions<div class="value" id="ledger">—</div></div>
  </section>
  <h2>Latest sandbox state</h2><pre id="snapshot">Loading…</pre>
</main>
<script>
async function refresh() {
  const target = document.getElementById("snapshot");
  target.textContent = "Loading…";
  try {
    const response = await fetch("/v1/admin/snapshot", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    for (const key of ["groups", "payments", "payouts", "ledger"]) {
      document.getElementById(key).textContent = String(data[key].length);
    }
    target.textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    target.textContent = "Could not load sandbox data: " + String(error);
  }
}
document.getElementById("refresh").addEventListener("click", refresh);
refresh();
</script>
</body></html>`));

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
await app.listen({ port, host });
