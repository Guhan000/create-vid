FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY lib ./lib
COPY services/audio-mastering ./services/audio-mastering
COPY tsconfig.json ./
RUN ./node_modules/.bin/esbuild services/audio-mastering/entry.ts --bundle --platform=node --target=node22 --outfile=/app/server.cjs

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /app/server.cjs ./server.cjs
USER node
EXPOSE 8080
CMD ["node", "server.cjs"]
