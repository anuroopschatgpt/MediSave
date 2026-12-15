#!/bin/bash
# QA pass 2: splash retake, sign in as customer, greeting, notifications,
# search offers (discount-only), agency detail, checkout, voucher.
set -u
cd /home/z/my-project

if ! curl -s -o /dev/null http://localhost:3000/; then
  echo "[qa] starting dev server…"
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do sleep 1; curl -s -o /dev/null http://localhost:3000/ && break; done
fi
curl -s -o /dev/null -w "[qa] server: %{http_code}\n" http://localhost:3000/

B="agent-browser"
$B set viewport 390 844

# ── 1. Splash retake (capture before auto-dismiss) ───────────────────────────
$B open http://localhost:3000/ >/dev/null
$B storage local clear >/dev/null
$B reload >/dev/null
sleep 1.4
$B screenshot qa/m06-splash.png
echo "[qa] splash retaken"
sleep 3

# ── 2. Sign in as demo customer ──────────────────────────────────────────────
$B open "http://localhost:3000/#/signin" >/dev/null
sleep 1.5
$B snapshot -i -c | head -30
