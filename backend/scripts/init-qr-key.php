<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../bootstrap.php';
try{
    if(preg_match('/^[a-f0-9]{64}$/',getenv('QR_TOKEN_KEY')?:'')){echo "La clave QR ya está configurada. Se conserva.\n";exit;}
    $path=$envFile;$handle=fopen($path,'c+');if(!$handle||!flock($handle,LOCK_EX))throw new RuntimeException();
    try{$contents=stream_get_contents($handle);if(preg_match('/^\s*QR_TOKEN_KEY\s*=/m',$contents))throw new RuntimeException();fseek($handle,0,SEEK_END);if(fwrite($handle,"\nQR_TOKEN_KEY=".bin2hex(random_bytes(32))."\n")===false)throw new RuntimeException();fflush($handle);}finally{flock($handle,LOCK_UN);fclose($handle);}
    echo "Clave QR creada en la configuración privada activa. Consérvala junto con tus respaldos; no la publiques ni la regeneres rutinariamente.\n";
}catch(Throwable $e){fwrite(STDERR,"No se pudo configurar la clave. Revisa permisos o una definición QR_TOKEN_KEY existente.\n");exit(1);}
