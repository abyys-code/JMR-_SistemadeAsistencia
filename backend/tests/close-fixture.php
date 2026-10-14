<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
$file=__DIR__.'/../../.temp/student-tests/fixture.json';
$fixture=json_decode(file_get_contents($file),true);
if(!preg_match('/^sigae_test_[a-z0-9_]+$/',$fixture['database']??''))exit(1);
putenv('DB_NAME='.$fixture['database']);
$db=App\Core\Database::getConnection();
if($db->query('SELECT DATABASE()')->fetchColumn()!==$fixture['database'])exit(1);
$query=$db->prepare('UPDATE usuarios SET estado=0 WHERE id=?');
foreach($fixture['accounts'] as &$account){$query->execute([$account['id']]);unset($account['password']);}unset($account);
file_put_contents($file,json_encode($fixture));
echo "Cuentas de pruebas deshabilitadas y contraseñas retiradas del archivo temporal. Base institucional intacta.\n";
