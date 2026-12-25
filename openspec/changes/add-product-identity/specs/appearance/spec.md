## ADDED Requirements

### Requirement: Identify the product and publisher

The sign-in page and signed-in header SHALL identify Speedtest Monitor with its product symbol and a readable product name. The sign-in page and application footer SHALL identify devidence.dev with the wordmark used in the automation-hub dependency report. Both marks SHALL remain legible in the selected theme.

#### Scenario: Sign-in before authentication

- **WHEN** a visitor opens the sign-in page in either theme
- **THEN** the product symbol accompanies the heading and the publisher credit is visible and accessible by name

#### Scenario: Compact navigation

- **WHEN** a reader opens the dashboard on a narrow screen
- **THEN** the product remains identifiable and the navigation and account controls remain usable without horizontal page scrolling

#### Scenario: Manually selected theme

- **WHEN** the reader selects the theme opposite to the device preference
- **THEN** the publisher lettering follows the application theme and the product name remains readable

### Requirement: Recognize the monitor in the browser and launcher

The application SHALL provide the same product symbol as a browser favicon, an Apple touch icon and a web app manifest icon. These assets SHALL be available before sign-in.

#### Scenario: Browser tab

- **WHEN** a visitor opens any application page in a browser tab
- **THEN** the page offers the product symbol as a scalable favicon and an ICO fallback for browsers without SVG favicon support

#### Scenario: Pinned application

- **WHEN** a visitor adds the monitor to a home screen that uses Apple touch icons or web app manifests
- **THEN** the launcher can display the product symbol and opening the shortcut leads to the normal application entry point

#### Scenario: System icon mask

- **WHEN** a launcher crops the maskable icon to a circle
- **THEN** the full gauge and rising trace remain visible on an opaque background
