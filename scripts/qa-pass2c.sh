#!/bin/bash
# QA pass 2c: notifications popover + offers + agency + checkout
set -u
cd /home/z/my-project

if ! curl -s -o /dev/null http://localhost:3000/; then
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do sleep 1; curl -s -o /dev/null http://localhost:3000/ && break; done
fi

B="agent-browser"
$B set viewport 390 844

$B open "http://localhost:3000/#/" >/dev/null
sleep 2
# Exact aria-label (em dash)
$B find role button click --name "Notifications — 1 unread"
sleep 1.2
$B screenshot qa/m08-notifications.png
$B press Escape
sleep 0.5

# Offers view
$B open "http://localhost:3000/#/search?view=offers" >/dev/null
sleep 2.5
$B screenshot qa/m09-offers.png

# Agencies tab
$B open "http://localhost:3000/#/search?tab=agencies" >/dev/null
sleep 2.2
$B screenshot qa/m10-agencies.png
