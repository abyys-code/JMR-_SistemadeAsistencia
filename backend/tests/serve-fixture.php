<?php
$fixture=json_decode(file_get_contents(__DIR__.'/../../.temp/student-tests/fixture.json'),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database'] ?? '')) { http_response_code(503);exit; }
putenv('DB_NAME='.$fixture['database']);
require __DIR__.'/../public/index.php';
