<?php
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/../bootstrap.php';
if (!preg_match('/^sigae_test_[a-z0-9_]+$/',getenv('DB_NAME') ?: '')) exit(1);
$input=json_decode(stream_get_contents(STDIN),true);
try { $result=(new App\Models\Student())->create($input); echo json_encode(['status'=>201,'id'=>$result['estudiante']['id']]); }
catch (App\Core\HttpException $e) { echo json_encode(['status'=>$e->status]); }
catch (Throwable $e) { echo json_encode(['status'=>500]); exit(1); }
