/* Mi cole — app de alumnos conectada a Google Classroom.
   Todo corre en el navegador: no hay servidor propio y no se guardan datos fuera de Google. */
(function () {
  "use strict";

  // Permisos de solo lectura que pide la app.
  const SCOPES = [
    "https://www.googleapis.com/auth/classroom.courses.readonly",
    "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
    "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly",
    "https://www.googleapis.com/auth/classroom.announcements.readonly",
    "https://www.googleapis.com/auth/classroom.topics.readonly"
  ].join(" ");
  const API = "https://classroom.googleapis.com/v1/";
  const DIA = 24 * 60 * 60 * 1000;

  const CLIENT_ID = (window.MI_COLE_CONFIG || {}).CLIENT_ID || "";
  const configurado = /\.apps\.googleusercontent\.com$/.test(CLIENT_ID) && !CLIENT_ID.startsWith("PEGAR");

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let token = null;
  let tokenClient = null;
  let modelo = null;           // datos normalizados
  let pestana = "inicio";
  let cursoNotas = null;       // curso elegido en Notas
  let filtroMateriales = "";

  // ---------- Inicio de sesión ----------

  function mostrarLogin(mensaje) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    const nota = $("#login-note");
    if (!configurado) {
      $("#btn-login").disabled = true;
      nota.textContent = "Falta configurar el ID de cliente en config.js (ver LEEME.md). Mientras tanto podés ver la app con datos de ejemplo.";
    } else {
      $("#btn-login").disabled = false;
      nota.textContent = mensaje || "";
    }
  }

  function prepararGoogle() {
    if (!configurado) return;
    const intentar = () => {
      if (!(window.google && google.accounts && google.accounts.oauth2)) return setTimeout(intentar, 200);
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: (resp) => {
          if (resp.error) return mostrarLogin("No se pudo iniciar sesión: " + resp.error);
          token = resp.access_token;
          cargar();
        },
        error_callback: (err) => mostrarLogin(err && err.type === "popup_closed" ? "Se cerró la ventana de Google antes de terminar." : "No se pudo abrir la ventana de Google.")
      });
    };
    intentar();
  }

  $("#btn-login").addEventListener("click", () => {
    if (tokenClient) tokenClient.requestAccessToken();
    else mostrarLogin("Google todavía está cargando; probá de nuevo en un segundo.");
  });
  $("#btn-demo").addEventListener("click", () => {
    token = null;
    modelo = window.MI_COLE_DEMO();
    abrirApp();
  });

  function cerrarSesion() {
    if (token && window.google) google.accounts.oauth2.revoke(token, () => {});
    token = null;
    modelo = null;
    mostrarLogin("Cerraste la sesión.");
  }

  // ---------- Lectura de Classroom ----------

  async function api(ruta, params) {
    const url = new URL(API + ruta);
    Object.entries(params || {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const r = await fetch(url, { headers: { Authorization: "Bearer " + token } });
    if (r.status === 401) { const e = new Error("sesion"); e.sesion = true; throw e; }
    if (!r.ok) throw new Error(ruta + " → " + r.status);
    return r.json();
  }

  // Recorre todas las páginas de un listado.
  async function todo(ruta, params, clave, max) {
    let salida = [], pageToken;
    do {
      const p = Object.assign({}, params, pageToken ? { pageToken } : {});
      const r = await api(ruta, p);
      salida = salida.concat(r[clave] || []);
      pageToken = r.nextPageToken;
    } while (pageToken && (!max || salida.length < max));
    return salida;
  }

  // Si un listado falla (por ejemplo, un permiso), el resto sigue funcionando.
  const seguro = (p) => p.catch((e) => { if (e.sesion) throw e; console.warn(e); return []; });

  function fechaEntrega(w) {
    if (!w.dueDate) return null;
    const d = w.dueDate;
    if (w.dueTime) return new Date(Date.UTC(d.year, d.month - 1, d.day, w.dueTime.hours || 0, w.dueTime.minutes || 0));
    return new Date(d.year, d.month - 1, d.day, 23, 59);
  }

  function adjuntos(materials) {
    return (materials || []).map((m) => {
      if (m.driveFile) return { titulo: m.driveFile.driveFile.title, url: m.driveFile.driveFile.alternateLink };
      if (m.link) return { titulo: m.link.title || m.link.url, url: m.link.url };
      if (m.youtubeVideo) return { titulo: m.youtubeVideo.title, url: m.youtubeVideo.alternateLink };
      if (m.form) return { titulo: m.form.title, url: m.form.formUrl };
      return null;
    }).filter(Boolean);
  }

  async function cargar() {
    $("#login").hidden = true;
    $("#app").hidden = false;
    $("#view").innerHTML = '<p class="cargando">Leyendo tus cursos de Classroom…</p>';
    try {
      const cursos = await todo("courses", { studentId: "me", courseStates: "ACTIVE" }, "courses");
      const porCurso = await Promise.all(cursos.map(async (c) => {
        const [trabajos, entregas, materiales, avisos, temas] = await Promise.all([
          seguro(todo(`courses/${c.id}/courseWork`, {}, "courseWork")),
          seguro(todo(`courses/${c.id}/courseWork/-/studentSubmissions`, { userId: "me" }, "studentSubmissions")),
          seguro(todo(`courses/${c.id}/courseWorkMaterials`, {}, "courseWorkMaterial")),
          seguro(api(`courses/${c.id}/announcements`, { pageSize: 5 }).then((r) => r.announcements || [])),
          seguro(todo(`courses/${c.id}/topics`, {}, "topic"))
        ]);
        return { c, trabajos, entregas, materiales, avisos, temas };
      }));
      modelo = normalizar(porCurso);
      abrirApp();
    } catch (e) {
      if (e.sesion) return mostrarLogin("La sesión venció. Volvé a iniciar sesión.");
      console.error(e);
      $("#view").innerHTML = `<div class="error">No se pudieron leer los datos de Classroom (${esc(e.message)}). Revisá la conexión y volvé a intentar.</div>`;
    }
  }

  function normalizar(porCurso) {
    const cursos = [], trabajos = [], materiales = [], avisos = [];
    porCurso.forEach(({ c, trabajos: ts, entregas, materiales: ms, avisos: as, temas }) => {
      const nombre = c.name + (c.section ? " · " + c.section : "");
      cursos.push({ id: c.id, nombre, corto: c.name });
      const temaDe = Object.fromEntries(temas.map((t) => [t.topicId, t.name]));
      ts.forEach((w) => {
        const s = entregas.find((x) => x.courseWorkId === w.id);
        trabajos.push({
          id: w.id, cursoId: c.id, curso: nombre, titulo: w.title,
          vence: fechaEntrega(w), puntos: w.maxPoints || null,
          link: (s && s.alternateLink) || w.alternateLink,
          estado: s ? s.state : null, tarde: !!(s && s.late),
          nota: s && s.assignedGrade != null ? s.assignedGrade : null
        });
      });
      ms.forEach((m) => materiales.push({
        id: m.id, cursoId: c.id, curso: nombre, tema: temaDe[m.topicId] || "Sin tema",
        titulo: m.title, descripcion: m.description || "", link: m.alternateLink, adjuntos: adjuntos(m.materials)
      }));
      as.forEach((a) => avisos.push({ curso: nombre, texto: a.text || "", fecha: new Date(a.updateTime || a.creationTime), link: a.alternateLink }));
    });
    return { cursos, trabajos, materiales, avisos };
  }

  // ---------- Cálculos ----------

  const entregado = (t) => t.estado === "TURNED_IN" || t.estado === "RETURNED";
  const pendiente = (t) => !entregado(t);
  const atrasada = (t) => pendiente(t) && t.vence && t.vence < new Date();
  const sobreDiez = (t) => (t.nota != null && t.puntos ? (t.nota / t.puntos) * 10 : null);
  function promedio(lista) {
    const v = lista.map(sobreDiez).filter((x) => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }
  const num = (x) => (x == null ? "–" : (Math.round(x * 10) / 10).toLocaleString("es-AR"));

  function cuando(fecha) {
    if (!fecha) return "Sin fecha";
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const f = new Date(fecha); f.setHours(0, 0, 0, 0);
    const dif = Math.round((f - hoy) / DIA);
    if (dif === 0) return "Hoy";
    if (dif === 1) return "Mañana";
    if (dif === -1) return "Venció ayer";
    if (dif < -1) return "Venció hace " + -dif + " días";
    if (dif < 7) return fecha.toLocaleDateString("es-AR", { weekday: "long" }).replace(/^./, (c) => c.toUpperCase());
    return fecha.toLocaleDateString("es-AR", { weekday: "short", day: "numeric" }).replace(/^./, (c) => c.toUpperCase());
  }

  // ---------- Vistas ----------

  function tarjetaTarea(t) {
    const cls = atrasada(t) ? "card atrasada" : "card";
    return `<a class="${cls}" href="${esc(t.link)}" target="_blank" rel="noopener">
      <div class="bar"></div>
      <div class="body"><span class="title">${esc(t.titulo)}</span><span class="sub">${esc(t.curso)}</span></div>
      <span class="tag">${esc(cuando(t.vence))}</span></a>`;
  }

  function vistaInicio() {
    const ahora = new Date();
    const pend = modelo.trabajos.filter(pendiente);
    const semana = pend.filter((t) => t.vence && t.vence < new Date(ahora.getTime() + 7 * DIA))
      .sort((a, b) => a.vence - b.vence);
    const aviso = modelo.avisos.slice().sort((a, b) => b.fecha - a.fecha)[0];
    const atr = pend.filter(atrasada).length;
    const hoy = ahora.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (c) => c.toUpperCase());
    return `
      <div class="row-between">
        <div><span class="muted">${esc(hoy)}</span><h1>¡Hola!</h1></div>
        <button class="avatar" type="button" id="btn-salir" title="Cerrar sesión" aria-label="Cerrar sesión">Salir</button>
      </div>
      <div class="stats">
        <div class="stat"><b>${pend.filter((t) => t.vence && !atrasada(t)).length}</b><span>pendientes</span></div>
        <div class="stat ${atr ? "alerta" : ""}"><b>${atr}</b><span>${atr === 1 ? "atrasada" : "atrasadas"}</span></div>
        <div class="stat"><b>${num(promedio(modelo.trabajos))}</b><span>promedio</span></div>
      </div>
      <div class="section"><h2>Para esta semana</h2>
        ${semana.length ? semana.map(tarjetaTarea).join("") : '<div class="empty">No tenés entregas para los próximos 7 días.</div>'}
      </div>
      <div class="section"><h2>Último aviso</h2>
        ${aviso ? `<a class="aviso" href="${esc(aviso.link)}" target="_blank" rel="noopener">
          <span class="quien">${esc(aviso.curso)} · ${esc(aviso.fecha.toLocaleDateString("es-AR", { day: "numeric", month: "long" }))}</span>
          <span class="texto">${esc(aviso.texto)}</span></a>` : '<div class="empty">No hay avisos.</div>'}
      </div>`;
  }

  function vistaNotas() {
    if (!modelo.cursos.length) return '<h1>Notas</h1><div class="empty">No estás anotado en ningún curso activo.</div>';
    if (!modelo.cursos.some((c) => c.id === cursoNotas)) cursoNotas = modelo.cursos[0].id;
    const ts = modelo.trabajos.filter((t) => t.cursoId === cursoNotas)
      .sort((a, b) => (b.vence || 0) - (a.vence || 0));
    const calificables = ts.filter((t) => t.puntos);
    const prom = promedio(ts);
    return `
      <h1>Notas</h1>
      <div class="chips" role="group" aria-label="Materia">
        ${modelo.cursos.map((c) => `<button type="button" class="chip" data-curso="${esc(c.id)}" aria-pressed="${c.id === cursoNotas}">${esc(c.corto)}</button>`).join("")}
      </div>
      <div class="promedio">
        <div><small>Promedio</small><span class="grande">${num(prom)}</span></div>
        <div class="der"><small>Entregadas</small>${calificables.filter(entregado).length} de ${calificables.length}</div>
      </div>
      <div class="section"><h2>Notas parciales</h2>
        ${calificables.length ? calificables.map((t) => {
          const estado = t.nota != null ? "" : entregado(t) ? "Entregado, sin corregir" : atrasada(t) ? "Sin entregar" : t.vence ? "Vence: " + cuando(t.vence) : "Sin fecha";
          return `<a class="card" href="${esc(t.link)}" target="_blank" rel="noopener">
            <div class="body"><span class="title">${esc(t.titulo)}</span><span class="sub">${t.nota != null ? "Nota sobre " + num(t.puntos) : esc(estado)}</span></div>
            <span class="nota ${t.nota == null ? "vacia" : ""}">${t.nota != null ? num(t.nota) : "–"}</span></a>`;
        }).join("") : '<div class="empty">Todavía no hay trabajos con nota en esta materia.</div>'}
      </div>`;
  }

  function vistaAgenda() {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const hasta = new Date(hoy.getTime() + 21 * DIA);
    const enRango = modelo.trabajos.filter((t) => t.vence && t.vence >= hoy && t.vence < hasta).sort((a, b) => a.vence - b.vence);
    const grupos = [];
    enRango.forEach((t) => {
      const clave = t.vence.toDateString();
      let g = grupos.find((x) => x.clave === clave);
      if (!g) grupos.push(g = { clave, fecha: t.vence, items: [] });
      g.items.push(t);
    });
    return `
      <div class="row-between"><h1>Agenda</h1><span class="muted">Próximas 3 semanas</span></div>
      ${grupos.length ? grupos.map((g) => `<div class="section">
        <h2 class="dia">${esc(g.fecha.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }))}</h2>
        ${g.items.map((t) => `<a class="card" href="${esc(t.link)}" target="_blank" rel="noopener">
          <div class="bar"></div>
          <div class="body"><span class="title">${esc(t.titulo)}</span><span class="sub">${esc(t.curso)}${t.vence.getHours() !== 23 ? " · hasta las " + t.vence.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }) : ""}</span></div>
          ${entregado(t) ? '<span class="tag ok">Entregada</span>' : ""}</a>`).join("")}
      </div>`).join("") : '<div class="empty">No hay entregas en las próximas tres semanas.</div>'}`;
  }

  const iconoDoc = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>';

  function vistaMateriales() {
    const f = filtroMateriales.trim().toLowerCase();
    const lista = modelo.materiales.filter((m) => !f || (m.titulo + " " + m.descripcion + " " + m.curso + " " + m.tema).toLowerCase().includes(f));
    const grupos = [];
    lista.forEach((m) => {
      const clave = m.curso + " — " + m.tema;
      let g = grupos.find((x) => x.clave === clave);
      if (!g) grupos.push(g = { clave, items: [] });
      g.items.push(m);
    });
    return `
      <h1>Materiales</h1>
      <label class="buscar">Buscar<input type="search" id="buscar" placeholder="Cuento, autor, tema…" value="${esc(filtroMateriales)}"></label>
      <div id="resultados">
      ${grupos.length ? grupos.map((g) => `<div class="section"><h2>${esc(g.clave)}</h2>
        ${g.items.map((m) => `<div class="card">
          <div class="icono">${iconoDoc}</div>
          <div class="body"><a class="title" href="${esc(m.link)}" target="_blank" rel="noopener">${esc(m.titulo)}</a>
            ${m.adjuntos.length ? `<div class="adjuntos">${m.adjuntos.map((a) => `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.titulo)}</a>`).join("")}</div>` : ""}
          </div></div>`).join("")}</div>`).join("") : `<div class="empty">${f ? "Nada coincide con la búsqueda." : "Todavía no hay materiales publicados."}</div>`}
      </div>`;
  }

  const vistas = { inicio: vistaInicio, notas: vistaNotas, agenda: vistaAgenda, materiales: vistaMateriales };

  function dibujar() {
    $("#view").innerHTML = vistas[pestana]();
    document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === pestana ? "page" : "false"));
    const salir = $("#btn-salir");
    if (salir) salir.addEventListener("click", cerrarSesion);
    document.querySelectorAll("[data-curso]").forEach((b) => b.addEventListener("click", () => { cursoNotas = b.dataset.curso; dibujar(); }));
    const buscar = $("#buscar");
    if (buscar) buscar.addEventListener("input", () => {
      filtroMateriales = buscar.value;
      const pos = buscar.selectionStart;
      dibujar();
      const nuevo = $("#buscar"); nuevo.focus(); nuevo.setSelectionRange(pos, pos);
    });
  }

  function abrirApp() {
    $("#login").hidden = true;
    $("#app").hidden = false;
    dibujar();
  }

  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
    pestana = b.dataset.tab;
    dibujar();
    window.scrollTo(0, 0);
  }));

  // ---------- Arranque ----------
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
  mostrarLogin();
  prepararGoogle();
  if (new URLSearchParams(location.search).has("demo")) $("#btn-demo").click();
})();
