# appearance Specification

## Purpose
How the interface looks and moves: the theme choice, the glass surfaces, motion, and how controls and names are shown.

## Requirements

### Requirement: Choose a theme

The interface SHALL offer three themes: Auto, Light, and Dark. Auto SHALL follow the device and SHALL be the default. The choice SHALL be saved in the browser and used on every page, including the login and error pages, which show no switch. The switch SHALL be three icon buttons, each with an accessible name, and the current one SHALL be marked.

#### Scenario: First visit

- **WHEN** a person opens the application for the first time on a device set to dark
- **THEN** the interface is dark, and the switch marks Auto

#### Scenario: Choice remembered

- **WHEN** the reader chooses Light and opens the application again later in the same browser
- **THEN** the interface is light, and the switch marks Light

#### Scenario: Invalid saved value

- **WHEN** the saved theme is not one of the three values
- **THEN** the interface follows the device

#### Scenario: Storage unavailable

- **WHEN** the browser does not allow saving the choice
- **THEN** the switch still changes the theme for the current page, and the theme falls back to Auto on the next visit

#### Scenario: Device changes while on Auto

- **WHEN** the device switches between light and dark while the theme is Auto
- **THEN** the interface follows it without a reload

### Requirement: Apply the theme before the first paint

The saved theme SHALL be applied before the page is painted, so that a reader does not see the other theme first.

#### Scenario: Dark choice

- **WHEN** the reader chose Dark and loads a page
- **THEN** the first paint is dark

### Requirement: Redraw charts with the theme

The charts SHALL read their colors again whenever the theme changes, whether the reader changed it or the device did.

#### Scenario: Switch to dark

- **WHEN** the reader switches to Dark while the dashboard shows its charts
- **THEN** the lines, grid, and labels are drawn in the dark colors without a reload

### Requirement: Cross-fade the theme change

When the device does not ask for less motion and the browser supports the View Transition API, a change of theme SHALL cross-fade. Otherwise the theme SHALL change at once.

#### Scenario: Reduced motion

- **WHEN** the device asks for less motion and the reader switches the theme
- **THEN** the theme changes at once, without a fade

### Requirement: Move only with purpose

Motion SHALL show what changed. Page sections SHALL rise and fade in turn when a page opens. The navigation and range thumbs SHALL slide. A headline value SHALL count from its old value to its new one when a test ends. The lines of a chart SHALL be drawn from left to right, one after another, each with a bright tip, on its first show and on a change of range. The axes and the grid SHALL stay still. A line that the reader turns on SHALL be drawn alone.

#### Scenario: Page opens

- **WHEN** the reader opens the dashboard
- **THEN** its sections appear one after another

#### Scenario: Range changed

- **WHEN** the reader selects the week
- **THEN** the lines of both charts are drawn from left to right, each starting shortly after the one before, over axes that do not move

#### Scenario: Line turned on

- **WHEN** the reader turns on a series or a server
- **THEN** its lines are drawn from left to right, and the lines already shown do not change

#### Scenario: Test ends while open

- **WHEN** a test ends while the dashboard is open and the download changes from 1,437 to 1,502 Mbps
- **THEN** the value counts from 1,437 to 1,502 Mbps

### Requirement: Look like glass

Panels, bars, fields, lists and tooltips that open over the page, and buttons SHALL share one glass look: what is behind them shows through, blurred, and their edge catches light along one diagonal. When the device asks for less transparency or more contrast, they SHALL be opaque.

#### Scenario: List over a panel

- **WHEN** the server list opens over the section below it
- **THEN** that section shows through it, blurred, and every text of the list keeps a contrast of at least 4.5:1

#### Scenario: Tooltip over a chart

- **WHEN** the tooltip of a chart stands over its lines
- **THEN** the lines show through it, blurred, and every text of the tooltip keeps a contrast of at least 4.5:1

#### Scenario: Lights behind the glass

- **WHEN** the reader loads a page
- **THEN** soft lights stand at random places behind the panels, different on each load, and every text keeps a contrast of at least 4.5:1 wherever they fall

#### Scenario: Less transparency

- **WHEN** the device asks for less transparency
- **THEN** the list, the fields, the buttons, and the panels are opaque, and no lights are shown

### Requirement: Mark danger without losing the glass

In the light theme, a surface that warns SHALL be clear white glass, with red only in its text, its icon, and its edge, and never a pink fill. The button that deletes data for good SHALL be solid red glass. A button that removes something the reader can add again SHALL be quiet glass with red text, and SHALL turn solid red under the pointer, with keyboard focus, and while pressed.

#### Scenario: Remove a server

- **WHEN** the reader points at "Remove" in the list of servers, or reaches it with the keyboard
- **THEN** that button turns solid red with white text, and the other ones stay quiet

#### Scenario: Confirm a deletion

- **WHEN** the settings ask to confirm that results will be deleted
- **THEN** "Delete and save" is solid red, and in the light theme the notice around it is clear glass

#### Scenario: Readable in both themes

- **WHEN** a danger text or button stands over any part of the background, at rest or under the pointer
- **THEN** its text keeps a contrast of at least 4.5:1

### Requirement: Make signing in and out stand out

"Sign in with Authelia" SHALL look like "Test now". "Sign out" SHALL be a solid button: white with dark text in the dark theme, and blue like "Test now" in the light theme.

#### Scenario: Login page

- **WHEN** a person opens the login page
- **THEN** "Sign in with Authelia" is the blue button in both themes

#### Scenario: Sign out in each theme

- **WHEN** the reader opens the account panel in the dark theme and then changes to the light one
- **THEN** "Sign out" is white with dark text first, and blue with white text after

#### Scenario: Readable sign-out button

- **WHEN** "Sign out" stands over any part of the background, at rest or under the pointer
- **THEN** its text keeps a contrast of at least 4.5:1

### Requirement: Show a test in progress

While a test runs, a line SHALL sweep across the latest test panel and its dot SHALL pulse. Popovers SHALL fade and scale, and server rows and filter chips SHALL enter and leave.

#### Scenario: Test running

- **WHEN** a test runs
- **THEN** a line sweeps across the latest test panel, the dot pulses, and the panel says that a test is running

#### Scenario: Popover opens

- **WHEN** the reader opens the account panel
- **THEN** it fades in and scales up from its button

### Requirement: Do not replay motion on refresh

An automatic refresh SHALL NOT replay the page entrance, the chart reveal, or the count of a value that did not change. Its new data SHALL appear without any reveal.

#### Scenario: Refresh every minute

- **WHEN** the dashboard refreshes with the same range and no new test
- **THEN** no section, chart, or value moves

#### Scenario: Refresh during a test

- **WHEN** the dashboard refreshes every few seconds while a test runs
- **THEN** the line sweep continues without restarting, and the charts do not reveal again

### Requirement: Stop motion when asked

When the device asks for less motion, nothing SHALL be animated: not the entrance, the thumbs, the count, the reveal, the popovers, the rows, the chips, nor the theme fade. Values and themes SHALL change at once, and the status SHALL still be said in text.

#### Scenario: Count with less motion

- **WHEN** the device asks for less motion and a test ends with a new download value
- **THEN** the new value appears at once

#### Scenario: Running test with less motion

- **WHEN** the device asks for less motion and a test runs
- **THEN** the panel says that a test is running, with no sweep and no pulse

### Requirement: Tell what is chosen from what is pointed at

In every list of options, the chosen one SHALL be marked with a check and the accent color, without a filled background. The one under the pointer or the keyboard SHALL have a filled background. Where the browser cannot style its own list, the list of the system is used.

#### Scenario: Pointer on another option

- **WHEN** a list is open, one option is chosen, and the pointer is on another
- **THEN** only the option under the pointer is filled, and only the chosen one has the check

### Requirement: Write provider names calmly

A word of a server name that has four or more letters, all of them capitals, SHALL be shown with only its first letter as a capital. Shorter words SHALL stay as they are. The stored name SHALL NOT change, and searches SHALL ignore case.

#### Scenario: Shouted name

- **WHEN** Ookla calls a server `PUNTONET`
- **THEN** every page shows "Puntonet"

#### Scenario: Acronym and mixed case

- **WHEN** servers are called `CNT EP` and `iPlus`
- **THEN** they are shown as "CNT EP" and "iPlus"
