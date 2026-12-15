#!/bin/bash
# QA pass 4: bookings list → PAA booking detail voucher
set -u
cd /home/z/my-project
if ! curl -s -o /dev/null http://localhost:3000/; then
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do sleep 1; curl -s -o /dev/null http://localhost:3000/ && break; done
fi
B="agent-browser"
$B set viewport 390 844
$B open "http://localhost:3000/#/account/bookings" >/dev/null
sleep 2.5
$B screenshot qa/m13-bookings.png
$B snapshot -i -c 2>&1 | grep -iE "link|button" | head -12
