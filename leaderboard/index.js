import { verify, names } from "./rules.js";
const page = "Leaderboard API";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/index.html")
      return new Response(page, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      });
    if (url.pathname !== "/api/board")
      return new Response("Not found", { status: 404 });
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store",
    };
    const reply = (data, status = 200) =>
      Response.json(data, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { headers });
    let name, rank;
    if (request.method === "POST") {
      if (Number(request.headers.get("content-length")) > 196608)
        return reply({}, 413);
      let payload;
      try {
        payload = await request.json();
      } catch {
        return reply({}, 400);
      }
      if (
        !payload ||
        typeof payload.rider !== "string" ||
        !/^[-a-f0-9]{28,48}$/.test(payload.rider)
      )
        return reply({}, 400);
      let run = verify(payload);
      if (!run || run.score < 4000) return reply({}, 422);
      const id = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(payload.rider),
          ),
        ),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
      name =
        names[parseInt(id.slice(0, 2), 16) % names.length] +
        "-" +
        id.slice(2, 7).toUpperCase();
      await env.DB.prepare(
        "INSERT INTO runs (rider,name,score,seals,updated) VALUES(?,?,?,?,?) ON CONFLICT(rider) DO UPDATE SET score=excluded.score,seals=excluded.seals,updated=excluded.updated WHERE excluded.score<runs.score",
      )
        .bind(id, name, run.score, run.seals, Date.now())
        .run();
      rank = (
        await env.DB.prepare(
          "SELECT COUNT(*)+1 AS place FROM runs WHERE score < (SELECT score FROM runs WHERE rider=?)",
        )
          .bind(id)
          .first()
      ).place;
    } else if (request.method !== "GET") return reply({}, 405);
    const result = await env.DB.prepare(
      "SELECT name,score,seals FROM runs ORDER BY score,updated LIMIT 50",
    ).all();
    const count = (
      await env.DB.prepare("SELECT COUNT(*) AS n FROM runs").first()
    ).n;
    return reply({ rows: result.results, count, name, rank });
  },
};
