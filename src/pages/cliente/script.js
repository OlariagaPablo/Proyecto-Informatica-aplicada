// script.js - Funcionalidades de la vista Clientes (lista, agregar, modificar, eliminar)


// ---------- Navegación General ----------

// Botón "home" -> vuelve al index
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});

// Botón "+ Agregar" -> va a agregarCliente.html
document.getElementById("btn-add-cliente")?.addEventListener("click", () => {
  window.location.href = "agregarCliente.html";
});

// Botón "Cancelar" en agregarCliente.html -> vuelve a la lista
document.getElementById("btn-cancelar")?.addEventListener("click", () => {
  window.location.href = "cliente.html";
});

// Botón de volver de los formularios de cliente -> vuelve al listado
document.getElementById("volver-clientes")?.addEventListener("click", () => {
  window.location.href = "cliente.html";
});

// Botón "Cancelar" en modificarCliente.html -> vuelve a la lista
document.getElementById("btn-cancelar-modificar")?.addEventListener("click", () => {
  window.location.href = "cliente.html";
});

// Cliente cargado en modificarCliente.html (para saber si está activo)
let clienteActual = null;

// ---------- Funciones Backend ----------

async function getClientes() {
  try {
    return await window.api.getClientes();
  } catch (error) {
    console.error("Error al obtener clientes:", error);
    return [];
  }
}

async function getClienteById(id) {
  try {
    return await window.api.getClienteById(id);
  } catch (error) {
    console.error("Error al obtener cliente por ID:", error);
    return null;
  }
}

// ---------- Funciones de Soporte ----------

function mostrarError(mensaje) {
  const errorDiv = document.getElementById("mensaje-error-duplicado");
  if (errorDiv) {
    errorDiv.textContent = mensaje;
    errorDiv.classList.add('error-notification');
    errorDiv.classList.remove('aviso-ok');
    errorDiv.style.display = 'flex';
    errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// Aviso de éxito con el mismo contenedor, pero en verde
function mostrarAviso(mensaje) {
  const errorDiv = document.getElementById("mensaje-error-duplicado");
  if (errorDiv) {
    errorDiv.textContent = mensaje;
    errorDiv.classList.add('error-notification', 'aviso-ok');
    errorDiv.style.display = 'flex';
    errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function limpiarError() {
  const errorDiv = document.getElementById("mensaje-error-duplicado");
  if (errorDiv) {
    errorDiv.textContent = '';
    errorDiv.style.display = 'none';
  }
}

// ---------- Validaciones ----------

// Campos del cliente, en el orden en que aparecen en el formulario
const CAMPOS_CLIENTE = [
  'nombre',
  'apellido',
  'documento',
  'direccion',
  'telefono',
  'email',
  'codigo_postal'
];

// Reglas de validación por campo (los valores llegan ya recortados con trim)
const REGLAS = {
  nombre:         val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{2,50}$/.test(val),
  apellido:       val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{1,50}$/.test(val),
  documento:      val => /^\d{7,8}$/.test(val),
  direccion:      val => val.length >= 3 && val.length <= 100,
  telefono:       val => /^\+?\d{7,15}$/.test(val),
  email:          val => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
  codigo_postal:  val => /^[A-Za-z0-9]{4,10}$/.test(val)
};

// Etiquetas legibles para los mensajes de duplicado
const ETIQUETAS_CAMPOS = {
  documento: 'documento',
  telefono: 'teléfono',
  email: 'correo electrónico'
};

function limpiarMensajeCampo(id) {
  const err = document.getElementById(`err-${id}`);
  if (!err) return;
  const input = document.getElementById(id);
  if (input?.dataset.errorDefault) {
    err.textContent = input.dataset.errorDefault;
  }
}

function setError(id, mensaje) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('valid');
  input.classList.add('error');

  // Re-dispara la animación de sacudida
  input.style.animation = 'none';
  void input.offsetHeight;
  input.style.animation = '';

  if (err) {
    err.textContent = mensaje || input.dataset.errorDefault || err.textContent;
    err.classList.add('visible');
  }
}

function setValid(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('error');
  input.classList.add('valid');

  if (err) {
    limpiarMensajeCampo(id);
    err.classList.remove('visible');
  }
}

function validarCampo(id) {
  const input = document.getElementById(id);
  if (!input) return true;

  const regla = REGLAS[id.replace(/^mod-/, '')];
  const valido = !!regla && regla(input.value.trim());

  valido ? setValid(id) : setError(id);
  return valido;
}

// Valida todos los campos del formulario visible. `prefijo` es "" para agregar
// y "mod-" para modificar.
function validarFormulario(prefijo = '') {
  let valido = true;
  let primerInvalido = null;

  CAMPOS_CLIENTE.forEach(campo => {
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
  CAMPOS_CLIENTE.forEach(campo => {
    const input = document.getElementById(`${prefijo}${campo}`);
    const err = document.getElementById(`err-${prefijo}${campo}`);
    if (!input) return;

    // Guardamos el mensaje original para poder restaurarlo
    if (err && !input.dataset.errorDefault) {
      input.dataset.errorDefault = err.textContent.trim();
    }

    input.addEventListener('blur', () => validarCampo(input.id));
    input.addEventListener('input', () => {
      limpiarError();
      if (input.classList.contains('error')) validarCampo(input.id);
    });
  });
}

function valorCampo(prefijo, campo) {
  return (document.getElementById(`${prefijo}${campo}`)?.value || '').trim();
}

function obtenerDatosCliente(prefijo = '') {
  return {
    nombre: valorCampo(prefijo, 'nombre'),
    apellido: valorCampo(prefijo, 'apellido'),
    documento: valorCampo(prefijo, 'documento'),
    direccion: valorCampo(prefijo, 'direccion'),
    telefono: valorCampo(prefijo, 'telefono'),
    email: valorCampo(prefijo, 'email').toLowerCase(),
    codigo_postal: valorCampo(prefijo, 'codigo_postal')
  };
}

function marcarCampoDuplicado(campo, prefijo = '', inactivo = false) {
  const etiqueta = ETIQUETAS_CAMPOS[campo] || campo;
  const aviso = inactivo
    ? " El cliente existente está inactivo: podés reactivarlo desde el listado."
    : "";
  mostrarError(`Ya existe un cliente con el mismo ${etiqueta}.${aviso}`);

  const id = `${prefijo}${campo}`;
  const input = document.getElementById(id);
  if (input) {
    setError(id, `Ya existe un cliente con este ${etiqueta}.`);
    input.focus();
  }
}

function campoDesdeErrorSqlite(error) {
  const mensaje = String(error?.message || '');
  if (mensaje.includes('Cliente.documento')) return 'documento';
  if (mensaje.includes('Cliente.email')) return 'email';
  return null;
}

function manejarErrorGuardado(error, prefijo, accion) {
  console.error(`Error al ${accion} cliente:`, error);

  const campoDuplicado = campoDesdeErrorSqlite(error);
  if (campoDuplicado) {
    marcarCampoDuplicado(campoDuplicado, prefijo);
    return;
  }

  mostrarError(`No se pudo ${accion} el cliente. Intentá de nuevo.`);
}

async function validarExistenciaCliente(cliente, idExcluir = null) {
  try {
    const lista = await window.api.getClientes();
    const normalizar = valor => String(valor ?? '').trim().toLowerCase();

    // Al modificar, el propio cliente no cuenta como duplicado
    const otros = lista.filter(c => Number(c.id_cliente) !== Number(idExcluir));

    for (const campo of ['documento', 'telefono', 'email']) {
      const valor = normalizar(cliente[campo]);
      // Los campos opcionales vacíos no pueden considerarse duplicados
      if (!valor) continue;

      const encontrado = otros.find(c => normalizar(c[campo]) === valor);
      if (encontrado) {
        return { campo, inactivo: Number(encontrado.activo) === 0 };
      }
    }

    return null;
  } catch (error) {
    console.error("Error al validar existencia del cliente:", error);
    return null;
  }
}

// ---------- CLIENTE: Listado ----------

const ICONO_LAPIZ = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 20h9"></path>
  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
</svg>`;

const ICONO_USUARIOS = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
  <circle cx="9" cy="7" r="4"></circle>
  <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
</svg>`;

// Normaliza para buscar sin distinguir mayúsculas ni acentos
function normalizarTexto(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escaparHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[caracter]));
}

function coincideBusqueda(cliente, termino) {
  if (!termino) return true;
  return [
    cliente.nombre,
    cliente.apellido,
    cliente.documento,
    cliente.telefono,
    cliente.email,
    cliente.direccion
  ].some((campo) => normalizarTexto(campo).includes(termino));
}

function actualizarBotonLimpiar() {
  const boton = document.getElementById("limpiar-busqueda");
  const input = document.getElementById("buscar-cliente");
  if (boton) boton.hidden = !(input?.value || "").trim();
}

function limpiarBusquedaClientes() {
  const input = document.getElementById("buscar-cliente");
  if (input) {
    input.value = "";
    input.focus();
  }
  actualizarBotonLimpiar();
  cargarClientes();
}

function actualizarResumen({ activos, inactivos, visibles, total }) {
  const activosEl = document.getElementById("clientes-activos");
  const inactivosEl = document.getElementById("clientes-inactivos");
  const etiquetaActivos = document.getElementById("etiqueta-activos");
  const etiquetaInactivos = document.getElementById("etiqueta-inactivos");

  if (activosEl) activosEl.textContent = activos;
  if (inactivosEl) inactivosEl.textContent = inactivos;
  if (etiquetaActivos) etiquetaActivos.textContent = activos === 1 ? "activo" : "activos";
  if (etiquetaInactivos) etiquetaInactivos.textContent = inactivos === 1 ? "inactivo" : "inactivos";

  const contador = document.getElementById("contador-listado");
  if (contador) {
    const sustantivo = total === 1 ? "cliente" : "clientes";
    contador.textContent = `Mostrando ${visibles} de ${total} ${sustantivo}`;
  }
}

function crearEstadoVacio({ hayClientes, conFiltro, incluirInactivos, hayInactivos }) {
  const caja = document.createElement("div");
  caja.className = "estado-vacio";
  caja.innerHTML = `<div class="estado-vacio-icono">${ICONO_USUARIOS}</div>`;

  let titulo;
  let detalle;
  let accion;
  let claseBoton = "btn-agregar";
  let alHacerClic;

  if (!hayClientes) {
    titulo = "Todavía no hay clientes";
    detalle = "Agregá el primer cliente para empezar a gestionar proyectos y facturación.";
    accion = "Nuevo cliente";
    alHacerClic = () => {
      window.location.href = "agregarCliente.html";
    };
  } else if (conFiltro) {
    titulo = "No se encontraron clientes";
    detalle = "Probá con otro nombre, documento, correo o teléfono.";
    accion = "Limpiar búsqueda";
    claseBoton = "btn-secundario";
    alHacerClic = limpiarBusquedaClientes;
  } else if (!incluirInactivos && hayInactivos) {
    titulo = "No hay clientes activos";
    detalle = "Todos los clientes están desactivados. Podés verlos activando «Mostrar inactivos».";
    accion = "Mostrar inactivos";
    alHacerClic = () => {
      const toggle = document.getElementById("mostrar-inactivos");
      if (toggle) toggle.checked = true;
      cargarClientes();
    };
  } else {
    titulo = "No hay clientes para mostrar";
    detalle = "Probá cambiando los filtros del listado.";
    accion = "Actualizar";
    claseBoton = "btn-secundario";
    alHacerClic = () => cargarClientes();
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

async function cargarClientes() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  const clientes = await getClientes();
  const toggle = document.getElementById("mostrar-inactivos");
  const incluirInactivos = !!toggle?.checked;
  const inputBusqueda = document.getElementById("buscar-cliente");
  const termino = normalizarTexto((inputBusqueda?.value || "").trim());

  const activos = clientes.filter((cliente) => Number(cliente.activo) !== 0);
  const inactivos = clientes.filter((cliente) => Number(cliente.activo) === 0);
  const porEstado = incluirInactivos ? clientes : activos;
  const visibles = termino
    ? porEstado.filter((cliente) => coincideBusqueda(cliente, termino))
    : porEstado;

  actualizarResumen({
    activos: activos.length,
    inactivos: inactivos.length,
    visibles: visibles.length,
    total: clientes.length
  });
  actualizarBotonLimpiar();

  contenedor.innerHTML = "";

  if (visibles.length === 0) {
    contenedor.appendChild(crearEstadoVacio({
      hayClientes: clientes.length > 0,
      conFiltro: !!termino,
      incluirInactivos,
      hayInactivos: inactivos.length > 0
    }));
    return;
  }

  const tabla = document.createElement("table");
  tabla.className = "tabla-clientes";
  tabla.innerHTML = `
    <caption class="sr-only">Listado de clientes</caption>
    <thead>
      <tr>
        <th scope="col">Cliente</th>
        <th scope="col">Documento</th>
        <th scope="col">Teléfono</th>
        <th scope="col" class="col-direccion">Dirección</th>
        <th scope="col">Estado</th>
        <th scope="col">Acciones</th>
      </tr>
    </thead>
  `;

  const cuerpo = document.createElement("tbody");

  visibles.forEach((cliente) => {
    const inactivo = Number(cliente.activo) === 0;
    const nombreCompleto = `${cliente.nombre || ""} ${cliente.apellido || ""}`.trim();

    const fila = document.createElement("tr");
    fila.className = "cliente-item" + (inactivo ? " cliente-inactivo" : "");
    fila.id = cliente.id_cliente;
    fila.innerHTML = `
      <td class="celda-cliente" data-label="Cliente">
        <span class="cliente-nombre">${escaparHtml(nombreCompleto)}</span>
        <span class="cliente-email">${escaparHtml(cliente.email || "Sin correo")}</span>
      </td>
      <td class="cliente-documento" data-label="Documento">${escaparHtml(cliente.documento || "—")}</td>
      <td class="cliente-telefono" data-label="Teléfono">${escaparHtml(cliente.telefono || "—")}</td>
      <td class="col-direccion" data-label="Dirección">${escaparHtml(cliente.direccion || "—")}</td>
      <td data-label="Estado">
        <span class="chip chip-estado ${inactivo ? "chip-inactivo" : "chip-activo"}">
          <span class="chip-dot" aria-hidden="true"></span>${inactivo ? "Inactivo" : "Activo"}
        </span>
      </td>
      <td class="celda-acciones">
        <button type="button" class="btn-editar" value="${cliente.id_cliente}" title="${inactivo ? "Abrir ficha para reactivar" : "Editar cliente"}">
          ${ICONO_LAPIZ}
          <span>${inactivo ? "Reactivar" : "Editar"}</span>
        </button>
      </td>
    `;

    cuerpo.appendChild(fila);
  });

  tabla.appendChild(cuerpo);
  contenedor.appendChild(tabla);

  obtenerIdCliente();
}

function obtenerIdCliente() {
  const botones = document.querySelectorAll(".btn-editar");
  botones.forEach(boton => {
    boton.addEventListener("click", (e) => {
      const id = e.currentTarget.value;
      window.api.logToMain(`Navigating to modificarCliente.html with id=${id}`);
      window.location.href = `modificarCliente.html?id=${id}`;
    });
  });
}

// ---------- CLIENTE: Agregar ----------

async function createCliente() {
  limpiarError();

  // 1) Validación de formato de todos los campos
  if (!validarFormulario()) return;

  const nuevoCliente = obtenerDatosCliente();

  // 2) Validación de duplicados
  const duplicado = await validarExistenciaCliente(nuevoCliente);
  if (duplicado) {
    marcarCampoDuplicado(duplicado.campo, '', duplicado.inactivo);
    return;
  }

  try {
    await window.api.addCliente(nuevoCliente);
    window.location.href = "cliente.html";
  } catch (error) {
    manejarErrorGuardado(error, '', 'guardar');
  }
}

function initFormSubmit() {
  const form = document.getElementById("form-agregar-cliente");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    createCliente();
  });
}

// ---------- CLIENTE: Modificar ----------

async function updateCliente() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    mostrarError("No se encontró el cliente a modificar.");
    return;
  }

  limpiarError();

  // 1) Validación de formato de todos los campos
  if (!validarFormulario('mod-')) return;

  const clienteActualizado = obtenerDatosCliente('mod-');

  // 2) Validación de duplicados, excluyendo el propio cliente
  const duplicado = await validarExistenciaCliente(clienteActualizado, id);
  if (duplicado) {
    marcarCampoDuplicado(duplicado.campo, 'mod-', duplicado.inactivo);
    return;
  }

  try {
    await window.api.updateCliente(id, clienteActualizado);
    window.location.href = "cliente.html";
  } catch (error) {
    manejarErrorGuardado(error, 'mod-', 'actualizar');
  }
}

async function obtenerClientePorId() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) throw new Error("ID no proporcionado en la URL");

  return await getClienteById(id);
}

function rellenarFormulario(cliente) {
  if (!cliente) return;
  clienteActual = cliente;
  document.getElementById("mod-nombre").value = cliente.nombre || "";
  document.getElementById("mod-apellido").value = cliente.apellido || "";
  document.getElementById("mod-documento").value = cliente.documento || "";
  document.getElementById("mod-telefono").value = cliente.telefono || "";
  document.getElementById("mod-email").value = cliente.email || "";
  document.getElementById("mod-direccion").value = cliente.direccion || "";
  document.getElementById("mod-codigo_postal").value = cliente.codigo_postal || "";
  actualizarBotonEstadoCliente();
}

// El botón cambia entre "Desactivar" (cliente activo) y "Reactivar"
// (cliente inactivo). No se elimina ningún registro.
function actualizarBotonEstadoCliente() {
  const btn = document.getElementById("btn-eliminar");
  if (!btn || !clienteActual) return;

  const inactivo = Number(clienteActual.activo) === 0;
  btn.textContent = inactivo ? "Reactivar" : "Desactivar";
  btn.className = inactivo ? "btn-reactivar" : "btn-desactivar";
  btn.title = inactivo ? "Reactivar cliente" : "Desactivar cliente";
}

function initFormSubmitModificar() {
  const form = document.getElementById("form-modificar-cliente");

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    updateCliente();
  });

  document.getElementById("btn-eliminar")?.addEventListener("click", async (e) => {
    e.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    if (!id) {
      alert("No se encontró el cliente.");
      return;
    }
    if (!clienteActual) {
      mostrarError("No se pudo cargar el cliente. Recargá la página e intentá de nuevo.");
      return;
    }

    if (Number(clienteActual.activo) === 0) {
      if (!confirm("¿Querés reactivar este cliente?")) return;

      try {
        await window.api.reactivarCliente(id);
        // Se queda en la pantalla para no perder los cambios sin guardar
        clienteActual.activo = 1;
        actualizarBotonEstadoCliente();
        mostrarAviso("Cliente reactivado. Ya aparece en el listado y en los proyectos nuevos.");
      } catch (error) {
        console.error("Error al reactivar cliente:", error);
        mostrarError("No se pudo reactivar el cliente. Intentá de nuevo.");
      }
      return;
    }

    window.location.href = `eliminarCliente.html?id=${id}`;
  });
}

// ---------- CLIENTE: Desactivar / Reactivar ----------

async function initDesactivarCliente() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  const titulo = document.getElementById("eliminar-titulo");
  const detalle = document.getElementById("eliminar-detalle");
  const errorBox = document.getElementById("eliminar-error");
  const form = document.getElementById("form-eliminar-cliente");
  const btnConfirmar = document.getElementById("btn-confirmar");

  const mostrarErrorPagina = (mensaje) => {
    if (!errorBox) return;
    errorBox.textContent = mensaje;
    errorBox.classList.add("visible");
  };

  document.getElementById("btn-cancelar")?.addEventListener("click", () => {
    window.history.back();
  });

  if (!id) {
    if (titulo) titulo.textContent = "No se encontró el cliente";
    mostrarErrorPagina("Falta el identificador del cliente en la URL.");
    if (btnConfirmar) btnConfirmar.disabled = true;
    return;
  }

  try {
    const [cliente, dependencias] = await Promise.all([
      getClienteById(id),
      window.api.getClienteDependencias(id).catch((error) => {
        console.error("Error al obtener dependencias del cliente:", error);
        return null;
      })
    ]);

    if (!cliente) {
      mostrarErrorPagina("No se encontró el cliente.");
      if (btnConfirmar) btnConfirmar.disabled = true;
      return;
    }

    if (Number(cliente.activo) === 0) {
      if (titulo) {
        titulo.textContent = `El cliente ${cliente.nombre} ${cliente.apellido || ""} ya está inactivo`;
      }
      if (detalle) detalle.textContent = "";
      if (btnConfirmar) btnConfirmar.disabled = true;
      return;
    }

    if (titulo) {
      titulo.textContent = `¿Desea desactivar a ${cliente.nombre} ${cliente.apellido || ""}?`;
    }

    if (detalle) {
      let texto = "Dejará de aparecer en el listado y en los proyectos nuevos. Podés reactivarlo cuando quieras.";
      if (dependencias) {
        const partes = [];
        if (dependencias.proyectos > 0) {
          partes.push(`${dependencias.proyectos} proyecto${dependencias.proyectos === 1 ? "" : "s"}`);
        }
        if (dependencias.facturas > 0) {
          partes.push(`${dependencias.facturas} factura${dependencias.facturas === 1 ? "" : "s"}`);
        }
        texto += partes.length > 0
          ? ` Conserva ${partes.join(" y ")} asociados y todo su historial.`
          : " No tiene proyectos ni facturas asociados.";
      }
      detalle.textContent = texto;
    }
  } catch (error) {
    console.error("Error al preparar la desactivación:", error);
    mostrarErrorPagina("No se pudo cargar el cliente.");
    if (btnConfirmar) btnConfirmar.disabled = true;
    return;
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (btnConfirmar) btnConfirmar.disabled = true;

    try {
      await window.api.desactivarCliente(id);
      window.location.href = "cliente.html";
    } catch (error) {
      console.error("Error al desactivar cliente:", error);
      mostrarErrorPagina("No se pudo desactivar el cliente. Intentá de nuevo.");
      if (btnConfirmar) btnConfirmar.disabled = false;
    }
  });
}

// ---------------------------- INICIALIZACIÓN ----------------------------

document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("cliente.html")) {
    const buscador = document.getElementById("buscar-cliente");

    const alCambiarBusqueda = () => {
      actualizarBotonLimpiar();
      cargarClientes();
    };

    buscador?.addEventListener("input", alCambiarBusqueda);
    buscador?.addEventListener("search", alCambiarBusqueda);

    document.getElementById("limpiar-busqueda")?.addEventListener("click", limpiarBusquedaClientes);

    document.getElementById("mostrar-inactivos")?.addEventListener("change", () => {
      cargarClientes();
    });

    await cargarClientes();
    console.log("En cliente.html");
  }

  if (pathname.includes("agregarCliente.html")) {
    console.log("En agregarCliente.html");
    inicializarValidaciones();
    initFormSubmit();
  }

  if (pathname.includes("modificarCliente.html")) {
    console.log("En modificarCliente.html");
    const cliente = await obtenerClientePorId();
    if (cliente) rellenarFormulario(cliente);
    inicializarValidaciones('mod-');
    initFormSubmitModificar();
  }

  if (pathname.includes("eliminarCliente.html")) {
    await initDesactivarCliente();
  }
});
