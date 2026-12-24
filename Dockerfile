# Build React PWA frontend
FROM node:22-alpine AS webbuild
WORKDIR /app/client
COPY client/package*.json ./
RUN npm install --no-audit --no-fund
COPY client/ ./
COPY shared/ /app/shared/
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# Install backend production deps (build tools available if native prebuild is unavailable)
FROM node:22-alpine AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Clean runtime image
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.js ./
COPY server/ ./server/
COPY shared/ ./shared/
COPY src/ ./src/
COPY assetlinks.json ./assetlinks.json
COPY --from=webbuild /app/client/dist ./client/dist
RUN mkdir -p /app/data /app/downloads
EXPOSE 3001
CMD ["node", "server/index.js"]
