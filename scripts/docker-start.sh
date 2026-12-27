#!/bin/sh
set -eu
mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs
# Keep the encryption key with the persistent session volume across container rebuilds.
if [ ! -s storage/app-key ]; then php -r 'echo "base64:".base64_encode(random_bytes(32));' > storage/app-key; fi
export APP_KEY="$(cat storage/app-key)"
php artisan migrate --force
exec php artisan serve --host=0.0.0.0 --port=8000
