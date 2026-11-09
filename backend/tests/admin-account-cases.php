<?php
$role=(int)$db->query("SELECT id FROM roles WHERE nombre='ADMINISTRADOR'")->fetchColumn();
$account=$users->create(['persona'=>['nombres'=>'Administrador','apellidos'=>'Individual','tipo_documento'=>'DNI','numero_documento'=>'84567712'],'username'=>'admin_individual','rol_id'=>$role,'password'=>'Initial123','password_confirmation'=>'Initial123'],$admin);
$id=(int)$account['usuario']['id'];$body=['persona'=>array_intersect_key($account['usuario'],array_flip(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono'])),'username'=>'admin_individual','rol_id'=>$role,'revision'=>$account['revision'],'password'=>'Next123','password_confirmation'=>'Next123'];
rejects(fn()=>$users->update($id,$body,$id),422,'Contraseña propia exige contraseña actual');
$body['current_password']='Incorrecta';rejects(fn()=>$users->update($id,$body,$id),422,'Contraseña actual incorrecta no cambia cuenta');
$body['current_password']='Initial123';$updated=$users->update($id,$body,$id);check(password_verify('Next123',$users->byId($id)['password_hash']),'Administrador cambia contraseña propia verificando vigente');
$body['revision']=$updated['revision'];unset($body['current_password']);$body['password']=$body['password_confirmation']='Reset123';$users->update($id,$body,$admin);check(password_verify('Reset123',$users->byId($id)['password_hash']),'Restablecimiento administrativo ajeno conservado');
$revision=$users->detail($id)['revision'];$users->recordLogin($id);check($users->detail($id)['revision']===$revision,'Último acceso no invalida revisión de edición');
$listing=$users->listing(['q'=>'admin_individual']);check(str_ends_with($listing['items'][0]['ultimo_acceso_en'],'Z'),'Último acceso listado en UTC explícito');
$unchanged=$db->query('SELECT ultimo_acceso_en FROM usuarios WHERE id='.$id)->fetchColumn();$users->detail($id);$users->listing([]);check($db->query('SELECT ultimo_acceso_en FROM usuarios WHERE id='.$id)->fetchColumn()===$unchanged,'Consultar cuenta no actualiza último acceso');
rejects(fn()=>$users->archive($id,['revision'=>$revision],$id),409,'Administrador individual no puede eliminarse a sí mismo');
$db->exec('ALTER TABLE usuarios DROP COLUMN ultimo_acceso_en');$users->recordLogin($id);check($users->listing(['q'=>'admin_individual'])['items'][0]['ultimo_acceso_en']===null,'Instalación sin migración mantiene login y listado compatibles');
sql($db,__DIR__.'/../../database/migrations/20261107_ultimo_acceso.sql');sql($db,__DIR__.'/../../database/migrations/20261107_ultimo_acceso.sql');
check($db->query('SELECT ultimo_acceso_en FROM usuarios WHERE id='.$id)->fetchColumn()===null,'Migración repetible sobre base previa conserva NULL sin inventar accesos');
