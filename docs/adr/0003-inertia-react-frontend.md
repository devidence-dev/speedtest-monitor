# 0003. Frontend with Inertia and React, in a single container

- Status: Accepted
- Date: 2026-12-23

## Context

`laravel/go` offers two paths: `html/template` templates, which can be combined with htmx, or Inertia with React, Vue, or Svelte. New applications come with Inertia, React, TypeScript, Tailwind, and Vite. The dashboard needs interactive charts and periodic refresh.

## Decision

- Use Inertia with React, the framework's default option.
- Use Chart.js for the charts. Its legend already allows toggling each series on and off.
- Do not enable server-side rendering (SSR).
- Deploy as a single container.

Node is only used when building the image: it compiles React into static files and that stage is discarded. In production, the Go binary runs and serves both the files and the data. The browser runs React.

## Alternatives

- **Templates with htmx:** lighter, but charts still require separate JavaScript.
- **SSR:** requires a Node process alongside the application and adds no value for a private dashboard.

## Consequences

- Building the image requires Node. Running it does not.
- The binary embeds the views and migrations, but not the compiled React files. The image must copy the `public/` folder alongside the binary. Verified on 2026-12-23: the binary serves those files without Node.
