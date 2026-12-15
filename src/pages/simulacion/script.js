// script.js - Funcionalidades de la vista Simulación

// ---------- Navegación ----------

// Flecha del listado -> vuelve al inicio de la aplicación
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});

document.getElementById("btn-add-simulacion")?.addEventListener("click", () => {
  window.location.href = "agregarSimulacion.html";
});

// Flecha de alta y detalle -> vuelve al listado
document.getElementById("volver-simulaciones")?.addEventListener("click", () => {
  window.location.href = "simulacion.html";
});

document.getElementById("btn-cancelar")?.addEventListener("click", () => {
  // En agregarSimulacion.html vuelve a la lista; en el modal de baja, atrás.
  if (window.location.pathname.includes("agregarSimulacion.html")) {
    window.location.href = "simulacion.html";
  } else {
    window.history.back();
  }
});

// ---------- Helpers de formato ----------

function formatearNumero(valor, decimales = 2) {
  const n = Number(valor);
  if (Number.isNaN(n)) return "-";
  return n.toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales
  });
}

// Potencia: hasta 2 decimales, sin ceros de más.
function formatearPotencia(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString("es-AR", { maximumFractionDigits: 2 });
}

// La fecha viene como "YYYY-MM-DD ..." (UTC). Se toma solo la parte de fecha
// para no correr el día por la zona horaria.
function formatearFecha(fecha) {
  const texto = String(fecha ?? "").slice(0, 10);
  const partes = texto.split("-");
  if (partes.length !== 3 || partes.some((parte) => !parte)) return "-";
  const [anio, mes, dia] = partes;
  return `${dia}/${mes}/${anio}`;
}

function escaparHtmlSimulacion(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizarTextoSimulacion(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function mostrarError(mensaje) {
  const errorDiv = document.getElementById("mensaje-error");
  if (errorDiv) {
    errorDiv.textContent = mensaje;
    errorDiv.classList.add("visible");
    errorDiv.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function limpiarError() {
  const errorDiv = document.getElementById("mensaje-error");
  if (errorDiv) {
    errorDiv.textContent = "";
    errorDiv.classList.remove("visible");
  }
}

function mostrarErrorListado(mensaje) {
  const errorDiv = document.getElementById("error-msg");
  if (errorDiv) {
    errorDiv.textContent = mensaje;
    errorDiv.classList.add("visible");
  }
}

function ocultarErrorListado() {
  const errorDiv = document.getElementById("error-msg");
  if (errorDiv) {
    errorDiv.textContent = "";
    errorDiv.classList.remove("visible");
  }
}

// ---------- Backend ----------

async function getSimulacionById(id) {
  try {
    return await window.simulacionAPI.getSimulacionById(id);
  } catch (error) {
    console.error("Error al obtener simulación por ID:", error);
    return null;
  }
}

async function getProyectosParaSelect() {
  try {
    return await window.proyectoAPI.getProyectos();
  } catch (error) {
    console.error("Error al obtener proyectos:", error);
    return [];
  }
}

// ---------- Lista (simulacion.html) ----------

const ICONO_VACIO_SIMULACION = `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="4"></circle>
  <path d="M12 2v2"></path>
  <path d="M12 20v2"></path>
  <path d="m4.93 4.93 1.41 1.41"></path>
  <path d="m17.66 17.66 1.41 1.41"></path>
  <path d="M2 12h2"></path>
  <path d="M20 12h2"></path>
  <path d="m6.34 17.66-1.41 1.41"></path>
  <path d="m19.07 4.93-1.41 1.41"></path>
</svg>`;

let simulacionesCargadas = [];
let errorCargaSimulaciones = false;

function actualizarResumen(visibles, total) {
  const contadorChip = document.getElementById("simulaciones-count");
  const etiqueta = document.getElementById("etiqueta-total");
  if (contadorChip) contadorChip.textContent = total;
  if (etiqueta) etiqueta.textContent = total === 1 ? "simulación" : "simulaciones";

  const contador = document.getElementById("contador-listado");
  if (contador) {
    if (total === 0) {
      contador.textContent = "Sin simulaciones";
    } else if (visibles === total) {
      contador.textContent = `${total} ${total === 1 ? "simulación" : "simulaciones"}`;
    } else {
      contador.textContent = `Mostrando ${visibles} de ${total}`;
    }
  }

  const input = document.getElementById("buscar-simulacion");
  const limpiar = document.getElementById("limpiar-busqueda");
  if (limpiar) limpiar.hidden = !(input?.value || "").trim();
}

function filtrarSimulaciones() {
  const termino = normalizarTextoSimulacion(
    document.getElementById("buscar-simulacion")?.value || ""
  );
  if (!termino) return simulacionesCargadas;

  return simulacionesCargadas.filter((sim) => {
    const cliente = [sim.cliente_nombre, sim.cliente_apellido].filter(Boolean).join(" ");
    const texto = normalizarTextoSimulacion(
      `${sim.codigo_proyecto || ""} ${sim.tipo_proyecto || ""} ${cliente}`
    );
    return texto.includes(termino);
  });
}

function crearCajaVaciaSimulaciones(hayFiltro) {
  const caja = document.createElement("div");
  caja.className = "estado-vacio";

  const icono = document.createElement("span");
  icono.className = "estado-vacio-icono";
  icono.innerHTML = ICONO_VACIO_SIMULACION;

  const titulo = document.createElement("h2");
  titulo.textContent = hayFiltro
    ? "No se encontraron simulaciones"
    : "Todavía no hay simulaciones";

  const texto = document.createElement("p");
  texto.textContent = hayFiltro
    ? "Probá con otro código de proyecto o nombre de cliente."
    : "Creá la primera simulación para estimar la producción y el ahorro del proyecto.";

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "btn-secundario";
  boton.textContent = hayFiltro ? "Limpiar búsqueda" : "Nueva simulación";
  boton.addEventListener("click", () => {
    if (hayFiltro) {
      const input = document.getElementById("buscar-simulacion");
      if (input) {
        input.value = "";
        input.focus();
      }
      renderSimulaciones();
    } else {
      window.location.href = "agregarSimulacion.html";
    }
  });

  caja.append(icono, titulo, texto, boton);
  return caja;
}

function crearFilaSimulacion(sim) {
  const cliente = [sim.cliente_nombre, sim.cliente_apellido].filter(Boolean).join(" ");
  const paneles = `${Number(sim.cantidad_paneles) || 0} × ${formatearPotencia(sim.potencia_panel_w)} W`;
  const produccion = formatearNumero(sim.produccion_mensual_kwh, 1);
  const ahorro = `$${formatearNumero(sim.ahorro_estimado, 2)}`;

  const fila = document.createElement("tr");
  fila.className = "fila-simulacion";
  fila.id = `simulacion-${sim.id_simulacion}`;

  fila.innerHTML = `
    <td class="celda-proyecto" data-label="Proyecto">
      <span class="proyecto-codigo">${escaparHtmlSimulacion(sim.codigo_proyecto || "Sin código")}</span>
      <span class="proyecto-tipo">${escaparHtmlSimulacion(sim.tipo_proyecto || "Proyecto")}</span>
    </td>
    <td class="celda-cliente" data-label="Cliente">${escaparHtmlSimulacion(cliente || "—")}</td>
    <td class="celda-paneles" data-label="Paneles">${escaparHtmlSimulacion(paneles)}</td>
    <td class="celda-produccion" data-label="Producción">
      <span class="chip-resultado">${produccion}<span class="unidad">kWh/mes</span></span>
    </td>
    <td class="celda-ahorro" data-label="Ahorro">
      <span class="chip-resultado ahorro">${ahorro}<span class="unidad">/mes</span></span>
    </td>
    <td class="celda-fecha" data-label="Fecha">${formatearFecha(sim.fecha)}</td>
    <td class="celda-acciones">
      <button type="button" class="btn-ver-detalle" data-id="${Number(sim.id_simulacion)}">Ver detalle</button>
      <button type="button" class="btn-eliminar-simulacion" data-id="${Number(sim.id_simulacion)}">Eliminar</button>
    </td>
  `;

  return fila;
}

function crearTablaSimulaciones(simulaciones) {
  const tabla = document.createElement("table");
  tabla.className = "tabla-simulaciones";
  tabla.innerHTML = `
    <caption class="sr-only">Listado de simulaciones</caption>
    <thead>
      <tr>
        <th scope="col">Proyecto</th>
        <th scope="col" class="col-cliente">Cliente</th>
        <th scope="col" class="col-paneles">Paneles</th>
        <th scope="col" class="col-produccion">Producción</th>
        <th scope="col" class="col-ahorro">Ahorro</th>
        <th scope="col" class="col-fecha">Fecha</th>
        <th scope="col" class="col-acciones">Acciones</th>
      </tr>
    </thead>
  `;

  const cuerpo = document.createElement("tbody");
  simulaciones.forEach((sim) => cuerpo.appendChild(crearFilaSimulacion(sim)));
  tabla.appendChild(cuerpo);

  return tabla;
}

function conectarAccionesSimulaciones() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  contenedor.querySelectorAll(".btn-ver-detalle").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `verSimulacion.html?id=${btn.dataset.id}`;
    });
  });

  contenedor.querySelectorAll(".btn-eliminar-simulacion").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `eliminarSimulacion.html?id=${btn.dataset.id}`;
    });
  });
}

function renderSimulaciones() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  const visibles = filtrarSimulaciones();
  actualizarResumen(visibles.length, simulacionesCargadas.length);

  contenedor.innerHTML = "";

  if (errorCargaSimulaciones) return;

  if (simulacionesCargadas.length === 0) {
    contenedor.appendChild(crearCajaVaciaSimulaciones(false));
    return;
  }

  if (visibles.length === 0) {
    contenedor.appendChild(crearCajaVaciaSimulaciones(true));
    return;
  }

  contenedor.appendChild(crearTablaSimulaciones(visibles));
  conectarAccionesSimulaciones();
}

async function cargarSimulaciones() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  try {
    simulacionesCargadas = await window.simulacionAPI.getSimulaciones();
    errorCargaSimulaciones = false;
    ocultarErrorListado();
  } catch (error) {
    console.error("Error al obtener simulaciones:", error);
    simulacionesCargadas = [];
    errorCargaSimulaciones = true;
    mostrarErrorListado("No se pudieron cargar las simulaciones. Intentá de nuevo.");
  }

  renderSimulaciones();
}

function inicializarBusquedaSimulaciones() {
  const input = document.getElementById("buscar-simulacion");
  const limpiar = document.getElementById("limpiar-busqueda");
  if (!input) return;

  input.addEventListener("input", renderSimulaciones);

  limpiar?.addEventListener("click", () => {
    input.value = "";
    input.focus();
    renderSimulaciones();
  });
}

// ---------- Crear (agregarSimulacion.html) ----------

const CAMPOS_SIMULACION = [
  "proyecto-simulacion",
  "cantidad-paneles",
  "potencia-panel",
  "horas-sol",
  "consumo-previo",
  "tarifa-kwh"
];

const REGLAS_SIMULACION = {
  "proyecto-simulacion": (valor) => valor !== "",
  "cantidad-paneles": (valor) => valor !== "" && Number.isInteger(Number(valor)) && Number(valor) > 0,
  "potencia-panel": (valor) => valor !== "" && Number.isFinite(Number(valor)) && Number(valor) > 0,
  "horas-sol": (valor) => {
    if (valor === "") return false;
    const n = Number(valor);
    return Number.isFinite(n) && n > 0 && n <= 24;
  },
  "consumo-previo": (valor) => valor !== "" && Number.isFinite(Number(valor)) && Number(valor) >= 0,
  "tarifa-kwh": (valor) => valor !== "" && Number.isFinite(Number(valor)) && Number(valor) >= 0
};

function setErrorCampoSimulacion(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;
  input.classList.remove("valid");
  input.classList.add("error");
  // Re-dispara la animación de sacudida
  input.style.animation = "none";
  void input.offsetHeight;
  input.style.animation = "";
  if (err) err.classList.add("visible");
}

function setValidCampoSimulacion(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;
  input.classList.remove("error");
  input.classList.add("valid");
  if (err) err.classList.remove("visible");
}

function limpiarEstadoCampoSimulacion(id) {
  document.getElementById(id)?.classList.remove("error", "valid");
  document.getElementById(`err-${id}`)?.classList.remove("visible");
}

function validarCampoSimulacion(id) {
  const input = document.getElementById(id);
  if (!input) return true;
  const valido = REGLAS_SIMULACION[id](String(input.value ?? "").trim());
  valido ? setValidCampoSimulacion(id) : setErrorCampoSimulacion(id);
  return valido;
}

function validarFormularioSimulacion() {
  let valido = true;
  let primerInvalido = null;

  CAMPOS_SIMULACION.forEach((id) => {
    if (!validarCampoSimulacion(id)) {
      valido = false;
      if (!primerInvalido) primerInvalido = document.getElementById(id);
    }
  });

  if (primerInvalido) primerInvalido.focus();
  return valido;
}

function inicializarValidacionesSimulacion() {
  CAMPOS_SIMULACION.forEach((id) => {
    const input = document.getElementById(id);
    if (!input) return;
    input.addEventListener("blur", () => validarCampoSimulacion(id));
    const alCambiar = () => {
      limpiarError();
      if (input.classList.contains("error")) validarCampoSimulacion(id);
    };
    input.addEventListener("input", alCambiar);
    input.addEventListener("change", alCambiar);
  });
}

async function cargarProyectosEnSelect(selectElement) {
  try {
    const proyectos = await getProyectosParaSelect();
    selectElement.innerHTML = '<option value="">Seleccione un Proyecto</option>';
    proyectos.forEach((p) => {
      const option = document.createElement("option");
      option.value = p.id_proyecto;
      const cliente = [p.cliente_nombre, p.cliente_apellido].filter(Boolean).join(" ");
      option.textContent = `${p.codigo || p.tipo} ${cliente ? "- " + cliente : ""}`;
      selectElement.appendChild(option);
    });
  } catch (error) {
    console.error("Error al cargar proyectos:", error);
  }
}

// Trae del proyecto la cantidad total de paneles y la potencia promedio
// ponderada (Σ cantidad×potencia / Σ cantidad), y completa los campos
// de solo lectura del formulario. Si el proyecto no tiene paneles
// asignados, avisa y deja los campos en 0.
async function autocompletarPanelesDesdeProyecto(idProyecto) {
  const inputCantidad = document.getElementById("cantidad-paneles");
  const inputPotencia = document.getElementById("potencia-panel");

  limpiarError();
  limpiarEstadoCampoSimulacion("cantidad-paneles");
  limpiarEstadoCampoSimulacion("potencia-panel");

  if (!idProyecto) {
    inputCantidad.value = "";
    inputPotencia.value = "";
    return;
  }

  try {
    const datos = await window.productoProyectoAPI.getPanelesProyecto(Number(idProyecto));
    inputCantidad.value = datos?.cantidad_paneles || 0;
    inputPotencia.value = datos?.potencia_panel_w
      ? Number(datos.potencia_panel_w).toFixed(2)
      : 0;

    if (!datos?.cantidad_paneles) {
      mostrarError("Este proyecto no tiene paneles solares asignados todavía. Asignalos antes de simular.");
    }
  } catch (error) {
    console.error("Error al obtener paneles del proyecto:", error);
    mostrarError("No se pudieron obtener los paneles del proyecto.");
  }
}

function initSelectorProyectoSimulacion(selectElement) {
  selectElement?.addEventListener("change", () => {
    autocompletarPanelesDesdeProyecto(selectElement.value);
  });
}

async function crearSimulacion() {
  limpiarError();

  if (!validarFormularioSimulacion()) return;

  const idProyecto = parseInt(document.getElementById("proyecto-simulacion")?.value) || null;
  const cantidadPaneles = parseInt(document.getElementById("cantidad-paneles")?.value) || 0;
  const potenciaPanel = parseFloat(document.getElementById("potencia-panel")?.value) || 0;
  const horasSol = parseFloat(document.getElementById("horas-sol")?.value) || 0;
  const consumoPrevio = parseFloat(document.getElementById("consumo-previo")?.value) || 0;
  const tarifa = parseFloat(document.getElementById("tarifa-kwh")?.value) || 0;

  const datos = {
    id_proyecto: idProyecto,
    cantidad_paneles: cantidadPaneles,
    potencia_panel_w: potenciaPanel,
    horas_sol_dia: horasSol,
    consumo_previo_kwh: consumoPrevio,
    tarifa_kwh: tarifa
  };

  try {
    const resultado = await window.simulacionAPI.addSimulacion(datos);
    window.location.href = `verSimulacion.html?id=${resultado.id_simulacion}`;
  } catch (error) {
    console.error("Error al crear simulación:", error);
    mostrarError("No se pudo crear la simulación. Intentá de nuevo.");
  }
}

function initFormAgregar() {
  const form = document.getElementById("form-agregar-simulacion");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    crearSimulacion();
  });
}

// ---------- Detalle (verSimulacion.html) ----------

function setTexto(id, valor) {
  const el = document.getElementById(id);
  if (el) el.textContent = valor;
}

async function cargarDetalle() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    console.error("ID de simulación no proporcionado en la URL");
    return;
  }

  const sim = await getSimulacionById(id);
  if (!sim) {
    console.error("No se encontró la simulación - ID inválido");
    return;
  }

  setTexto("det-subtitulo", sim.codigo_proyecto
    ? `Proyecto ${sim.codigo_proyecto}`
    : "Producción y ahorro estimados");

  setTexto("det-produccion", formatearNumero(sim.produccion_mensual_kwh, 1));
  setTexto("det-ahorro", `$${formatearNumero(sim.ahorro_estimado, 2)}`);

  setTexto("det-codigo-proyecto", sim.codigo_proyecto || "-");
  setTexto("det-tipo-proyecto", sim.tipo_proyecto || "-");
  const cliente = [sim.cliente_nombre, sim.cliente_apellido].filter(Boolean).join(" ");
  setTexto("det-cliente", cliente || "-");
  setTexto("det-fecha", formatearFecha(sim.fecha));

  setTexto("det-cantidad-paneles", sim.cantidad_paneles);
  setTexto("det-potencia-panel", `${formatearPotencia(sim.potencia_panel_w)} W`);
  setTexto("det-horas-sol", sim.horas_sol_dia);
  setTexto("det-consumo-previo", `${formatearNumero(sim.consumo_previo_kwh, 2)} kWh`);
  setTexto("det-tarifa", `$${formatearNumero(sim.tarifa_kwh, 2)}`);

  // Botón Eliminar en el header del detalle
  document.getElementById("btn-eliminar")?.addEventListener("click", () => {
    window.location.href = `eliminarSimulacion.html?id=${id}`;
  });
}

// ---------- Eliminar (eliminarSimulacion.html) ----------

function mostrarAvisoEliminar(mensaje) {
  const aviso = document.getElementById("eliminar-aviso");
  if (!aviso) return;
  aviso.textContent = mensaje;
  aviso.hidden = false;
}

function ocultarAvisoEliminar() {
  const aviso = document.getElementById("eliminar-aviso");
  if (!aviso) return;
  aviso.textContent = "";
  aviso.hidden = true;
}

function initFormEliminar() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  const form = document.getElementById("form-eliminar-simulacion");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarAvisoEliminar();

    if (!id) {
      mostrarAvisoEliminar("No se encontró la simulación a eliminar.");
      return;
    }

    try {
      await window.simulacionAPI.deleteSimulacion(id);
      window.location.href = "simulacion.html";
    } catch (error) {
      console.error("Error al eliminar simulación:", error);
      mostrarAvisoEliminar("No se pudo eliminar la simulación. Intentá de nuevo.");
    }
  });
}

// ---------------------------- INICIALIZACIÓN ----------------------------
document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("simulacion.html")) {
    await cargarSimulaciones();
    inicializarBusquedaSimulaciones();
  }
  if (pathname.includes("agregarSimulacion.html")) {
    const selectProyecto = document.getElementById("proyecto-simulacion");
    await cargarProyectosEnSelect(selectProyecto);
    initSelectorProyectoSimulacion(selectProyecto);
    inicializarValidacionesSimulacion();
    initFormAgregar();
  }
  if (pathname.includes("verSimulacion.html")) {
    await cargarDetalle();
  }
  if (pathname.includes("eliminarSimulacion.html")) {
    initFormEliminar();
  }
});
