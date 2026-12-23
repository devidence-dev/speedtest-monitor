FROM node:26.15.1-trixie AS frontend
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --prefer-offline --no-audit --no-fund >/dev/null
COPY vite.config.ts tsconfig.json ./
COPY resources ./resources
COPY public ./public
RUN npm run build

FROM golang:1.27.5-trixie AS build
ARG OOKLA_CLI_URL=https://install.speedtest.net/app/cli/ookla-speedtest-1.2.0-linux-x86_64.tgz
ARG OOKLA_CLI_SHA256=5690596c54ff9bed63fa3732f818a05dbc2db19ad36ed68f21ca5f64d5cfeeb7
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
RUN mkdir -p /out /empty/data && \
    curl -fsSL --proto '=https' --proto-redir '=https' -o /tmp/speedtest.tgz "${OOKLA_CLI_URL}" && \
    echo "${OOKLA_CLI_SHA256}  /tmp/speedtest.tgz" | sha256sum -c - && \
    tar -xzf /tmp/speedtest.tgz -C /tmp speedtest && \
    install -o root -g root -m 0755 /tmp/speedtest /out/speedtest && \
    rm -f /tmp/speedtest.tgz /tmp/speedtest
COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags "-s -w" -o /out/speedtest-monitor .

# gcr.io/distroless/static-debian13:nonroot
FROM gcr.io/distroless/static-debian13@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5
ARG VERSION=dev
ARG DATE_CREATED=""
LABEL org.opencontainers.image.source="https://github.com/devidence-dev/speedtest-monitor" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.created="${DATE_CREATED}"
WORKDIR /app
COPY --from=build /out/speedtest-monitor /app/speedtest-monitor
COPY --from=frontend /src/public /app/public
COPY --from=build /out/speedtest /usr/local/bin/speedtest
COPY --from=build --chown=65532:65532 /empty/data /data
USER 65532:65532
EXPOSE 8000
# Without SESSION_DRIVER the session lives in the cookie, which would still work after signing out.
ENV APP_NAME="Speedtest Monitor" \
    APP_ENV=production \
    APP_BASE_PATH=/app \
    SERVER_HOST=0.0.0.0 \
    DATABASE_URL=sqlite:/data/database.sqlite \
    SESSION_DRIVER=database \
    HOME=/tmp \
    LOG_CHANNEL=stderr \
    PATH=/usr/local/bin:/usr/bin:/bin
ENTRYPOINT ["/app/speedtest-monitor"]
CMD ["serve"]
