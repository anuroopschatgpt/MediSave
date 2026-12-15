#!/bin/bash
# QA pass 5 (final): splash contrast, bookings rows, savings, desktop stage
set -u
cd /home/z/my-project
if ! curl -s -o /dev/null http://localhost:3000/; then
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do sleep 1; curl -s -o /dev/null http://localhost:3000/ && break; done
fi
B="agent-browser"
$B set viewport 390 844

# Splash with fixed tagline contrast
$B open http://localhost:3000/ >/dev/null
$B storage local clear >/dev/null
$B reload >/dev/null
sleep 1.4
$B screenshot qa/m15-splash-final.png
sleep 3

# Bookings rows (PAA % OFF chips)
$B open "http://localhost:3000/#/account/bookings" >/dev/null
sleep 2.5
$B screenshot qa/m16-bookings.png

# Savings page still functional
$B open "http://localhost:3000/#/account/savings" >/dev/null
sleep 2
$B screenshot qa/m17-savings.png

# Desktop phone-stage
$B set viewport 1440 900
$B open "http://localhost:3000/#/" >/dev/null
sleep 3
$B screenshot qa/m18-desktop-stage.png
$B set viewport 390 844
echo "[qa] pass5 done"
