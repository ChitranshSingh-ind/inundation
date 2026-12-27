FROM node:20-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# Single RUN layer avoids duplicating node_modules across deps/builder stages
# and ensures deleted build caches + dev packages never linger in Docker layers.
RUN npm ci --no-audit --no-fund --prefer-offline \
  && rm -rf /root/.npm /tmp/* \
  && npx prisma generate \
  && rm -rf \
    node_modules/prisma \
    node_modules/effect \
    node_modules/@prisma/config \
    node_modules/@prisma/engines/schema-engine* \
    node_modules/eslint \
    node_modules/eslint-config-next \
    node_modules/@typescript-eslint \
    node_modules/@img \
    node_modules/sharp \
    /root/.cache \
  && npx next build \
  && rm -rf \
    .next/standalone/node_modules/@img \
    .next/standalone/node_modules/sharp \
    .next/standalone/node_modules/@prisma/client/runtime/*cockroachdb* \
    .next/standalone/node_modules/@prisma/client/runtime/*sqlserver* \
    .next/standalone/node_modules/@prisma/client/runtime/*mysql* \
    .next/standalone/node_modules/@prisma/client/runtime/*sqlite* \
  && mkdir -p /out \
  && mv .next/standalone /out/standalone \
  && mv .next/static /out/static \
  && rm -rf .next node_modules /root/.npm /root/.cache /tmp/*

FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /out/standalone ./
COPY --from=builder --chown=nextjs:nodejs /out/static ./.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
