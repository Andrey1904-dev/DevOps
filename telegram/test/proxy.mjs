import http from "node:http";
http
  .createServer((req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": "http://127.0.0.1:4191",
      "Access-Control-Allow-Headers":
        "authorization, apikey, x-client-info, content-type, x-supabase-api-version, prefer, accept-profile, content-profile, accept",
      "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
      "Access-Control-Expose-Headers": "content-range",
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors);
      return res.end();
    }
    const match = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/);
    if (!match) {
      res.writeHead(404);
      return res.end();
    }
    const r = http.request(
      {
        hostname: "127.0.0.1",
        port: match[1] === "rest" ? 45672 : 45671,
        path: match[2],
        method: req.method,
        headers: req.headers,
      },
      (out) => {
        for (const h of Object.keys(out.headers))
          if (h.startsWith("access-control-")) delete out.headers[h];
        res.writeHead(out.statusCode, { ...out.headers, ...cors });
        out.pipe(res);
      },
    );
    r.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(r);
  })
  .listen(45670, "127.0.0.1");
