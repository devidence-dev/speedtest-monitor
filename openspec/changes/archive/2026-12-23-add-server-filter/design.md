# Design

## Context

`handlers/dashboard.Show` reads the range from the query and loads the chart points. The range selector is a `SegmentedControl` of links. Results without a selected server may come from any nearby server the Ookla CLI chose, so the list can grow beyond a handful.

## Decisions

- **Query parameter `server`** with the server's ID. Any value that is not the ID of an offered server means all of them.
- **New props:** `servers`, a list of `{id, name, location}` ordered by name, then location, then ID, and `server`, the selected ID or `null`.
- **A native `<select>`,** as the new primitive `Select` (`label`, `value`, `options`, `onChange`), styled with the glass control recipe. A segmented control was rejected because it does not fit many servers or long names. The native control works with a keyboard and on a phone. The label is visible to screen readers only.
- **One pure function builds the dashboard's addresses** from range and server and leaves out the defaults, so `/` stays the address of the default view. The range links and the filter both use it.
- **The change of server is an Inertia visit** that keeps the scroll position and the page state, like the range.
