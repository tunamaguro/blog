FROM mcr.microsoft.com/devcontainers/javascript-node:26-trixie

# Node 25 以降は corepack が同梱されないため、pnpm は npm で入れる
RUN npm install -g pnpm@12

USER node
