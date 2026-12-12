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
export function academicSamples(route){const entries=route==='mega'?Object.entries(samples):Object.entries(samples).filter(([id])=>id===route);return entries.map(([id,[stem,correct,...wrong]],i)=>{const k=i%3,options=[...wrong];options.splice(k,0,correct);return {id:route+':academic:'+id,stem,options,correct:k,area:id,feedback:'La opción adecuada es: '+correct+'. Muestra original de práctica, pendiente de revisión académica.'}})}
