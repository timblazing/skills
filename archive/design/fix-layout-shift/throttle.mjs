#!/usr/bin/env node
// Slow down an open agent-browser page: Slow 4G, cache off, optional CPU slowdown.
// Usage: node throttle.mjs "$(agent-browser --session <s> get cdp-url)" [cpuRate]
// Prints "ready" once applied and holds it until stopped, so run it in the background.
const [url, cpu = "1"] = process.argv.slice(2);
if (!url) { console.error("usage: throttle.mjs <cdp-url> [cpuRate]"); process.exit(1); }
const ws = new WebSocket(url);
let id = 0;
const waiting = new Map();
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  waiting.set(++id, { ok, fail });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  const w = waiting.get(m.id);
  if (!w) return;
  waiting.delete(m.id);
  m.error ? w.fail(new Error(m.error.message)) : w.ok(m.result);
};
ws.onerror = () => { console.error("could not connect to " + url); process.exit(1); };
ws.onclose = () => process.exit(0);
ws.onopen = async () => {
  try {
    const { targetInfos } = await send("Target.getTargets");
    const pages = targetInfos.filter((t) => t.type === "page");
    if (!pages.length) throw new Error("no open page; run agent-browser open about:blank first");
    for (const { targetId } of pages) {
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      await send("Network.enable", {}, sessionId);
      await send("Network.setCacheDisabled", { cacheDisabled: true }, sessionId);
      await send("Network.emulateNetworkConditions", {
        offline: false, latency: 562.5,
        downloadThroughput: (1.6e6 / 8) * 0.9, uploadThroughput: (750e3 / 8) * 0.9,
      }, sessionId);
      await send("Emulation.setCPUThrottlingRate", { rate: Number(cpu) }, sessionId);
    }
    console.log("ready");
  } catch (e) { console.error(e.message); process.exit(1); }
};
