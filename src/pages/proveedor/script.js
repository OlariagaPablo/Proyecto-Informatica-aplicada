// script.js - Funcionalidades de la vista Proveedores

// ---------- Navegación ----------

// Botón "home" del listado -> vuelve al index
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});

// Flecha de volver de alta y modificación -> vuelve a la lista
document.getElementById("volver-proveedores")?.addEventListener("click", () => {
  window.location.href = "proveedor.html";
});

// Botón "+ Agregar" -> va a agregarProveedor.html
document.getElementById("btn-add-proveedor")?.addEventListener("click", () => {
  window.location.href = "agregarProveedor.html";
});

// Botón "Cancelar" en agregarProveedor.html -> vuelve a la lista
document.getElementById("btn-cancelar")?.addEventListener("click", () => {
  window.location.href = "proveedor.html";
});


// ---------- Funciones Backend ----------

async function getProveedores() {
  return await window.proveedorAPI.getProveedores();
}

async function getProveedorById(id) {
  try {
    return await window.proveedorAPI.getProveedorById(id);
  } catch (error) {
    console.error("Error al obtener proveedor por ID:", error);
    return null;
  }
}

async function desactivarProveedor(id) {
  if (!id) throw new Error("No se encontró el ID del proveedor en la URL.");
  return await window.proveedorAPI.desactivarProveedor(id);
}

async function reactivarProveedor(id) {
  if (!id) throw new Error("No se encontró el ID del proveedor en la URL.");
  return await window.proveedorAPI.reactivarProveedor(id);
}


// ---------- Funciones de soporte UI ----------

async function obtenerProveedorPorId() {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) throw new Error("ID de proveedor no proporcionado en la URL");
    const proveedor = await getProveedorById(id);
    return proveedor;
  } catch (error) {
    console.error("Error al obtener proveedor por ID:", error);
    return null;
  }
}

// ---------- PROVEEDORES: Listado ----------

const contenedorProveedores = document.getElementById("contenedor");
const esListadoProveedores = !!contenedorProveedores && !!document.getElementById("proveedores-activos");
const inputBusquedaProveedores = document.getElementById("buscar-proveedor");
const btnLimpiarProveedores = document.getElementById("limpiar-busqueda");
const toggleInactivosProveedores = document.getElementById("mostrar-inactivos");
const activosProveedores = document.getElementById("proveedores-activos");
const inactivosProveedores = document.getElementById("proveedores-inactivos");
const etiquetaActivosProveedores = document.getElementById("etiqueta-activos");
const etiquetaInactivosProveedores = document.getElementById("etiqueta-inactivos");
const contadorProveedores = document.getElementById("contador-listado");
const errorProveedores = document.getElementById("error-msg");

const ICONO_LAPIZ_PROVEEDOR = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 20h9"></path>
  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
</svg>`;

const ICONO_DESACTIVAR_PROVEEDOR = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 3v9"></path>
  <path d="M18.4 6.6a9 9 0 1 1-12.8 0"></path>
</svg>`;

const ICONO_REACTIVAR_PROVEEDOR = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 3v5h5"></path>
  <path d="M3.05 13a9 9 0 1 0 2.13-5.36L3 8"></path>
</svg>`;

const ICONO_CAMION = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>
  <path d="M15 18H9"></path>
  <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path>
  <circle cx="17" cy="18" r="2"></circle>
  <circle cx="7" cy="18" r="2"></circle>
</svg>`;

// Normaliza para buscar sin distinguir mayúsculas ni acentos
function normalizarTextoProveedor(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escaparHtmlProveedor(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[caracter]));
}

function coincideBusquedaProveedor(proveedor, termino) {
  if (!termino) return true;
  return [
    proveedor?.nombre,
    proveedor?.email,
    proveedor?.telefono,
    proveedor?.direccion,
    proveedor?.codigo_postal
  ].some((campo) => normalizarTextoProveedor(campo).includes(termino));
}

function mostrarErrorProveedores(mensaje) {
  if (!errorProveedores) return;
  if (!mensaje) {
    errorProveedores.textContent = "";
    errorProveedores.style.display = "none";
    return;
  }
  errorProveedores.textContent = mensaje;
  errorProveedores.style.display = "flex";
}

function actualizarBotonLimpiarProveedores() {
  if (btnLimpiarProveedores) btnLimpiarProveedores.hidden = !(inputBusquedaProveedores?.value || "").trim();
}

function limpiarBusquedaProveedores() {
  if (!inputBusquedaProveedores) return;
  inputBusquedaProveedores.value = "";
  inputBusquedaProveedores.focus();
  actualizarBotonLimpiarProveedores();
  cargarProveedores();
}

function actualizarResumenProveedores({ activos, inactivos, visibles, incluirInactivos }) {
  if (activosProveedores) activosProveedores.textContent = activos;
  if (inactivosProveedores) inactivosProveedores.textContent = inactivos;
  if (etiquetaActivosProveedores) etiquetaActivosProveedores.textContent = activos === 1 ? "activo" : "activos";
  if (etiquetaInactivosProveedores) etiquetaInactivosProveedores.textContent = inactivos === 1 ? "inactivo" : "inactivos";

  if (!contadorProveedores) return;

  const total = incluirInactivos ? activos + inactivos : activos;
  const sustantivo = total === 1 ? "proveedor" : "proveedores";
  const sufijo = incluirInactivos ? "" : (total === 1 ? " activo" : " activos");
  contadorProveedores.textContent = `Mostrando ${visibles} de ${total} ${sustantivo}${sufijo}`;
}

function crearEstadoVacioProveedores({ hayProveedores, conFiltro, incluirInactivos, hayInactivos }) {
  const caja = document.createElement("div");
  caja.className = "estado-vacio";
  caja.innerHTML = `<div class="estado-vacio-icono">${ICONO_CAMION}</div>`;

  const encabezado = document.createElement("h2");
  const texto = document.createElement("p");
  const boton = document.createElement("button");
  boton.type = "button";

  if (!hayProveedores) {
    encabezado.textContent = "Todavía no hay proveedores";
    texto.textContent = "Cargá el primer proveedor para poder asignarlo a los productos.";
    boton.className = "btn-agregar";
    boton.textContent = "Nuevo proveedor";
    boton.addEventListener("click", () => {
      window.location.href = "agregarProveedor.html";
    });
  } else if (conFiltro) {
    encabezado.textContent = "No se encontraron proveedores";
    texto.textContent = "Probá con otro nombre, correo, teléfono, dirección o código postal.";
    boton.className = "btn-secundario";
    boton.textContent = "Limpiar filtros";
    boton.addEventListener("click", limpiarBusquedaProveedores);
  } else if (!incluirInactivos && hayInactivos) {
    encabezado.textContent = "No hay proveedores activos";
    texto.textContent = "Todos los proveedores están desactivados. Podés verlos activando “Mostrar inactivos”.";
    boton.className = "btn-secundario";
    boton.textContent = "Mostrar inactivos";
    boton.addEventListener("click", () => {
      if (toggleInactivosProveedores) toggleInactivosProveedores.checked = true;
      cargarProveedores();
    });
  } else {
    encabezado.textContent = "No se encontraron proveedores";
    texto.textContent = "Probá cambiando los filtros del listado.";
    boton.className = "btn-secundario";
    boton.textContent = "Limpiar filtros";
    boton.addEventListener("click", limpiarBusquedaProveedores);
  }

  caja.append(encabezado, texto, boton);
  return caja;
}

function crearFilaProveedor(proveedor) {
  const lineasContacto = [
    proveedor?.email ? `<span class="contacto-linea">${escaparHtmlProveedor(proveedor.email)}</span>` : "",
    proveedor?.telefono ? `<span class="contacto-linea">${escaparHtmlProveedor(proveedor.telefono)}</span>` : ""
  ].filter(Boolean);

  const contacto = lineasContacto.length
    ? lineasContacto.join("")
    : '<span class="contacto-linea contacto-vacio">Sin contacto</span>';

  const inactivo = Number(proveedor?.activo) === 0;

  const productos = Number(proveedor?.productos_count) || 0;
  const textoProductos = productos === 0
    ? "Sin productos"
    : productos === 1
      ? "1 producto"
      : `${productos} productos`;
  const claseProductos = productos > 0
    ? "proveedor-productos"
    : "proveedor-productos proveedor-productos-vacio";

  const chipEstado = `<span class="chip ${inactivo ? "chip-inactivo" : "chip-activo"}">
      <span class="chip-dot" aria-hidden="true"></span>${inactivo ? "Inactivo" : "Activo"}
    </span>`;

  const accionEstado = inactivo
    ? `<button type="button" class="btn-reactivar-proveedor" value="${proveedor.id_proveedor}" title="Reactivar proveedor">
        ${ICONO_REACTIVAR_PROVEEDOR}
        <span>Reactivar</span>
      </button>`
    : `<button type="button" class="btn-desactivar-proveedor" value="${proveedor.id_proveedor}" title="Desactivar proveedor">
        ${ICONO_DESACTIVAR_PROVEEDOR}
        <span>Desactivar</span>
      </button>`;

  const fila = document.createElement("tr");
  fila.className = "fila-proveedor" + (inactivo ? " proveedor-inactivo" : "");
  fila.id = `proveedor-${proveedor.id_proveedor}`;

  fila.innerHTML = `
    <td class="celda-proveedor" data-label="Proveedor">
      <span class="proveedor-identidad">
        <span class="proveedor-nombre">${escaparHtmlProveedor(proveedor.nombre || "Sin nombre")}</span>
        ${chipEstado}
      </span>
      <span class="${claseProductos}">${escaparHtmlProveedor(textoProductos)}</span>
    </td>
    <td class="celda-contacto" data-label="Contacto">
      <span class="contacto-contenido">${contacto}</span>
    </td>
    <td class="celda-direccion" data-label="Dirección">${escaparHtmlProveedor(proveedor.direccion || "—")}</td>
    <td class="celda-codigo-postal" data-label="Código postal">${escaparHtmlProveedor(proveedor.codigo_postal || "—")}</td>
    <td class="celda-acciones">
      <button type="button" class="btn-editar" value="${proveedor.id_proveedor}" title="Editar proveedor">
        ${ICONO_LAPIZ_PROVEEDOR}
        <span>Editar</span>
      </button>
      ${accionEstado}
    </td>
  `;

  return fila;
}

function crearTablaProveedores(proveedores) {
  const tabla = document.createElement("table");
  tabla.className = "tabla-proveedores";
  tabla.innerHTML = `
    <caption class="sr-only">Listado de proveedores</caption>
    <thead>
      <tr>
        <th scope="col">Proveedor</th>
        <th scope="col" class="celda-contacto">Contacto</th>
        <th scope="col" class="celda-direccion">Dirección</th>
        <th scope="col" class="celda-codigo-postal">Código postal</th>
        <th scope="col" class="celda-acciones">Acciones</th>
      </tr>
    </thead>
  `;

  const cuerpo = document.createElement("tbody");
  proveedores.forEach((proveedor) => cuerpo.appendChild(crearFilaProveedor(proveedor)));
  tabla.appendChild(cuerpo);

  return tabla;
}

function conectarAccionesProveedores() {
  contenedorProveedores.querySelectorAll(".btn-editar").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `modificarProveedor.html?id=${btn.value}`;
    });
  });

  contenedorProveedores.querySelectorAll(".btn-desactivar-proveedor").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `eliminarProveedor.html?id=${btn.value}`;
    });
  });

  contenedorProveedores.querySelectorAll(".btn-reactivar-proveedor").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      try {
        await reactivarProveedor(btn.value);
        await cargarProveedores();
      } catch (error) {
        console.error("Error al reactivar proveedor:", error);
        mostrarErrorProveedores("No se pudo reactivar el proveedor. Intentá de nuevo.");
      } finally {
        btn.disabled = false;
      }
    });
  });
}

// Carga el listado de proveedor.html
async function cargarProveedores() {
  if (!esListadoProveedores) return;

  try {
    mostrarErrorProveedores("");
    const proveedores = await getProveedores();
    const activos = proveedores.filter((proveedor) => Number(proveedor.activo) !== 0);
    const inactivos = proveedores.filter((proveedor) => Number(proveedor.activo) === 0);
    const incluirInactivos = !!toggleInactivosProveedores?.checked;
    const base = incluirInactivos ? proveedores : activos;
    const termino = normalizarTextoProveedor((inputBusquedaProveedores?.value || "").trim());
    const visibles = termino
      ? base.filter((proveedor) => coincideBusquedaProveedor(proveedor, termino))
      : base;

    actualizarResumenProveedores({
      activos: activos.length,
      inactivos: inactivos.length,
      visibles: visibles.length,
      incluirInactivos
    });
    actualizarBotonLimpiarProveedores();

    contenedorProveedores.innerHTML = "";

    if (visibles.length === 0) {
      contenedorProveedores.appendChild(crearEstadoVacioProveedores({
        hayProveedores: proveedores.length > 0,
        conFiltro: !!termino,
        incluirInactivos,
        hayInactivos: inactivos.length > 0
      }));
      return;
    }

    contenedorProveedores.appendChild(crearTablaProveedores(visibles));
    conectarAccionesProveedores();
  } catch (error) {
    console.error("Error al cargar proveedores:", error);
    mostrarErrorProveedores("No se pudieron cargar los proveedores. Intentá de nuevo.");
  }
}

if (esListadoProveedores) {
  const alCambiarBusqueda = () => {
    actualizarBotonLimpiarProveedores();
    cargarProveedores();
  };

  inputBusquedaProveedores?.addEventListener("input", alCambiarBusqueda);
  inputBusquedaProveedores?.addEventListener("search", alCambiarBusqueda);
  btnLimpiarProveedores?.addEventListener("click", limpiarBusquedaProveedores);
  toggleInactivosProveedores?.addEventListener("change", cargarProveedores);
}

// ---------- CRUD: Validaciones ----------

const CAMPOS_PROVEEDOR = ['nombre', 'direccion', 'telefono', 'email', 'codigo_postal'];

// Reglas por nombre base (los valores llegan recortados con trim)
const REGLAS = {
  nombre:        val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9&.,'\- ]{2,80}$/.test(val),
  direccion:     val => val.length >= 3 && val.length <= 100,
  telefono:      val => /^\+?\d{7,15}$/.test(val),
  email:         val => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
  codigo_postal: val => /^[A-Za-z0-9]{4,10}$/.test(val)
};

function mostrarError(mensaje) {
  const errorDiv = document.getElementById("mensaje-error-duplicado");
  if (errorDiv) {
    errorDiv.textContent = mensaje;
    errorDiv.classList.add("visible");
  }
}

function limpiarError() {
  const errorDiv = document.getElementById("mensaje-error-duplicado");
  if (errorDiv) {
    errorDiv.textContent = "";
    errorDiv.classList.remove("visible");
  }
}

function setError(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('valid');
  input.classList.add('error');

  // Re-dispara la animación de sacudida
  input.style.animation = 'none';
  void input.offsetHeight;
  input.style.animation = '';

  if (err) err.classList.add('visible');
}

function setValid(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('error');
  input.classList.add('valid');
  if (err) err.classList.remove('visible');
}

function validarCampo(id) {
  const input = document.getElementById(id);
  if (!input) return true;

  const regla = REGLAS[id.replace(/^mod-/, '')];
  const valido = !!regla && regla(input.value.trim());

  valido ? setValid(id) : setError(id);
  return valido;
}

// Valida todos los campos visibles. `prefijo` es "" para agregar y "mod-" para modificar.
function validarFormulario(prefijo = '') {
  let valido = true;
  let primerInvalido = null;

  CAMPOS_PROVEEDOR.forEach(campo => {
    const id = `${prefijo}${campo}`;
    if (!document.getElementById(id)) return;

    if (!validarCampo(id)) {
      valido = false;
      if (!primerInvalido) primerInvalido = document.getElementById(id);
    }
  });

  if (primerInvalido) primerInvalido.focus();
  return valido;
}

function inicializarValidaciones(prefijo = '') {
  CAMPOS_PROVEEDOR.forEach(campo => {
    const input = document.getElementById(`${prefijo}${campo}`);
    if (!input) return;

    input.addEventListener('blur', () => validarCampo(input.id));
    input.addEventListener('input', () => {
      limpiarError();
      if (input.classList.contains('error')) validarCampo(input.id);
    });
  });
}

function obtenerDatosProveedor(prefijo = '') {
  const valor = (campo) =>
    (document.getElementById(`${prefijo}${campo}`)?.value || '').trim();

  return {
    nombre: valor('nombre'),
    direccion: valor('direccion'),
    telefono: valor('telefono'),
    email: valor('email').toLowerCase(),
    codigo_postal: valor('codigo_postal')
  };
}

// ---------- CRUD: Crear / Modificar ----------

async function createProveedor() {
  limpiarError();

  if (!validarFormulario()) return;

  const nuevoProveedor = obtenerDatosProveedor();

  try {
    await window.proveedorAPI.addProveedor(nuevoProveedor);
    window.location.href = "proveedor.html";
  } catch (error) {
    console.error("Error al crear proveedor:", error);
    mostrarError("Ocurrió un error al guardar el proveedor. Intentá de nuevo.");
  }
}


// async function createProveedor() {
//   const nuevoProveedor = {
//     nombre: document.getElementById("nombre")?.value,
//     direccion: document.getElementById("direccion")?.value,
//     telefono: document.getElementById("telefono")?.value,
//     email: document.getElementById("email")?.value,
//     codigo_postal: document.getElementById("codigo_postal")?.value
//   };

//   try {
//     await window.proveedorAPI.addProveedor(nuevoProveedor);
//     window.location.href = "proveedor.html";
//   } catch (error) {
//     console.error("Error al crear proveedor:", error);
//   }
// }

function initFormSubmit() {
  const form = document.getElementById("form-agregar-proveedor");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    createProveedor();
  });
  inicializarValidaciones();
}

async function updateProveedor() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    mostrarError("No se encontró el proveedor a modificar.");
    return;
  }

  limpiarError();

  if (!validarFormulario('mod-')) return;

  const proveedorActualizado = obtenerDatosProveedor('mod-');

  try {
    await window.proveedorAPI.updateProveedor(id, proveedorActualizado);
    window.location.href = "proveedor.html";
  } catch (error) {
    console.error("Error al actualizar proveedor:", error);
    mostrarError("No se pudo actualizar el proveedor. Intentá de nuevo.");
  }
}

// Proveedor cargado en modificarProveedor.html (para saber si está activo)
let proveedorActual = null;

function mostrarAvisoProveedor(mensaje) {
  const aviso = document.getElementById("aviso-proveedor");
  if (!aviso) return;
  aviso.textContent = mensaje || "";
  aviso.classList.toggle("visible", !!mensaje);
}

// El botón de la ficha cambia entre "Desactivar" y "Reactivar" según el estado.
function actualizarBotonEstadoProveedor() {
  const btn = document.getElementById("btn-eliminar");
  if (!btn || !proveedorActual) return;

  const inactivo = Number(proveedorActual.activo) === 0;
  btn.textContent = inactivo ? "Reactivar" : "Desactivar";
  btn.className = inactivo ? "btn-reactivar" : "btn-peligro";
  btn.title = inactivo ? "Reactivar proveedor" : "Desactivar proveedor";
}

function initFormSubmitModificar() {
  const form = document.getElementById("form-modificar-proveedor");
  const btnEliminar = document.getElementById("btn-eliminar");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await updateProveedor();
  });

  btnEliminar?.addEventListener("click", async (e) => {
    e.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) return;

    if (proveedorActual && Number(proveedorActual.activo) === 0) {
      btnEliminar.disabled = true;
      try {
        await reactivarProveedor(id);
        proveedorActual.activo = 1;
        actualizarBotonEstadoProveedor();
        mostrarAvisoProveedor("Proveedor reactivado. Vuelve a aparecer en el listado y en los productos nuevos.");
      } catch (error) {
        console.error("Error al reactivar proveedor:", error);
        mostrarError("No se pudo reactivar el proveedor. Intentá de nuevo.");
      } finally {
        btnEliminar.disabled = false;
      }
      return;
    }

    window.location.href = `eliminarProveedor.html?id=${id}`;
  });
}


// ---------- UI: Rellenar Formulario ----------

function rellenarFormulario(proveedor) {
  if (proveedor) {
    proveedorActual = proveedor;
    document.getElementById("mod-nombre").value = proveedor.nombre || "";
    document.getElementById("mod-telefono").value = proveedor.telefono || "";
    document.getElementById("mod-email").value = proveedor.email || "";
    document.getElementById("mod-direccion").value = proveedor.direccion || "";
    document.getElementById("mod-codigo_postal").value = proveedor.codigo_postal || "";
    actualizarBotonEstadoProveedor();
  }
}


// ---------- Desactivar / Reactivar Proveedor ----------

// Electron prefija los errores del proceso principal: se deja solo el mensaje real.
function mensajeErrorProveedor(error) {
  const bruto = (error?.message || "").trim();
  if (!bruto) return "No se pudo desactivar el proveedor. Intentá de nuevo.";
  return bruto
    .replace(/^Error invoking remote method '[^']+':\s*/i, "")
    .replace(/^Error:\s*/i, "");
}

function initEliminarProveedor() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  const titulo = document.getElementById("eliminar-titulo");
  const detalle = document.getElementById("eliminar-detalle");
  const aviso = document.getElementById("eliminar-aviso");
  const btnCancelar = document.getElementById("cancelar-eliminar");
  const btnConfirmar = document.getElementById("confirmar-eliminar");

  const mostrarAviso = (mensaje) => {
    if (!aviso) return;
    aviso.textContent = mensaje;
    aviso.hidden = false;
  };

  const bloquear = (tituloTexto, mensaje) => {
    if (titulo) titulo.textContent = tituloTexto;
    detalle?.setAttribute("hidden", "");
    mostrarAviso(mensaje);
    if (btnConfirmar) btnConfirmar.disabled = true;
  };

  // Cancelar
  btnCancelar?.addEventListener("click", () => {
    window.history.back();
  });

  // Confirmar queda deshabilitado hasta comprobar el estado del proveedor.
  if (btnConfirmar) btnConfirmar.disabled = true;

  const comprobarProveedor = async () => {
    if (!id) {
      bloquear(
        "No se encontró el proveedor",
        "Falta el identificador en la URL. Volvé al listado e intentá de nuevo."
      );
      return;
    }

    try {
      const proveedor = await getProveedorById(id);
      if (!proveedor) {
        bloquear(
          "No se encontró el proveedor",
          "Puede que se haya desactivado mientras tanto. Volvé al listado para verlo."
        );
        return;
      }

      if (Number(proveedor.activo) === 0) {
        bloquear(
          "Este proveedor ya está desactivado",
          "Podés reactivarlo desde el listado activando “Mostrar inactivos”."
        );
        return;
      }

      if (titulo) titulo.textContent = `¿Desactivar ${proveedor.nombre}?`;

      const productos = Number(proveedor.productos_count) || 0;
      if (productos > 0) {
        const sustantivo = productos === 1 ? "producto seguirá asociado" : "productos seguirán asociados";
        mostrarAviso(`${productos} ${sustantivo} a este proveedor para conservar la trazabilidad.`);
      }

      if (btnConfirmar) btnConfirmar.disabled = false;
    } catch (error) {
      console.error("Error al comprobar el proveedor:", error);
      bloquear("No se pudo cargar el proveedor", mensajeErrorProveedor(error));
    }
  };

  // Confirmar desactivación
  btnConfirmar?.addEventListener("click", async () => {
    if (!id) return;

    if (btnConfirmar) btnConfirmar.disabled = true;

    try {
      await desactivarProveedor(id);
      window.location.href = "proveedor.html";
    } catch (error) {
      console.error("Error al desactivar proveedor:", error);
      mostrarAviso(mensajeErrorProveedor(error));
      if (btnConfirmar) btnConfirmar.disabled = false;
    }
  });

  comprobarProveedor();
}


// ---------------------------- INICIALIZACIÓN ----------------------------

document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("proveedor.html")) {
    await cargarProveedores();
  }

  if (pathname.includes("agregarProveedor.html")) {
    initFormSubmit();
  }

  if (pathname.includes("modificarProveedor.html")) {
    const proveedor = await obtenerProveedorPorId();
    if (proveedor) {
      rellenarFormulario(proveedor);
    } else {
      console.error("No se encontró el proveedor - ID inválido");
    }
    inicializarValidaciones('mod-');
    initFormSubmitModificar();
  }

  if (pathname.includes("eliminarProveedor.html")) {
    initEliminarProveedor();
  }
});
