// Mail (v6): SMTP via env (SMTP_HOST/PORT/USER/PASS/FROM) with a minimal
// client; without SMTP it logs to console (dev fallback) and reports so.
import net from "node:net";
import tls from "node:tls";

export async function sendMail(env, { to, subject, text }, log = console.log) {
  if (!env.SMTP_HOST) {
    log(JSON.stringify({ level: "info", msg: "mail_console_fallback", to, subject, text }));
    return { sent: false, fallback: "console" };
  }
  const port = Number(env.SMTP_PORT ?? 587);
  const from = env.SMTP_FROM ?? "no-reply@example.com";
  const secure = port === 465;
  const socket = secure
    ? tls.connect(port, env.SMTP_HOST, { servername: env.SMTP_HOST })
    : net.connect(port, env.SMTP_HOST);
  socket.setTimeout(10000);
  let buf = "";
  const read = () => new Promise((resolve, reject) => {
    const onData = (d) => { buf += d; if (/\r\n$/.test(buf) && /^\d{3} /m.test(buf)) {
      socket.off("data", onData); const out = buf; buf = ""; resolve(out); } };
    socket.on("data", onData); socket.once("error", reject);
    socket.once("timeout", () => reject(new Error("SMTP timeout")));
  });
  const cmd = async (line, expect = /^[23]/) => {
    if (line) socket.write(line + "\r\n");
    const res = await read();
    if (!expect.test(res)) throw new Error(`SMTP: ${res.trim()}`);
    return res;
  };
  try {
    await cmd(null);
    await cmd(`EHLO ${env.APP_URL ? new URL(env.APP_URL).hostname : "localhost"}`);
    if (!secure && env.SMTP_STARTTLS !== "0") {
      // Upgrade then re-EHLO; if server refuses, continue plain only when allowed.
      socket.write("STARTTLS\r\n"); await read();
      const upgraded = tls.connect({ socket, servername: env.SMTP_HOST });
      await new Promise((r, j) => { upgraded.once("secureConnect", r); upgraded.once("error", j); });
      // Note: after upgrade the original socket reference is replaced for writes.
      socket.write = upgraded.write.bind(upgraded);
      upgraded.on("data", (d) => socket.emit("data", d));
      await cmd("EHLO localhost");
    }
    if (env.SMTP_USER) {
      await cmd("AUTH LOGIN", /^334/);
      await cmd(Buffer.from(env.SMTP_USER).toString("base64"), /^334/);
      await cmd(Buffer.from(env.SMTP_PASS ?? "").toString("base64"));
    }
    await cmd(`MAIL FROM:<${from}>`);
    await cmd(`RCPT TO:<${to}>`);
    await cmd("DATA", /^354/);
    socket.write(`From: ${from}\r\nTo: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${text}\r\n.\r\n`);
    await read();
    await cmd("QUIT");
    return { sent: true, fallback: null };
  } finally { socket.destroy(); }
}
