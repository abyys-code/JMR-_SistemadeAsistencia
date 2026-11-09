<?php
namespace App\Core { class Response { public static function error($message,$code){$GLOBALS['router_result']='404';} } }
namespace {
require __DIR__.'/../backend/app/Core/Router.php';
foreach([
 ['/index.php','/api/auth/csrf','match'],
 ['/sigae/index.php','/sigae/api/auth/csrf','match'],
 ['/sigae/api/index.php','/sigae/api/auth/csrf','404'],
 ['/api/index.php','/api/auth/csrf','404']
] as [$script,$uri,$expected]){
 $_SERVER['SCRIPT_NAME']=$script;$_SERVER['REQUEST_URI']=$uri;$_SERVER['REQUEST_METHOD']='GET';$GLOBALS['router_result']='unset';
 $router=new \App\Core\Router();$router->get('/api/auth/csrf',function(){$GLOBALS['router_result']='match';});$router->dispatch();
 if($GLOBALS['router_result']!==$expected)throw new \RuntimeException('Unexpected routing');
 echo "$script + $uri => ".$GLOBALS['router_result'].PHP_EOL;
}
}
