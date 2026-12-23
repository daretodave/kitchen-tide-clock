# Kitchen Tide Clock
> A big, easy-to-read tide clock for the kitchen that shows how long until high tide, worked out from the last high tide I set.

## What it does
- [x] I can set the time of the last high tide, or tap "High tide is now" when I see it
- [x] A big hand on the dial shows where we are in the tide: high at the top, low at the bottom
- [x] It tells me in words how long until the next high tide, and when the next high and low will be
- [x] I can nudge it a few minutes earlier or later when it drifts from the real tide
- [x] It remembers my setting after I close or reload the page

## I assumed
- One big hand, like a classic tide clock, plus large words underneath, rather than separate hour and minute hands
- A tide repeats every 12 hours 25 minutes (the usual twice-a-day tide); low tide is halfway between highs
- The dial reads clockwise: high at the top, falling on the right, low at the bottom, rising on the left, with hour marks counting away from and back to high
- The water drawn inside the dial rises and falls with the tide, so you can see the level as well as the hand
- "High tide" and "low tide" count as now for 10 minutes either side
- If you enter a time in the future, the clock counts back from it rather than refusing it
- The nudge buttons move the setting by 10 minutes at a time
- A calm sea-blue look that works from across the room, on a phone, and in dark mode
- Your setting is saved only on this device, in this browser

## Not yet
- No real tide tables: the page can't look up your local harbour without the internet, so it is only as accurate as the last high tide you give it
- Doesn't account for spring and neap tides, or places with one tide a day
- No alarm or notification before high tide
