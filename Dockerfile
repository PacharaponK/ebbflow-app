FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG SITE_URL
ENV VITE_SYNC=true
RUN npm run build

FROM node:24-alpine
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/*.mjs server/schema.sql ./
WORKDIR /app
COPY --from=build /app/build/client build/client
COPY scripts/serve.mjs scripts/serve.mjs
COPY src/lib/media-name.ts src/lib/media-name.ts
COPY vercel.json .
ENV NODE_ENV=production EBBFLOW_API=true
USER node
EXPOSE 4173
CMD ["node","scripts/serve.mjs"]
