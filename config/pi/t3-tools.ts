// Pi extension, linked into ~/.pi/agent/extensions by install.sh.
// 1. Gives Pi the MCP servers set in T3 Code (Settings > Tools), signed in through T3 Code's own gateway, so Pi
//    needs no server list or sign-ins of its own. T3 Code hands Pi threads the gateway address and a key for that
//    thread; it just doesn't list the servers. Relies on T3 Code's /mcp/up/<name> route, which isn't documented.
//    If T3 Code starts passing servers to Pi itself, delete this half.
// 2. Puts a time limit on every shell command that doesn't set one, and blocks Cloudflare commands.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Left out on purpose: these models work under an orchestrator that has it, and a mistake could take a site down.
const BLOCKED = new Set(["cloudflare"]);

const DEFAULT_SECONDS = 60;
const BUILD_SECONDS = 600;
const MAX_SECONDS = 1800;
// Where a command starts, so searching for "docker" doesn't count as running it.
const START = String.raw`(?:^|[;&|(\n\x60]|\b(?:env|sudo|time|exec|then|do|else|xargs)\s|\s--\s)\s*(?:\w+=\S*\s+)*(?:timeout\s+\S+\s+)?`;
const BUILD = new RegExp(
  START +
    String.raw`(?:(?:pnpm|npm|yarn|bun|npx|vp|cargo|make|docker|xcodebuild|mac-throttle|vitest|jest|playwright|pytest|tsc|eslint|oxlint)\b` +
    String.raw`|node\s+--test\b|go\s+(?:build|test)\b|(?:bash\s+)?\S*(?:gradlew?|deploy\.sh|install\.sh)\b)`,
);
// Catches accidents, not every route: a project's own deploy script can still call these.
const CLOUDFLARE = new RegExp(
  START +
    String.raw`(?:(?:npx|bunx|pnpx|vpx|(?:pnpm|yarn|npm|bun|vp)\s+(?:exec|dlx|x|run))\s+(?:-\S+\s+)*)?(?:pnpm\s+|yarn\s+)?["']?(?:\S*\/)?(?:cf|wrangler|cloudflared)(?:@\S+)?["']?(?=\s|$|[;&|)])` +
    String.raw`|api\.cloudflare\.com|\.config\/cloudflare\/|\.wrangler\/config`,
);

type Transport = {
  type: string;
  url?: string;
  command?: string;
  args?: string[];
  headers?: unknown[];
  env?: unknown[];
};

function readKey(name: string): string | undefined {
  try {
    return readFileSync(join(homedir(), ".pi/agent", `${name}.key`), "utf8").trim() || undefined;
  } catch {
    return undefined;
  }
}

/** "gateway" when T3 Code holds a sign-in for this server, "direct" when it doesn't, undefined when T3 Code can't be reached. */
async function route(url: string, authorization: string): Promise<"gateway" | "direct" | undefined> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        authorization,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "pi-t3-tools", version: "1" },
        },
      }),
      signal: AbortSignal.timeout(5000),
    });
    await response.body?.cancel();
    return response.status === 404 ? "direct" : "gateway";
  } catch {
    return undefined;
  }
}

export default async function (pi: ExtensionAPI) {
  pi.on("tool_call", (event) => {
    if (event.toolName !== "bash") return;
    const input = event.input as { command: string; timeout?: number };
    if (CLOUDFLARE.test(input.command))
      return {
        block: true,
        reason: "Cloudflare is blocked for this model. Don't work around it: report what's needed to the orchestrator or Clay.",
      };
    const fallback = BUILD.test(input.command) ? BUILD_SECONDS : DEFAULT_SECONDS;
    input.timeout = Math.min(input.timeout && input.timeout > 0 ? input.timeout : fallback, MAX_SECONDS);
  });

  const endpoint = process.env.T3_MCP_URL;
  const token = process.env.T3_MCP_BEARER_TOKEN;
  if (!endpoint || !token) return; // Not a T3 Code thread.

  let servers: Record<string, { enabled?: boolean; transport: Transport }> = {};
  try {
    const home = process.env.T3CODE_HOME ?? join(homedir(), ".t3");
    servers = JSON.parse(readFileSync(join(home, "userdata/settings.json"), "utf8")).mcpServers ?? {};
  } catch (error) {
    pi.on("session_start", (_event, ctx) => {
      ctx.ui.notify(`Couldn't read T3 Code's MCP servers: ${(error as Error).message}`, "warning");
    });
    return;
  }

  const authorization = `Bearer ${token}`;
  await Promise.all(
    Object.entries(servers).map(async ([name, { enabled, transport }]) => {
      if (enabled === false || BLOCKED.has(name)) return;
      const exposure = "deferred" as const;
      if (transport.type === "stdio") {
        // Secrets in env stay in T3 Code, so a server that needs them can't start here.
        if (transport.command && !transport.env?.length)
          pi.registerMcpServer(name, { command: transport.command, args: transport.args ?? [], exposure });
        return;
      }
      const url = `${endpoint}/up/${name}`;
      const via = await route(url, authorization);
      if (via === "gateway") pi.registerMcpServer(name, { url, headers: { Authorization: authorization }, exposure });
      else if (via === "direct" && transport.url) {
        // T3 Code keeps secret headers to itself, so an API key comes from ~/.pi/agent/<name>.key (Screenrove).
        const key = transport.headers?.length ? readKey(name) : undefined;
        if (transport.headers?.length && !key) return;
        pi.registerMcpServer(name, {
          url: transport.url,
          ...(key ? { headers: { Authorization: `Bearer ${key}` } } : {}),
          exposure,
        });
      }
    }),
  );
}
