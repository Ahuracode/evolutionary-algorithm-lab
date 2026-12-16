#!/usr/bin/env node
/** Commercial server (v6): landing + lab + auth/tenants/billing/admin API.
 *  Usage: npm run build && node server.mjs   (PORT, DATABASE_PATH, JWT_SECRET…)
 *  Seed demo: npm run seed   ·   Health: /healthz · Ready: /readyz */
import { createApp } from "./server/app.mjs";
const port = Number(process.env.PORT ?? 8787);
const { server } = createApp(process.env);
server.listen(port, () => {
  console.log(JSON.stringify({ level: "info", msg: "evoopt listening", port,
    landing: `http://localhost:${port}/`, app: `http://localhost:${port}/app`,
    admin: `http://localhost:${port}/admin` }));
});
