import { serve } from "bun";

const port = Number(process.env.PORT || 3001);

serve({
  port,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/health") {
      return new Response("OK", { status: 200 });
    }
    return new Response(
      JSON.stringify(
        {
          headers: Object.fromEntries(req.headers),
          path: url.pathname,
          method: req.method,
          backendPort: port,
        },
        null,
        2
      ),
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  },
});
