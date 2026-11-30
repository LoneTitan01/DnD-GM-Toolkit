# syntax=docker/dockerfile:1
# GM Toolkit service. Build context is the repository root:
#   docker build -f apps/service/Dockerfile -t gmtk-service .
# The node tag matches .nvmrc (24.22.3).

FROM node:24.22.3-slim AS build
ENV CI=true
WORKDIR /repo
RUN corepack enable
# Manifests first so the install layer is cached. The service's workspace dependencies are included by the "..."
# suffix; the root (esbuild) is added for the bundling step only and never reaches the final image.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/service/package.json apps/service/
COPY packages/core/package.json packages/core/
RUN corepack pnpm install --frozen-lockfile --ignore-scripts --filter "@gmtk/service..." --filter "gm-toolkit"
COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY apps/service apps/service
RUN node apps/service/build.mjs

FROM node:24.22.3-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/service/dist/main.mjs ./main.mjs
# "node" is the image's non-root user (uid 1000). Render sets PORT; the default is 8080.
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/v1/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "main.mjs"]
