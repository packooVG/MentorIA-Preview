export const routes=Object.freeze([
['ph','Promoción Horizontal','ph'],['ad-inicial','Admisión · Inicial','ad'],['ad-preescolar','Admisión · Preescolar','ad'],['ad-primaria','Admisión · Primaria','ad'],['ad-secundaria','Admisión · Secundaria','ad'],['ad-especial','Admisión · Especial','ad'],['pv-direccion','Promoción Vertical · Dirección','pv'],['pv-subdireccion','Promoción Vertical · Subdirección','pv'],['pv-supervision','Promoción Vertical · Supervisión','pv'],['rec-atp','Reconocimiento · ATP','rec'],['ha','Horas adicionales','ha'],['est','MentorIA Estudiantes','est'],['mega','Mega Simulador','mega'],['ad-ems','Admisión · Media Superior','ad']
].map(([id,name,process])=>Object.freeze({id,name,process,status:'demo'})));
export function getRoute(id){const r=routes.find(x=>x.id===id);if(!r)throw new RangeError('Unknown route');return r}
export function canStart(id){getRoute(id);return true}
