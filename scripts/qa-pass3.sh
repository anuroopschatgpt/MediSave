#!/bin/bash
# QA pass 3: agency detail, checkout step1 (PAA), booking detail voucher
set -u
cd /home/z/my-project

if ! curl -s -o /dev/null http://localhost:3000/; then
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do sleep 1; curl -s -o /dev/null http://localhost:3000/ && break; done
fi

B="agent-browser"
$B set viewport 390 844

# ── Agency detail (offers tab) ───────────────────────────────────────────────
$B open "http://localhost:3000/#/agency/sunrise-dental-studio" >/dev/null
sleep 2.5
$B screenshot qa/m11-agency.png

# ── Checkout step 1 for a pay-at-agency offer ────────────────────────────────
$B open "http://localhost:3000/#/search?category=dental" >/dev/null
sleep 2
$B snapshot -i -c | grep -i "checkout" | head -4
