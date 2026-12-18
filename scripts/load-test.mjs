import { createStaticServer } from "./dev-server.mjs";

const CONCURRENCY = 25;
const TOTAL_REQUESTS = 250;

async function runLoadTest() {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const endpoints = [
    "/",
    "/styles/app.min.css",
    "/scripts/main.js",
    "/assets/qr/qr-vcard.svg",
  ];

  const latencies = [];
  let errors = 0;
  let completed = 0;
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = completed++;
      if (idx >= TOTAL_REQUESTS) break;
      const target = endpoints[idx % endpoints.length];
      const t0 = performance.now();
      try {
        const res = await fetch(`${baseUrl}${target}`);
        await res.arrayBuffer();
        if (!res.ok) errors++;
        latencies.push(performance.now() - t0);
      } catch {
        errors++;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const durationMs = performance.now() - startedAt;
  server.close();

  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const rps = (TOTAL_REQUESTS / (durationMs / 1000)).toFixed(1);

  console.log(
    `LOAD TEST SUMMARY: ${TOTAL_REQUESTS} requests (${CONCURRENCY} concurrent) in ${durationMs.toFixed(1)}ms | RPS: ${rps} | p50: ${p50.toFixed(2)}ms | p95: ${p95.toFixed(2)}ms | errors: ${errors}`
  );

  if (errors > 0) {
    process.exit(1);
  }
}

runLoadTest().catch((err) => {
  console.error("Load test failed:", err);
  process.exit(1);
});

