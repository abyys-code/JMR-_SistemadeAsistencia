export function lastAccess(value,now=new Date()){
  if(!value)return 'Sin acceso registrado';
  const date=new Date(value);if(Number.isNaN(date.getTime()))return 'Sin acceso registrado';
  const zone={timeZone:'America/Lima'},day=new Intl.DateTimeFormat('en-CA',{...zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const target=day.format(date),label=target===day.format(now)?'Hoy':target===day.format(new Date(now.getTime()-86400000))?'Ayer':new Intl.DateTimeFormat('es-PE',{...zone,day:'2-digit',month:'2-digit',year:'numeric'}).format(date);
  return `${label}, ${new Intl.DateTimeFormat('es-PE',{...zone,hour:'numeric',minute:'2-digit',hour12:true}).format(date)}`;
}
