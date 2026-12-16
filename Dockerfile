FROM node:22-bookworm-slim

WORKDIR /app

# better-sqlite3 may need native compilation on this platform.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++   && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
RUN mkdir -p /app/data /app/public/uploads/inventory   && chown -R node:node /app

USER node
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["npm", "start"]
