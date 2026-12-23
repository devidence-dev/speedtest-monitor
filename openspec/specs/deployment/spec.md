# deployment Specification

## Purpose
Run the application unattended as a container with few permissions, behind a proxy that handles HTTPS.

## Requirements

### Requirement: Run with few permissions

The image SHALL work without root, without added capabilities, and with a read-only filesystem. It SHALL write only to its data volume and its temporary folder.

#### Scenario: Read-only filesystem

- **WHEN** the container runs as user 65532 with a read-only filesystem, a data volume, and a temporary folder
- **THEN** the application starts, a person can sign in, and a test is measured and recorded

#### Scenario: Missing data volume

- **WHEN** the data folder cannot be written
- **THEN** the migration fails with a message that names the database, and the application does not serve

### Requirement: Include the tested Ookla CLI

The image SHALL include the official Ookla CLI in the version that was tested with the application. Building the image SHALL fail when the downloaded file is not the expected one.

#### Scenario: Measure in the container

- **WHEN** an administrator starts a test in the deployed application
- **THEN** its result is recorded with its measurements and server

#### Scenario: Changed download

- **WHEN** the file at the download address differs from the expected one
- **THEN** no image is built

### Requirement: Contain no secrets

The image SHALL contain no key, client secret, database, or local settings file. The application SHALL refuse to start in production without its application key.

#### Scenario: Local files present during the build

- **WHEN** the image is built from a folder that holds `.env` and a local database
- **THEN** neither is in the image

#### Scenario: Key missing

- **WHEN** the container starts without `APP_KEY`
- **THEN** it stops with a message that names the setting

### Requirement: Prepare the database

The image SHALL offer a command that brings the database to the current version. Running it again SHALL change nothing.

#### Scenario: Update to a new version

- **WHEN** a new version starts with the database of the previous one
- **THEN** the database is updated before the first page is served, and results, servers, and settings are kept

### Requirement: Trust only the named proxies

The application SHALL accept the visitor's address and protocol from a proxy only when the proxy's network is in its settings. By default it SHALL trust none. A setting that cannot be read SHALL stop the start with a message.

#### Scenario: Behind the trusted proxy

- **WHEN** a trusted proxy forwards a visitor's HTTPS request without a session
- **THEN** the redirect to the login uses `https`, and the session cookie is sent only over HTTPS

#### Scenario: Other sender

- **WHEN** a request with forwarded headers comes from an address that is not trusted
- **THEN** its forwarded address and protocol are ignored

#### Scenario: Invalid setting

- **WHEN** the setting contains `10.42.0.0/99` or `*`
- **THEN** the application does not start, and the message names the setting

### Requirement: Report health

The application SHALL answer its health check without a session and whatever the requested host name, so the platform can ask by address.

#### Scenario: Check by address

- **WHEN** the platform requests `/up` with the container's address as the host
- **THEN** it gets a successful answer, while other pages are refused for that host

### Requirement: Stop without losing a test

When the platform stops the application, a running test SHALL be allowed to finish if it ends within 45 seconds, and its result SHALL be kept. A test that takes longer SHALL be recorded as failed.

#### Scenario: Update during a test

- **WHEN** a new version is deployed while a test of about 27 seconds is running
- **THEN** the test ends normally, its result is recorded, and only then the new version starts

### Requirement: Start without measuring

A new installation SHALL run no scheduled test until an administrator sets a schedule.

#### Scenario: Beside another monitor

- **WHEN** the application is deployed while Speedtest Tracker still measures every hour
- **THEN** it starts no test by itself
