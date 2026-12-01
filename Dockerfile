# The finance app in one image: the API, its page and the bot. Run it with deploy/compose.yml.
# Debian 13 (trixie), so pdftotext is the version the parsers were checked with on the ODROID.
FROM node:26-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server server
ENV NODE_ENV=production LANG=C.UTF-8
# Node runs the TypeScript directly and is PID 1, so docker's stop signal reaches it.
CMD ["node", "server/main.ts"]
