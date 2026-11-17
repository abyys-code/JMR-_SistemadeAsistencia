<?php
require '/var/www/sigae/backend/bootstrap.php';
if (getenv('SIGAE_TEST_ISOLATED') !== '1' || getenv('DB_HOST') !== 'db-test'
    || getenv('DB_NAME') !== 'sigae_test_bootstrap' || getenv('DB_USER') !== 'sigae_test') {
    fwrite(STDERR, "Refusing tests outside the isolated Docker test database.\n"); exit(1);
}
$db = App\Core\Database::getConnection();
if ((int)$db->query('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()')->fetchColumn() !== 22) {
    fwrite(STDERR, "The isolated initial schema is incomplete.\n"); exit(1);
}
echo "PASS: isolated Docker destination and 22-table MySQL schema.\n";
