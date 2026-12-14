/* Datos de ejemplo para ver la app sin conectarse a Classroom. Las fechas se calculan a partir de hoy. */
window.MI_COLE_DEMO = function () {
  const DIA = 24 * 60 * 60 * 1000;
  const dia = (n) => { const d = new Date(Date.now() + n * DIA); d.setHours(23, 59, 0, 0); return d; };
  const L = "Prácticas del Lenguaje · 3° B";
  const M = "Matemática · 3° B";
  const cc = "https://classroom.google.com";
  const t = (id, cursoId, curso, titulo, vence, puntos, estado, nota) =>
    ({ id, cursoId, curso, titulo, vence, puntos, estado, nota, tarde: false, link: cc });
  return {
    cursos: [
      { id: "l", nombre: L, corto: "Prácticas del Lenguaje" },
      { id: "m", nombre: M, corto: "Matemática" }
    ],
    trabajos: [
      t("1", "l", L, "Informe de lectura: «Casa tomada»", dia(-1), 10, "CREATED", null),
      t("2", "l", L, "Cuestionario sobre el narrador", dia(1), 10, "CREATED", null),
      t("3", "l", L, "Microrrelato propio", dia(4), 10, "CREATED", null),
      t("4", "l", L, "Análisis de «La noche boca arriba»", dia(-16), 10, "RETURNED", 9),
      t("5", "l", L, "Prueba: tipos de narrador", dia(-24), 10, "RETURNED", 7),
      t("6", "l", L, "Reseña de una película", dia(-32), 10, "TURNED_IN", null),
      t("7", "m", M, "Trabajo práctico: funciones lineales", dia(2), 10, "CREATED", null),
      t("8", "m", M, "Ejercitación de ecuaciones", dia(-10), 10, "RETURNED", 8)
    ],
    materiales: [
      { id: "a", cursoId: "l", curso: L, tema: "Unidad 3 · El cuento fantástico", titulo: "Cortázar, «Casa tomada»", descripcion: "", link: cc, adjuntos: [{ titulo: "Casa tomada.pdf", url: cc }] },
      { id: "b", cursoId: "l", curso: L, tema: "Unidad 3 · El cuento fantástico", titulo: "Cortázar, «La noche boca arriba»", descripcion: "", link: cc, adjuntos: [{ titulo: "La noche boca arriba.pdf", url: cc }] },
      { id: "c", cursoId: "l", curso: L, tema: "Unidad 3 · El cuento fantástico", titulo: "Guía: qué es lo fantástico", descripcion: "Ficha de teoría", link: cc, adjuntos: [] },
      { id: "d", cursoId: "m", curso: M, tema: "Funciones", titulo: "Apunte de funciones lineales", descripcion: "", link: cc, adjuntos: [{ titulo: "Apunte.pdf", url: cc }] }
    ],
    avisos: [
      { curso: L, texto: "El lunes leemos en clase los microrrelatos. Traigan el texto impreso.", fecha: new Date(Date.now() - 2 * 60 * 60 * 1000), link: cc }
    ]
  };
};
