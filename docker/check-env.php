<?php
require '/var/www/sigae/backend/bootstrap.php';
foreach (['DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASS'] as $key) {
    if (!is_string(getenv($key)) || getenv($key) === '') {
        fwrite(STDERR, "Missing private database configuration.\n"); exit(1);
    }
}
if (!in_array(getenv('DB_HOST'), ['db','db-test'], true)
    || !preg_match('/^sigae_[a-z0-9_]+$/D', getenv('DB_NAME'))
    || !preg_match('/^sigae_[a-z0-9_]+$/D', getenv('DB_USER'))
    || !preg_match('/^[a-f0-9]{64}$/D', getenv('QR_TOKEN_KEY') ?: '')) {
    fwrite(STDERR, "Invalid Docker database destination or persistent QR key.\n"); exit(1);
}
if (in_array(getenv('SIGAE_TLS'), ['on','tunnel'], true) && getenv('SESSION_SECURE') !== 'true') {
    fwrite(STDERR, "Production requires SESSION_SECURE=true.\n"); exit(1);
}
