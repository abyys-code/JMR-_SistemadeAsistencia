<?php
$path=__DIR__.'/../../.temp/system-updates.json';if(!is_file($path))$path=__DIR__.'/../../.temp/student-tests/fixture.json';
$fixture=json_decode(file_get_contents($path),true);
$_SERVER['SCRIPT_NAME']='/index.php';
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database'] ?? '')) { http_response_code(503);exit; }
putenv('DB_NAME='.$fixture['database']);
if(isset($fixture['qr_key']))putenv('QR_TOKEN_KEY='.$fixture['qr_key']);
require __DIR__.'/../public/index.php';
