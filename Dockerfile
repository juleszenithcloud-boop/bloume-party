FROM node:24-alpine
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build && chown -R node:node .next

ENV NODE_ENV=production PORT=3000 TRUST_PROXY=1
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "--import", "tsx", "src/server/index.ts"]
