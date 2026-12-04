FROM node:25-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund

COPY . .
ENV PUBLIC_URL=/
RUN npm run build

FROM nginx:1.31-alpine
LABEL org.opencontainers.image.source="https://github.com/watertowel21/oss_based_programming"
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
