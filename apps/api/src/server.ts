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

// Read-only admin snapshot for local Phase 1 testing. Add admin auth before any deployment.
app.get("/v1/admin/snapshot", async () => ({ sandbox: true, ...ajo.snapshot() }));

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
await app.listen({ port, host });
