import express from "express";
import { calculateTotal } from "./checkout.ts";

const app = express();
app.use(express.json());

app.get("/", (_req, res) => {
  res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Checkout Demo</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#0A0A0C; color:#F5F5F7; font-family:-apple-system,BlinkMacSystemFont,sans-serif; }
    .card { width:340px; padding:28px; border-radius:14px; background:#121216; border:1px solid #26262C; }
    h1 { margin:0 0 6px; font-size:20px; letter-spacing:-0.02em; }
    p { margin:0 0 20px; color:#8E8E93; font-size:14px; }
    input { width:100%; box-sizing:border-box; padding:11px 12px; border-radius:8px; border:1px solid #2C2C34; background:#0A0A0C; color:#fff; font-size:14px; margin-bottom:14px; }
    button { width:100%; padding:12px; border:0; border-radius:8px; background:#F5F5F7; color:#0A0A0C; font-weight:600; font-size:15px; cursor:pointer; }
    .status { margin-top:16px; padding:12px; border-radius:8px; font-family:ui-monospace,monospace; font-size:13px; display:none; }
    .err { display:block; background:#2A1215; border:1px solid #EF4444; color:#FCA5A5; }
    .ok  { display:block; background:#0F291E; border:1px solid #22C55E; color:#86EFAC; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Pro Plan — $49</h1>
    <p>One-time checkout test</p>
    <input id="code" placeholder="Promo code (optional)" />
    <button onclick="pay()">Pay $49</button>
    <div id="status" class="status"></div>
  </div>
  <script>
    async function pay() {
      const code = document.getElementById('code').value.trim();
      const body = code ? { price: 49, discountCode: code } : { price: 49 };
      const res = await fetch('/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      const el = document.getElementById('status');
      el.className = 'status ' + (res.ok ? 'ok' : 'err');
      el.textContent = res.ok
        ? '200 OK — Charged $' + data.total
        : '500 INTERNAL SERVER ERROR\\n' + data.error;
    }
  </script>
</body>
</html>`);
});

app.post("/checkout", (req, res) => {
  try {
    const total = calculateTotal(req.body.price, req.body.discountCode);
    res.json({ ok: true, total });
  } catch (err: any) {
    // Sends the crash to the separate healer process in the background
    fetch("http://localhost:4001/heal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        route: "POST /checkout",
        payload: req.body,
        stack: err?.stack || String(err),
      }),
    }).catch(() => {});

    res.status(500).json({ error: err?.message || "Unknown crash" });
  }
});

app.listen(3000, () => console.log("App running → http://localhost:3000"));
