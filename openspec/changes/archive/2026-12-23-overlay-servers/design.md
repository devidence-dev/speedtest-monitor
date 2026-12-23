# Design

## Context

`LineChart` receives one list of times shared by all series. With a line per server, each line has times of its own. `tokens.css` already holds the nine tones, checked for separation (at least 16 OKLab points between the tones of a hue, 14 with color blindness) and for contrast.

## Decisions

### Server

- Each point gains `server_id`. The `server` prop and query parameter go away. `servers` entries become `{id, name, location, tests}`, where `tests` counts their recorded tests of any status and any date.

### Browser

- **Tone slots.** The visible servers are a list of three slots, each a server ID or `null`, and the slot is the tone. Turning a server off empties its slot. Turning one on takes the first empty slot. The others never change tone. The default is the three servers with the most tests, placed in order of ID, so that two servers with similar counts do not swap tones between visits.
- **Storage:** the slots under `speedtest.visibleServers`. Invalid content means the default. Unknown servers become `null`; if that leaves nothing of a choice that was not empty, use the default. An empty choice is respected.
- **Series are built per server** in `lib/dashboard.ts`: for each slot and each visible series, one chart line with its own `{x, y}` points. An average is a line with the same `y` at the start of the axis, at each of the server's times, and at the end. `LineChart` then only draws: its `times` and `isAverage` props disappear.
- **Points without a server** belong to no line. They are failures from before a server was chosen, and stay visible in the notice and the history.
- **A single server** uses tone 1 and shows no names.
- **Buttons** reuse `ToggleChip`, which gains `disabled`. Their icon is three short bars, one per hue in the tone of the slot, and grey bars when off. They share the row with the time range.
- **Names:** the server's name, or name and location when two offered servers share a name.
- **Names at the line ends** are drawn by a small Chart.js plugin in the ink color, for solid lines that are not averages, when more than one server is offered. A pure function moves names apart to at least 14 px, inside the chart area. The chart reserves the width of the longest name, at most 110 px, and longer names are cut. Below a chart width of 480 px they are left out.
- **Tooltip** keeps the nearest-moment mode. Its title gains the server, and its rows stay as they are.
- **Series buttons** (Download, Ping, and so on) and the tiles use tone 1, because they stand for the hue.

A chart per server was rejected because the lines have to be compared on one scale. One hue per server was rejected because six latency series would then differ only by dashes.

## Risks / Trade-offs

- [Up to 18 latency lines with everything on] → Only ping is on at first, so one line per server.
- [Lines of similar speed cover each other] → Expected: the speeds are the same. Either can be turned off.
