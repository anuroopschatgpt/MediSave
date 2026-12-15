#!/bin/bash
# QA pass 2b: sign in as customer → greeting home → bell popover → offers
set -u
cd /home/z/my-project

if ! curl -s -o /dev/null http://localhost:3000/; then
  setsid nohup bun run dev > /tmp/devserver.log 2>&1 &
  for i in $(seq 1 60); do sleep 1; curl -s -o /dev/null http://localhost:3000/ && break; done
fi
curl -s -o /dev/null -w "[qa] server: %{http_code}\n" http://localhost:3000/

B="agent-browser"
$B set viewport 390 844

$B open "http://localhost:3000/#/signin" >/dev/null
sleep 1.5
$B find label "Email" fill "priya.sharma@example.com"
$B find label "Password" fill "Customer@123"
$B find role button click --name "Sign In"
sleep 3
$B get url
$B screenshot qa/m07-home-greeting.png

# Bell popover
$B find role button click --name "Notifications —*"
sleep 1
$B screenshot qa/m08-notifications.png
# close popover
$B press Escape
sleep 0.5

# Offers view (search?view=offers)
$B open "http://localhost:3000/#/search?view=offers" >/dev/null
sleep 2.5
$B screenshot qa/m09-offers.png
