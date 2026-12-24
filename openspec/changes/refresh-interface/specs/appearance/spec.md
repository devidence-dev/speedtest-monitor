# Spec Delta

## ADDED Requirements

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

Motion SHALL show what changed. Page sections SHALL rise and fade in turn when a page opens. The navigation and range thumbs SHALL slide. A headline value SHALL count from its old value to its new one when a test ends. Charts SHALL reveal from left to right on their first show and on a change of range.

#### Scenario: Page opens

- **WHEN** the reader opens the dashboard
- **THEN** its sections appear one after another

#### Scenario: Range changed

- **WHEN** the reader selects the week
- **THEN** both charts reveal from left to right

#### Scenario: Test ends while open

- **WHEN** a test ends while the dashboard is open and the download changes from 1,437 to 1,502 Mbps
- **THEN** the value counts from 1,437 to 1,502 Mbps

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
