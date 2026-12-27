FROM node:22-alpine AS frontend
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM php:8.5-cli-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev unzip git && docker-php-ext-install pdo_pgsql && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app
COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-scripts
COPY backend/ ./
COPY --from=frontend /build/backend/public/app ./public/app
RUN composer dump-autoload --no-dev --optimize && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs
COPY scripts/docker-start.sh /usr/local/bin/hitoeki-start
EXPOSE 8000
CMD ["sh", "/usr/local/bin/hitoeki-start"]
