// script.js - Funcionalidades de la vista Proyectos (lista, agregar, modificar, eliminar)


// ---------- Navegación General ----------

document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});

document.getElementById("btn-add-proyecto")?.addEventListener("click", () => {
  window.location.href = "agregarProyecto.html";
});

document.getElementById("volver-proyectos")?.addEventListener("click", () => {
  window.location.href = "proyecto.html";
});

document.getElementById("btn-cancelar-modificar")?.addEventListener("click", () => {
  window.location.href = "proyecto.html";
});

// Cancelar del alta vuelve al listado. En el modal de baja el botón usa
// su propio listener (historial), por eso se acota al formulario de alta.
if (document.getElementById("form-agregar-proyecto")) {
  document.getElementById("btn-cancelar")?.addEventListener("click", () => {
    window.location.href = "proyecto.html";
  });
}


// ---------- Funciones Backend ----------

async function getProyectos() {
  try {
    return await window.proyectoAPI.getProyectos();
  } catch (error) {
    console.error("Error al obtener proyectos:", error);
    return [];
  }
}

async function getProyectosEliminados() {
  try {
    return await window.proyectoAPI.getProyectosEliminados();
  } catch (error) {
    console.error("Error al obtener proyectos eliminados:", error);
    return [];
  }
}

async function getProyectoById(id) {
  try {
    return await window.proyectoAPI.getProyectoById(id);
  } catch (error) {
    console.error("Error al obtener proyecto por ID:", error);
    return null;
  }
}

async function getClientes() {
  try {
    return await window.api.getClientes();
  } catch (error) {
    console.error("Error al obtener clientes:", error);
    return [];
  }
}

async function getEmpleados() {
  try {
    return await window.empleadosAPI.getEmpleados();
  } catch (error) {
    console.error("Error al obtener empleados:", error);
    return [];
  }
}


// ---------- Funciones de soporte ----------

async function cargarClientes(idSeleccionado = null) {
  const select = document.getElementById("cliente") || document.getElementById("mod-cliente");
  if (!select) return;

  try {
    const clientes = await getClientes();
    const idActual = Number(idSeleccionado);
    // Solo clientes activos; se conserva el actual aunque esté inactivo
    // para no perder la selección al modificar un proyecto existente.
    const visibles = clientes.filter(
      cli => Number(cli.activo) !== 0 || Number(cli.id_cliente) === idActual
    );

    select.innerHTML = "<option value=''>Seleccione un cliente</option>";

    visibles.forEach(cli => {
      const inactivo = Number(cli.activo) === 0;
      const opt = document.createElement("option");
      opt.value = cli.id_cliente;
      opt.textContent = `${cli.nombre} ${cli.apellido || ""}${inactivo ? " (inactivo)" : ""}`;
      select.appendChild(opt);
    });
  } catch (error) {
    console.error("Error al cargar clientes en el select:", error);
  }
}

// idsSeleccionados: array de id_empleado que ya están asignados (para
// premarcar los checkboxes al editar). Vacío en el alta.
async function cargarEmpleadosCheckboxes(contenedorId, idsSeleccionados = []) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;

  try {
    const empleados = await getEmpleados();

    if (empleados.length === 0) {
      contenedor.innerHTML = '<p class="sin-opciones">No hay empleados cargados todavía.</p>';
      return;
    }

    contenedor.innerHTML = "";
    empleados.forEach((emp) => {
      const label = document.createElement("label");
      const checked = idsSeleccionados.includes(emp.id_empleado) ? "checked" : "";
      label.innerHTML = `
        <input type="checkbox" value="${emp.id_empleado}" ${checked}>
        ${emp.nombre} ${emp.apellido || ""}
      `;
      contenedor.appendChild(label);
    });
  } catch (error) {
    console.error("Error al cargar empleados en checkboxes:", error);
  }
}

// Lee los checkboxes tildados de un contenedor y devuelve los ids como números
function leerEmpleadosSeleccionados(contenedorId) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return [];
  return Array.from(contenedor.querySelectorAll("input[type='checkbox']:checked"))
    .map((cb) => parseInt(cb.value));
}


// ---------- PROYECTO: Listado ----------

const contenedorProyectos = document.getElementById("contenedor");
const esListadoProyectos = !!contenedorProyectos && !!document.getElementById("proyectos-activos");
const inputBusquedaProyectos = document.getElementById("buscar-proyecto");
const btnLimpiarProyectos = document.getElementById("limpiar-busqueda");
const toggleEliminadosProyectos = document.getElementById("mostrar-eliminados");
const countActivos = document.getElementById("proyectos-activos");
const countEliminados = document.getElementById("proyectos-eliminados");
const countSinEmpleados = document.getElementById("proyectos-sin-empleados");
const etiquetaActivos = document.getElementById("etiqueta-activos");
const etiquetaEliminados = document.getElementById("etiqueta-eliminados");
const etiquetaSinEmpleados = document.getElementById("etiqueta-sin-empleados");
const contadorProyectos = document.getElementById("contador-listado");
const errorProyectos = document.getElementById("error-msg");

const ICONO_LAPIZ_PROYECTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 20h9"></path>
  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
</svg>`;

const ICONO_CAJA_PROYECTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m7.5 4.27 9 5.15"></path>
  <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path>
  <path d="m3.3 7 8.7 5 8.7-5"></path>
  <path d="M12 22V12"></path>
</svg>`;

const ICONO_ELIMINAR_PROYECTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 6h18"></path>
  <path d="M8 6V4h8v2"></path>
  <path d="m19 6-1 14H6L5 6"></path>
  <path d="M10 11v5"></path>
  <path d="M14 11v5"></path>
</svg>`;

const ICONO_RESTAURAR_PROYECTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 3v5h5"></path>
  <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"></path>
</svg>`;

const ICONO_OBRA = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="5" y="4" width="14" height="17" rx="2"></rect>
  <path d="M9 4V3h6v1"></path>
  <path d="M9 10h6"></path>
  <path d="M9 14h6"></path>
  <path d="M9 18h4"></path>
</svg>`;

// Normaliza para buscar sin distinguir mayúsculas ni acentos
function normalizarTextoProyecto(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escaparHtmlProyecto(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[caracter]));
}

function formatearCostoProyecto(valor) {
  if (valor === null || valor === undefined || valor === "") return "—";
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "—";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(numero);
}

function formatearFechaProyecto(valor) {
  const texto = String(valor ?? "").trim();
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return texto || "—";
  return `${partes[3]}/${partes[2]}/${partes[1]}`;
}

function formatearDuracionProyecto(valor) {
  const dias = Number(valor);
  if (!Number.isFinite(dias) || dias <= 0) return "Sin duración";
  return `${dias} ${dias === 1 ? "día" : "días"}`;
}

function obtenerEmpleadosProyecto(proyecto) {
  return String(proyecto?.empleados_nombres || "")
    .split(",")
    .map((nombre) => nombre.trim())
    .filter(Boolean);
}

function nombreClienteProyecto(proyecto) {
  const nombre = `${proyecto?.cliente_nombre || ""} ${proyecto?.cliente_apellido || ""}`.trim();
  return nombre || "Sin cliente";
}

function coincideBusquedaProyecto(proyecto, termino) {
  if (!termino) return true;
  return [
    proyecto?.tipo,
    proyecto?.codigo,
    proyecto?.direccion,
    proyecto?.cliente_nombre,
    proyecto?.cliente_apellido,
    proyecto?.empleados_nombres,
    proyecto?.fecha,
    formatearFechaProyecto(proyecto?.fecha)
  ].some((campo) => normalizarTextoProyecto(campo).includes(termino));
}

function mostrarErrorProyectos(mensaje) {
  if (!errorProyectos) return;
  if (!mensaje) {
    errorProyectos.textContent = "";
    errorProyectos.style.display = "none";
    return;
  }
  errorProyectos.textContent = mensaje;
  errorProyectos.style.display = "flex";
}

function actualizarBotonLimpiarProyectos() {
  if (btnLimpiarProyectos) btnLimpiarProyectos.hidden = !(inputBusquedaProyectos?.value || "").trim();
}

function limpiarBusquedaProyectos() {
  if (!inputBusquedaProyectos) return;
  inputBusquedaProyectos.value = "";
  inputBusquedaProyectos.focus();
  actualizarBotonLimpiarProyectos();
  cargarProyectos();
}

function crearEstadoVacioProyectos({ hayProyectos, conFiltro, incluirEliminados, hayEliminados }) {
  const caja = document.createElement("div");
  caja.className = "estado-vacio";
  caja.innerHTML = `<div class="estado-vacio-icono">${ICONO_OBRA}</div>`;

  let titulo;
  let detalle;
  let accion;
  let claseBoton = "btn-agregar";
  let alHacerClic;

  if (!hayProyectos) {
    titulo = "Todavía no hay proyectos";
    detalle = "Creá el primer proyecto para asignarle un cliente, empleados y productos.";
    accion = "Nuevo proyecto";
    alHacerClic = () => {
      window.location.href = "agregarProyecto.html";
    };
  } else if (conFiltro) {
    titulo = "No se encontraron proyectos";
    detalle = "Probá con otro tipo, cliente, código, dirección o empleado.";
    accion = "Limpiar búsqueda";
    claseBoton = "btn-secundario";
    alHacerClic = limpiarBusquedaProyectos;
  } else if (!incluirEliminados && hayEliminados) {
    titulo = "No hay proyectos activos";
    detalle = "Todos los proyectos están eliminados. Podés verlos activando «Mostrar eliminados».";
    accion = "Mostrar eliminados";
    alHacerClic = () => {
      if (toggleEliminadosProyectos) toggleEliminadosProyectos.checked = true;
      cargarProyectos();
    };
  } else {
    titulo = "No hay proyectos para mostrar";
    detalle = "Probá actualizando el listado.";
    accion = "Actualizar";
    claseBoton = "btn-secundario";
    alHacerClic = () => cargarProyectos();
  }

  const encabezado = document.createElement("h2");
  encabezado.textContent = titulo;

  const texto = document.createElement("p");
  texto.textContent = detalle;

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = claseBoton;
  boton.textContent = accion;
  boton.addEventListener("click", alHacerClic);

  caja.append(encabezado, texto, boton);
  return caja;
}

function actualizarResumenProyectos({ activos, eliminados, sinEmpleados, visibles, total }) {
  if (countActivos) countActivos.textContent = activos;
  if (countEliminados) countEliminados.textContent = eliminados;
  if (countSinEmpleados) countSinEmpleados.textContent = sinEmpleados;
  if (etiquetaActivos) etiquetaActivos.textContent = activos === 1 ? "activo" : "activos";
  if (etiquetaEliminados) etiquetaEliminados.textContent = eliminados === 1 ? "eliminado" : "eliminados";
  if (etiquetaSinEmpleados) etiquetaSinEmpleados.textContent = sinEmpleados === 1 ? "sin empleado" : "sin empleados";
  if (contadorProyectos) {
    const sustantivo = total === 1 ? "proyecto" : "proyectos";
    contadorProyectos.textContent = `Mostrando ${visibles} de ${total} ${sustantivo}`;
  }
}

function crearFilaProyecto(proyecto, eliminado) {  const empleados = obtenerEmpleadosProyecto(proyecto);
  const chipsEmpleados = empleados.length
    ? `<span class="empleados-lista">${empleados
        .map((nombre) => `<span class="chip chip-empleado">${escaparHtmlProyecto(nombre)}</span>`)
        .join("")}</span>`
    : '<span class="dato-vacio">Sin empleados</span>';

  const etiquetaEliminado = eliminado
    ? '<span class="etiqueta-eliminado">Eliminado</span>'
    : "";

  const acciones = eliminado
    ? `<button type="button" class="btn-restaurar" value="${proyecto.id_proyecto}" title="Restaurar proyecto">
        ${ICONO_RESTAURAR_PROYECTO}
        <span>Restaurar</span>
      </button>`
    : `<button type="button" class="btn-editar" value="${proyecto.id_proyecto}" title="Editar proyecto">
        ${ICONO_LAPIZ_PROYECTO}
        <span>Editar</span>
      </button>
      <button type="button" class="btn-productos" value="${proyecto.id_proyecto}" title="Ver productos del proyecto">
        ${ICONO_CAJA_PROYECTO}
        <span>Productos</span>
      </button>
      <button type="button" class="btn-eliminar-proyecto" value="${proyecto.id_proyecto}" title="Eliminar proyecto">
        ${ICONO_ELIMINAR_PROYECTO}
        <span>Eliminar</span>
      </button>`;

  const fila = document.createElement("tr");
  fila.className = "fila-proyecto" + (eliminado ? " fila-eliminada" : "");
  fila.id = `proyecto-${proyecto.id_proyecto}`;

  fila.innerHTML = `
    <td class="celda-proyecto" data-label="Proyecto">
      <span class="proyecto-linea">
        <span class="proyecto-tipo">${escaparHtmlProyecto(proyecto.tipo || "Sin tipo")}</span>
        ${etiquetaEliminado}
      </span>
      <span class="proyecto-codigo">${escaparHtmlProyecto(proyecto.codigo || "Sin código")}</span>
    </td>
    <td class="celda-cliente" data-label="Cliente">${escaparHtmlProyecto(nombreClienteProyecto(proyecto))}</td>
    <td data-label="Empleados">${chipsEmpleados}</td>
    <td class="celda-direccion" data-label="Dirección">${escaparHtmlProyecto(proyecto.direccion || "—")}</td>
    <td class="celda-fecha" data-label="Fecha">
      <span class="fecha-contenido">
        <span class="fecha-valor">${escaparHtmlProyecto(formatearFechaProyecto(proyecto.fecha))}</span>
        <span class="fecha-duracion">${escaparHtmlProyecto(formatearDuracionProyecto(proyecto.duracion))}</span>
      </span>
    </td>
    <td class="celda-costo" data-label="Costo">${escaparHtmlProyecto(formatearCostoProyecto(proyecto.costo))}</td>
    <td class="celda-acciones">
      ${acciones}
    </td>
  `;

  return fila;
}

function crearTablaProyectos(registros) {
  const tabla = document.createElement("table");
  tabla.className = "tabla-proyectos";
  tabla.innerHTML = `
    <caption class="sr-only">Listado de proyectos</caption>
    <thead>
      <tr>
        <th scope="col">Proyecto</th>
        <th scope="col">Cliente</th>
        <th scope="col">Empleados</th>
        <th scope="col" class="celda-direccion">Dirección</th>
        <th scope="col" class="celda-fecha">Fecha</th>
        <th scope="col" class="celda-costo">Costo</th>
        <th scope="col">Acciones</th>
      </tr>
    </thead>
  `;

  const cuerpo = document.createElement("tbody");
  registros.forEach(({ proyecto, eliminado }) => cuerpo.appendChild(crearFilaProyecto(proyecto, eliminado)));
  tabla.appendChild(cuerpo);

  return tabla;
}

async function restaurarProyecto(id, boton) {
  const confirmado = window.confirm("¿Restaurar este proyecto? Volverá al listado de activos.");
  if (!confirmado) return;

  try {
    if (boton) boton.disabled = true;
    await window.proyectoAPI.reactivarProyecto(id);
    await cargarProyectos();
  } catch (error) {
    console.error("Error al restaurar proyecto:", error);
    mostrarErrorProyectos("No se pudo restaurar el proyecto. Intentá de nuevo.");
    if (boton) boton.disabled = false;
  }
}

function conectarAccionesProyectos() {
  contenedorProyectos.querySelectorAll(".btn-editar").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `modificarProyecto.html?id=${btn.value}`;
    });
  });

  contenedorProyectos.querySelectorAll(".btn-productos").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `productosProyecto.html?id=${btn.value}`;
    });
  });

  contenedorProyectos.querySelectorAll(".btn-eliminar-proyecto").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `eliminarProyecto.html?id=${btn.value}`;
    });
  });

  contenedorProyectos.querySelectorAll(".btn-restaurar").forEach((btn) => {
    btn.addEventListener("click", () => restaurarProyecto(btn.value, btn));
  });
}

async function cargarProyectos() {
  if (!esListadoProyectos) return;

  try {

    mostrarErrorProyectos("");
    const incluirEliminados = !!toggleEliminadosProyectos?.checked;
    const [activos, eliminados] = await Promise.all([
      getProyectos(),
      getProyectosEliminados()
    ]);

    const registros = activos.map((proyecto) => ({ proyecto, eliminado: false }));
    if (incluirEliminados) {
      eliminados.forEach((proyecto) => registros.push({ proyecto, eliminado: true }));
    }

    const termino = normalizarTextoProyecto((inputBusquedaProyectos?.value || "").trim());
    const visibles = termino
      ? registros.filter(({ proyecto }) => coincideBusquedaProyecto(proyecto, termino))
      : registros;
    const sinEmpleados = activos.filter(
      (proyecto) => obtenerEmpleadosProyecto(proyecto).length === 0
    ).length;

    actualizarResumenProyectos({
      activos: activos.length,
      eliminados: eliminados.length,
      sinEmpleados,
      visibles: visibles.length,
      total: activos.length + eliminados.length
    });
    actualizarBotonLimpiarProyectos();

    contenedorProyectos.innerHTML = "";

    if (visibles.length === 0) {
      contenedorProyectos.appendChild(crearEstadoVacioProyectos({
        hayProyectos: activos.length + eliminados.length > 0,
        conFiltro: !!termino,
        incluirEliminados,
        hayEliminados: eliminados.length > 0
      }));
      return;
    }

    contenedorProyectos.appendChild(crearTablaProyectos(visibles));
    conectarAccionesProyectos();

  } catch (error) {

    mostrarErrorProyectos("No se pudieron cargar los proyectos.");
    console.error("Error al cargar proyectos:", error);

  }
}

if (esListadoProyectos) {
  const alCambiarBusqueda = () => {
    actualizarBotonLimpiarProyectos();
    cargarProyectos();
  };

  inputBusquedaProyectos?.addEventListener("input", alCambiarBusqueda);
  inputBusquedaProyectos?.addEventListener("search", alCambiarBusqueda);
  btnLimpiarProyectos?.addEventListener("click", limpiarBusquedaProyectos);
  toggleEliminadosProyectos?.addEventListener("change", () => cargarProyectos());
}


// ---------- PROYECTO: Validaciones de formulario ----------

// Campos del proyecto en el orden en que aparecen en los formularios.
// El prefijo "mod-" se usa en modificarProyecto.html.
const CAMPOS_PROYECTO = [
  "cliente",
  "tipo",
  "direccion",
  "costo",
  "duracion",
  "fecha",
  "codigo"
];

// Reglas por campo. Los valores llegan recortados con trim.
const REGLAS_PROYECTO = {
  cliente: (valor) => valor !== "",
  tipo: (valor) => valor.length >= 3 && valor.length <= 80 && /\p{L}/u.test(valor),
  direccion: (valor) => valor.length >= 3 && valor.length <= 100 && /\p{L}/u.test(valor),
  costo: (valor) => valor !== "" && Number.isFinite(Number(valor)) && Number(valor) >= 0,
  duracion: (valor) => valor !== "" && Number.isInteger(Number(valor)) && Number(valor) >= 0,
  fecha: (valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor),
  codigo: (valor) => valor === "" || (valor.length >= 2 && valor.length <= 30)
};

// Mensajes por defecto de cada campo.
const MENSAJES_PROYECTO = {
  cliente: "Seleccioná un cliente.",
  tipo: "Ingresá un tipo de proyecto (3 a 80 caracteres).",
  direccion: "Ingresá una dirección (3 a 100 caracteres).",
  costo: "Ingresá un costo válido (0 o mayor).",
  duracion: "Ingresá una duración válida (0 días o más).",
  fecha: "Seleccioná una fecha válida.",
  codigo: "El código debe tener entre 2 y 30 caracteres."
};

// Fecha de hoy en formato YYYY-MM-DD, armada con la fecha local para no
// correrse un día por la conversión a UTC.
function fechaHoyISO() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function limpiarMensajeCampoProyecto(id) {
  const err = document.getElementById(`err-${id}`);
  if (!err) return;
  err.textContent = MENSAJES_PROYECTO[id.replace(/^mod-/, "")] || "";
}

function setErrorProyecto(id, mensaje) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove("valid");
  input.classList.add("error");
  input.setAttribute("aria-invalid", "true");

  // Re-dispara la animación de sacudida
  input.style.animation = "none";
  void input.offsetHeight;
  input.style.animation = "";

  if (err) {
    err.textContent = mensaje || MENSAJES_PROYECTO[id.replace(/^mod-/, "")] || "";
    err.classList.add("visible");
  }
}

function setValidProyecto(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove("error");
  input.classList.add("valid");
  input.removeAttribute("aria-invalid");

  if (err) {
    limpiarMensajeCampoProyecto(id);
    err.classList.remove("visible");
  }
}

// Deja el campo sin estado visual (por ejemplo, un opcional vacío).
function limpiarEstadoCampoProyecto(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove("error", "valid");
  input.removeAttribute("aria-invalid");

  if (err) {
    limpiarMensajeCampoProyecto(id);
    err.classList.remove("visible");
  }
}

// Mensaje especial cuando la fecha del alta es anterior a hoy.
function mensajeErrorProyecto(id, valor) {
  const campo = id.replace(/^mod-/, "");
  if (campo === "fecha" && !id.startsWith("mod-") && valor && valor < fechaHoyISO()) {
    return "La fecha no puede ser anterior a hoy.";
  }
  return "";
}

function validarCampoProyecto(id) {
  const input = document.getElementById(id);
  if (!input) return true;

  const campo = id.replace(/^mod-/, "");
  const valor = String(input.value ?? "").trim();
  const regla = REGLAS_PROYECTO[campo];
  let valido = !!regla && regla(valor);

  // En el alta no se permiten fechas anteriores a hoy.
  if (valido && campo === "fecha" && !id.startsWith("mod-")) {
    valido = valor >= fechaHoyISO();
  }

  if (valido) {
    // El código es opcional: si está vacío no se marca ni en verde ni en rojo.
    if (campo === "codigo" && valor === "") {
      limpiarEstadoCampoProyecto(id);
    } else {
      setValidProyecto(id);
    }
  } else {
    setErrorProyecto(id, mensajeErrorProyecto(id, valor));
  }

  return valido;
}

// Valida todos los campos del formulario visible. `prefijo` es "" para el
// alta y "mod-" para la modificación.
function validarFormularioProyecto(prefijo = "") {
  let valido = true;
  let primerInvalido = null;

  CAMPOS_PROYECTO.forEach((campo) => {
    const id = `${prefijo}${campo}`;
    if (!document.getElementById(id)) return;

    if (!validarCampoProyecto(id)) {
      valido = false;
      if (!primerInvalido) primerInvalido = document.getElementById(id);
    }
  });

  if (primerInvalido) primerInvalido.focus();
  return valido;
}

function inicializarValidacionesProyecto(prefijo = "") {
  // En el alta, el selector de fecha no deja elegir días anteriores a hoy.
  if (!prefijo) {
    const fecha = document.getElementById("fecha");
    if (fecha) fecha.min = fechaHoyISO();
  }

  CAMPOS_PROYECTO.forEach((campo) => {
    const input = document.getElementById(`${prefijo}${campo}`);
    if (!input) return;

    input.addEventListener("blur", () => validarCampoProyecto(input.id));
    input.addEventListener("input", () => {
      mostrarErrorFormulario("");
      if (input.classList.contains("error")) validarCampoProyecto(input.id);
    });
    input.addEventListener("change", () => {
      mostrarErrorFormulario("");
      if (input.classList.contains("error")) validarCampoProyecto(input.id);
    });
  });
}

// Aviso superior del formulario para errores del backend.
function mostrarErrorFormulario(mensaje) {
  const aviso = document.getElementById("mensaje-error");
  if (!aviso) return;

  if (!mensaje) {
    aviso.textContent = "";
    aviso.style.display = "none";
    return;
  }

  aviso.textContent = mensaje;
  aviso.style.display = "flex";
}


// ---------- PROYECTO: Agregar ----------

async function createProyecto() {
  const nuevoProyecto = {
    tipo: document.getElementById("tipo")?.value || "",
    direccion: document.getElementById("direccion")?.value || "",
    costo: parseFloat(document.getElementById("costo")?.value) || 0,
    duracion: parseInt(document.getElementById("duracion")?.value) || 0,
    fecha: document.getElementById("fecha")?.value || "",
    codigo: document.getElementById("codigo")?.value || "",
    id_cliente: parseInt(document.getElementById("cliente")?.value) || null,
    empleados: leerEmpleadosSeleccionados("empleados-checkboxes")
  };

  try {
    await window.proyectoAPI.guardarProyecto(nuevoProyecto);
    window.location.href = "proyecto.html";
  } catch (error) {
    console.error("Error al crear proyecto:", error);
    mostrarErrorFormulario("No se pudo guardar el proyecto. Intentá de nuevo.");
  }
}

function initFormSubmitProyecto() {
  const form = document.getElementById("form-agregar-proyecto");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validarFormularioProyecto()) return;
    createProyecto();
  });
}


// ---------- PROYECTO: Modificar ----------

async function updateProyecto() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) return console.error("ID de proyecto no proporcionado en la URL");

  const proyectoActualizado = {
    tipo: document.getElementById("mod-tipo")?.value || "",
    direccion: document.getElementById("mod-direccion")?.value || "",
    costo: parseFloat(document.getElementById("mod-costo")?.value) || 0,
    duracion: parseInt(document.getElementById("mod-duracion")?.value) || 0,
    fecha: document.getElementById("mod-fecha")?.value || "",
    codigo: document.getElementById("mod-codigo")?.value || "",
    id_cliente: parseInt(document.getElementById("mod-cliente")?.value) || null,
    empleados: leerEmpleadosSeleccionados("mod-empleados-checkboxes")
  };

  try {
    await window.proyectoAPI.updateProyecto(id, proyectoActualizado);
    window.location.href = "proyecto.html";
  } catch (error) {
    console.error("Error al actualizar proyecto:", error);
    mostrarErrorFormulario("No se pudo guardar el proyecto. Intentá de nuevo.");
  }
}

async function obtenerProyectoPorId() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) throw new Error("ID no proporcionado en la URL");

  return await getProyectoById(id);
}

function rellenarFormularioProyecto(proyecto) {
  if (!proyecto) return;
  document.getElementById("mod-tipo").value = proyecto.tipo || "";
  document.getElementById("mod-direccion").value = proyecto.direccion || "";
  document.getElementById("mod-costo").value = proyecto.costo || "";
  document.getElementById("mod-duracion").value = proyecto.duracion || "";
  document.getElementById("mod-fecha").value = proyecto.fecha || "";
  document.getElementById("mod-codigo").value = proyecto.codigo || "";
  document.getElementById("mod-cliente").value = proyecto.id_cliente || "";
}

function initFormSubmitModificarProyecto() {
  document.getElementById("btn-guardar")?.addEventListener("click", (e) => {
    e.preventDefault();
    if (!validarFormularioProyecto("mod-")) return;
    updateProyecto();
  });

  document.getElementById("btn-eliminar")?.addEventListener("click", (e) => {
    e.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) {
      window.location.href = `eliminarProyecto.html?id=${id}`;
    } else {
      alert("No se encontró el proyecto para eliminar.");
    }
  });
}


// ---------- PROYECTO: Eliminar ----------


// ---------------------------- INICIALIZACIÓN ----------------------------

document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("proyecto.html")) {
    await cargarProyectos();
  }

  if (pathname.includes("agregarProyecto.html")) {
    await cargarClientes();
    await cargarEmpleadosCheckboxes("empleados-checkboxes");
    inicializarValidacionesProyecto();
    initFormSubmitProyecto();
  }

  if (pathname.includes("modificarProyecto.html")) {
    const proyecto = await obtenerProyectoPorId();
    await cargarClientes(proyecto?.id_cliente || null);
    if (proyecto) {
      rellenarFormularioProyecto(proyecto);
      const idsAsignados = (proyecto.empleados || []).map((e) => e.id_empleado);
      await cargarEmpleadosCheckboxes("mod-empleados-checkboxes", idsAsignados);
    }
    inicializarValidacionesProyecto("mod-");
    initFormSubmitModificarProyecto();
  }

  if (pathname.includes("eliminarProyecto.html")) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    document.getElementById("btn-cancelar")?.addEventListener("click", () => {
      window.history.back();
    });

    document.getElementById("btn-confirmar")?.addEventListener("click", async () => {
      try {
        await window.proyectoAPI.eliminarProyecto(id);
        console.log("Proyecto eliminado correctamente");
        window.location.href = "proyecto.html";
      } catch (error) {
        console.error("Error al eliminar proyecto:", error);
        alert("Error al eliminar el proyecto.");
      }
    });
  }
});