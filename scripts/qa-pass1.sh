#!/bin/bash
# Self-contained QA: boots the dev server (background processes are reaped at
# call boundaries), then drives agent-browser through the key screens.
set -u
cd /home/z/my-project

# 1) Ensure dev server is running (idempotent)
if ! curl -s -o /dev/null http://localhost:3000/; then
  echo "[qa] starting dev server…"
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do
    sleep 1
    curl -s -o /dev/null http://localhost:3000/ && break
  done
fi
curl -s -o /dev/null -w "[qa] server: %{http_code}\n" http://localhost:3000/

B="agent-browser"
$B set viewport 390 844

# ── 1. Splash (fresh browser state) ──────────────────────────────────────────
$B open http://localhost:3000/ >/dev/null
$B storage local clear >/dev/null
$B reload >/dev/null
sleep 3.2
$B screenshot qa/m01-splash.png
echo "[qa] splash done"

# ── 2. Welcome (after splash auto-dismiss + welcome gate) ────────────────────
sleep 2.5
$B screenshot qa/m02-welcome.png
$B get url

# ── 3. Choose Your Role (signup step 1) ──────────────────────────────────────
$B open "http://localhost:3000/#/signup?role=customer" >/dev/null
sleep 1.8
$B screenshot qa/m03-role.png

# ── 4. Home signed-out ───────────────────────────────────────────────────────
$B open "http://localhost:3000/#/" >/dev/null
sleep 1.5
$B screenshot qa/m04-home-signedout.png

# ── 5. Sign in as demo customer (OTP demo hint path) ─────────────────────────
$B open "http://localhost:3000/#/signin" >/dev/null
sleep 1.5
$B screenshot qa/m05-signin.png
