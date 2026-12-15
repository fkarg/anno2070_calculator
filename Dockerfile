FROM --platform=$BUILDPLATFORM node:24.23.0-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@12.9.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig*.json vite.config.ts index.html guide.html LICENSE.txt ./
COPY src/ ./src/
COPY public/ ./public/
RUN pnpm build \
    && test -s dist/index.html \
    && test -s dist/guide.html \
    && test ! -e dist/assets/orig \
    && test ! -e dist/design

FROM ghcr.io/static-web-server/static-web-server:2.44.1-alpine@sha256:2fe3e5c0a20691f23fb270338578c8d31b5f7a19abb308c4c1ec901a7eefbe2e
COPY --from=build /app/dist/ /public/
ENV SERVER_PORT=8080 SERVER_ROOT=/public SERVER_HEALTH=true
EXPOSE 8080
