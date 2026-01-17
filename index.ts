import { loadConfig, type Config } from "./config";
import { watch } from "fs";


class TinyNgx {
  config!: Config;
  private currentIndex = 0;

  private async init() {
      this.config = await loadConfig("./tinyngx.json");
    watch("./tinyngx.json", async () => {
      this.config = await loadConfig("./tinyngx.json");
    });
  }

  private getClientIp(req: Request) {
    return req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
  }

  private getNextBackend() {
    const alive = this.config.backends.filter((b) => b.alive);
    if (alive.length === 0) throw new Error("No healthy backends");

    const backend = alive[this.currentIndex % alive.length];
    this.currentIndex++;
    return backend;
  }

  private async proxyRequest(req: Request): Promise<Response> {
    const tried = new Set<string>();

    while (tried.size < this.config.backends.length) {
      const backend = this.getNextBackend();
      if (!backend) throw new Error("No backend found");
      if (tried.has(backend.url)) continue;

      tried.add(backend.url);

      try {
        const incoming = new URL(req.url);
        const targetUrl = backend.url + incoming.pathname + incoming.search;

        const headers = new Headers(req.headers);

        // X-Forwarded-For
        const ip = this.getClientIp(req);
        if (ip) {
          const existing = headers.get("x-forwarded-for");
          headers.set("x-forwarded-for", existing ? `${existing}, ${ip}` : ip);
        }

        // X-Forwarded-Proto
        headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));

        // Host MUST be backend host
        headers.set("host", new URL(backend.url).host);

        return await fetch(targetUrl, {
          method: req.method,
          headers,
          body: req.body,
          duplex: "half",
        });
      } catch {
        backend.alive = false; // mark backend dead
      }
    }

    return new Response("All backends down", { status: 502 });
  }

  private run() {
    Bun.serve({
      port: this.config.listen,
      fetch: (req) => this.proxyRequest(req),
    });

    console.log(`🚀 TinyNgx running on port ${this.config.listen}`);
  }

  async start() {
    await this.init();
    this.run();
  }
}

const tinyNgx = new TinyNgx();
await tinyNgx.start();
