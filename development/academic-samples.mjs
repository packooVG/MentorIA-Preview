const samples={
  "ph": [
    "Una evaluación revela dificultades de comprensión lectora. ¿Qué acción orienta mejor la intervención?",
    "Analizar errores y ajustar actividades",
    "Repetir la prueba sin cambios",
    "Avanzar según el calendario"
  ],
  "pv-direccion": [
    "El colectivo detecta ausentismo creciente. ¿Qué debe priorizar la dirección?",
    "Analizar causas con la comunidad",
    "Aplicar sanciones generales",
    "Aumentar reuniones administrativas"
  ],
  "pv-subdireccion": [
    "Dos docentes requieren acompañamiento. ¿Cómo organizarlo?",
    "Acordar observación y seguimiento",
    "Asignar idénticas tareas adicionales",
    "Limitarse a revisar asistencia"
  ],
  "pv-supervision": [
    "Varias escuelas presentan necesidades distintas. ¿Cómo orientar el acompañamiento?",
    "Priorizar apoyos según diagnóstico",
    "Imponer una estrategia uniforme",
    "Comparar únicamente promedios"
  ],
  "ad-inicial": [
    "Un bebé explora objetos seguros. ¿Qué intervención favorece su desarrollo?",
    "Acompañar y responder a sus señales",
    "Dirigir cada movimiento",
    "Exigir una respuesta verbal"
  ],
  "ad-preescolar": [
    "Durante el juego surgen desacuerdos. ¿Qué intervención favorece convivencia?",
    "Mediar el diálogo entre participantes",
    "Suspender todo juego colectivo",
    "Resolver sin escuchar al grupo"
  ],
  "ad-primaria": [
    "El grupo propone soluciones diferentes a un problema. ¿Qué conviene hacer?",
    "Comparar procedimientos y argumentos",
    "Aceptar solo el método del libro",
    "Calificar únicamente la rapidez"
  ],
  "ad-secundaria": [
    "Circula una afirmación científica sin evidencia. ¿Qué actividad resulta pertinente?",
    "Contrastar fuentes y evidencias",
    "Memorizar la afirmación difundida",
    "Votar por la explicación popular"
  ],
  "ad-especial": [
    "Una actividad presenta barreras de comunicación. ¿Qué ajuste conviene?",
    "Ofrecer medios accesibles de expresión",
    "Reducir automáticamente los objetivos",
    "Separar al estudiante del grupo"
  ],
  "ad-ems": [
    "Un estudiante argumenta una conclusión sin sustento. ¿Qué retroalimentación ayuda?",
    "Solicitar evidencia y revisar inferencias",
    "Calificar solo la presentación",
    "Entregar la conclusión para copiar"
  ],
  "rec-atp": [
    "Un docente solicita apoyo para evaluar. ¿Qué acción favorece su autonomía?",
    "Diseñar criterios y analizarlos juntos",
    "Entregar un formato obligatorio",
    "Sustituir su evaluación directamente"
  ],
  "ha": [
    "Se reorganiza la carga de clases. ¿Qué criterio pedagógico conviene considerar?",
    "Continuidad del aprendizaje del grupo",
    "Preferencias personales exclusivamente",
    "Orden alfabético del personal"
  ],
  "est": [
    "Debes estudiar un tema complejo. ¿Qué estrategia ayuda a comprobar comprensión?",
    "Explicarlo sin consultar apuntes",
    "Releer sin formular preguntas",
    "Subrayar todas las oraciones"
  ]
};
const extra={"ph":[["Un alumno explica un procedimiento incorrecto. ¿Qué respuesta favorece la evaluación formativa?","Pedir que justifique y revise su estrategia","Mostrar la solución antes de escucharlo","Registrar el error sin discutirlo"],["Una familia no puede asistir a reuniones matutinas. ¿Qué medida favorece participación?","Acordar canales y horarios alternativos","Mantener únicamente reuniones presenciales","Enviar avisos sin recibir comentarios"]],"pv-direccion":[["El diagnóstico muestra rezago lector en varios grados. ¿Qué decisión favorece la mejora?","Acordar metas y seguimiento colegiado","Comprar materiales sin diagnóstico","Evaluar exclusivamente al final del ciclo"],["Una docente propone ajustar una actividad al contexto. ¿Cómo acompañarla?","Revisar propósitos y evidencias conjuntamente","Exigir la misma actividad en todos los grupos","Autorizar sin considerar los aprendizajes"]],"pv-subdireccion":[["Dos actividades escolares coinciden. ¿Qué criterio orienta la coordinación?","Priorizar propósitos y acordar responsables","Cancelar ambas sin consultar al equipo","Delegar la decisión al primer solicitante"]],"pv-supervision":[["Una escuela mejora su asistencia. ¿Cómo valorar la estrategia?","Contrastar evidencias y condiciones locales","Replicarla obligatoriamente en toda la zona","Considerar únicamente el último registro"]],"ad-inicial":[["Un niño muestra señales de cansancio. ¿Qué respuesta es pertinente?","Ajustar la actividad a sus señales","Mantener el ritmo previsto sin cambios","Estimularlo hasta completar la actividad"]],"ad-preescolar":[["El grupo clasifica hojas de diferentes formas. ¿Qué pregunta amplía la exploración?","¿De qué otras maneras podemos agruparlas?","¿Cuál es el único grupo correcto?","¿Quién terminó antes que los demás?"]],"ad-primaria":[["El grupo investiga el consumo de agua. ¿Qué actividad integra matemáticas?","Registrar cantidades y comparar consumos","Copiar definiciones sin usar datos","Decorar carteles sin analizar cantidades"]],"ad-secundaria":[["Dos fuentes presentan cifras distintas. ¿Qué debe analizar el grupo?","Métodos, fechas y procedencia de los datos","Popularidad de cada publicación","Extensión y diseño de los documentos"]],"ad-especial":[["Un estudiante comprende mejor con apoyos visuales. ¿Qué ajuste es adecuado?","Integrar apoyos manteniendo el propósito","Eliminar toda actividad desafiante","Usar únicamente instrucciones orales"]],"ad-ems":[["Un equipo presenta una hipótesis. ¿Qué paso fortalece su investigación?","Definir evidencia que permita contrastarla","Buscar solo ejemplos que la confirmen","Elegir la conclusión por mayoría"]],"rec-atp":[["Una estrategia de aula no logra el resultado previsto. ¿Cómo asesorar?","Analizar evidencias y acordar ajustes","Sustituir al docente en la planeación","Prescribir actividades sin observar"]],"ha":[["Se propone reorganizar horarios. ¿Qué información ayuda a decidir?","Necesidades del servicio y continuidad escolar","Preferencias de un solo integrante","Orden de llegada de las solicitudes"]],"est":[["Olvidas conceptos después de estudiar. ¿Qué técnica favorece retención?","Practicar recuperación en días separados","Releer todo en una sola sesión","Copiar apuntes sin intentar recordarlos"]]};
export function academicSamples(route){const entries=route==='mega'?Object.entries(samples):Object.entries(samples).filter(([id])=>id===route);return entries.flatMap(([id,row])=>[row,...(extra[id]||[])].map((q,j)=>[id,q,j])).map(([id,[stem,correct,...wrong],j],i)=>{const k=i%3,options=[...wrong];options.splice(k,0,correct);return {id:route+':academic:'+id+':'+j,stem,options,correct:k,area:id,feedback:'La opción adecuada es: '+correct+'. Muestra original de práctica, pendiente de revisión académica.'}})}
