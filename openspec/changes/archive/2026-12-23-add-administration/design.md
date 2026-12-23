# Design

## Context

The scheduler reads the settings at every check, so a saved setting works without a restart. `Tester.Run` waits for the whole test, about 25 seconds. Roles exist, but nothing uses them yet. Ookla's public list returns 20 servers near the caller and accepts a text search by city or provider, but not by number.

## Decisions

### Permissions

- **`policies/administration.go`** holds one ability, `Administer`, that allows administrators. One ability is enough while every action needs the same role.
- **A route group for administrators** checks it in a middleware, inside the group that needs a login, so a new action is refused by default. The shared prop `auth.user.role` only decides what the pages show.
- **The route test grows:** every route that is not `GET`, except the logout, and every route under `/settings` must answer 403 to a viewer.

### Routes and handlers

| Route | Handler |
|---|---|
| `GET /settings` | `handlers/settings.Show` |
| `POST /settings/servers`, `DELETE /settings/servers/{server}` | `handlers/selectedservers` |
| `PUT /settings/schedule` | `handlers/schedule` |
| `PUT /settings/retention` | `handlers/retention` |
| `POST /tests` | `handlers/manualtests` |

One package per resource, as the framework suggests. Each setting has its own form, so an error in one does not lose another.

### Servers

- **`ookla.ServerList`** asks `https://www.speedtest.net/api/js/servers` with the framework's HTTP client, a 5-second limit, and an answer of at most 1 MB. `sponsor` is the name and `name` the location, as in the CLI's results. Entries without a valid number or name are left out. It sits behind a small interface, `Search(ctx, text)`, because it is an external service (ADR 0004, ADR 0010).
- **The nearby list loads as a deferred prop,** so a slow answer does not hold up the page. It is kept in memory for 10 minutes. The search is a query parameter, at most 50 characters.
- **Adding** sends the number and the search text. A server the database knows is selected directly. For any other the handler repeats the search and takes the details from that answer, never from the browser.

### Schedule

- **Validation lives beside `speedtest.Next`** and is used by the form: five fields, no `=`, which would let `CRON_TZ=` override the time zone, and a next time that exists. `Local` and an empty time zone are refused.
- **Intervals** are Off, every 30 minutes, every hour, every 3 hours, every 6 hours, and every day at midnight. Anything else is "Custom" with the expression. They are a list in the browser. The server only knows expressions.
- **The cost** counts the times of the next 30 days, at most 43,200, and multiplies by the average bytes of the last 100 completed tests.

### Retention

- `speedtest.DeleteExpired(ctx)` deletes finished results older than the setting in one statement. The existing tick calls it at most once an hour, and the form after a confirmed change.
- **Confirmation on the server:** without `confirmed_count` the handler answers with the number of results. It saves only if the number to delete is not greater than the one confirmed. A check only in the browser could be skipped.

### Manual tests

- **`Tester.Start`** takes the lock, stores the running result, and hands the measurement to `r.Background`. It returns `ErrBusy` at once when a test is running. `Run` uses the same steps for the scheduler, which waits. The lock is released by whoever measures. On shutdown the framework waits 20 seconds and then cancels, which records an interrupted test.
- **The dashboard polls every 3 seconds while `running`** and every 60 seconds otherwise.

### Sessions

- **The requests of a session are answered one after the other** (`bootstrap/sessionqueue.go`). The framework saves the whole session after every request, so the slow list of Ookla would undo the errors and the confirmation that a faster request left there. While the list loads, at most 5 seconds, other requests of the same person wait.

### Interface

- Settings are the third item of the navigation, for administrators only. The page has three panels in the order servers, schedule, retention.
- New primitives, used by these forms: `TextField` and `Select`, each with a visible label and an error message tied to the field, with 16 px text on a phone. `Button` gains a `danger` tone for the confirmation.
- "Test now" stands in the row below the tiles. The choice of server appears only with two or more selected servers.
- The time zones come from the browser's own list plus `UTC`.

## Risks / Trade-offs

- [The list has no documentation and could change] → Every failure leads to "not available". Known servers and tests keep working.
- [A schedule every minute would use terabytes] → Allowed, with the cost in plain sight.
- [Deleted results cannot be recovered] → Explicit confirmation with the number, and off by default.
