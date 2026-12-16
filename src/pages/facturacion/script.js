// script.js - Funcionalidades del módulo de Facturación

// ---------- Navegación ----------

// Botón "home" -> vuelve al index
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});

document.getElementById("home-facturacion")?.addEventListener("click",()=> {
  window.location.href = "facturacion.html"
})

// Botón "+ Agregar" -> va a agregarFacturacion.html
document.getElementById("btn-add-factura")?.addEventListener("click", () => {
  window.location.href = "agregarFacturacion.html";
});

// Botón "Cancelar" en agregarFacturacion.html -> vuelve a la lista
document.getElementById("btn-cancelar")?.addEventListener("click", () => {
  window.location.href = "facturacion.html";
});

// ---------- Helpers de formato y soporte ----------

const METODOS_PAGO = [
  "Efectivo",
  "Transferencia",
  "Tarjeta de débito",
  "Tarjeta de crédito",
  "Cheque",
  "Otro"
];

const ETIQUETAS_ESTADO = {
  pendiente: "Pendiente",
  parcial: "Parcial",
  pagada: "Pagada"
};

function formatearMoneda(valor) {
  const n = Number(valor) || 0;
  return n.toLocaleString("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatearFecha(valor) {
  if (!valor) return "-";
  const texto = String(valor).trim();
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return texto;
  return fecha.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function hoyISO() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function normalizarTextoFactura(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escaparHtmlFactura(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[caracter]));
}

function mensajeErrorFactura(error, fallback) {
  const bruto = (error?.message || "").trim();
  if (!bruto) return fallback || "No se pudo completar la operación. Intentá de nuevo.";
  return bruto
    .replace(/^Error invoking remote method '[^']+':\s*/i, "")
    .replace(/^Error:\s*/i, "");
}

function etiquetaEstado(estado) {
  return ETIQUETAS_ESTADO[estado] || "Pendiente";
}

function claseEstado(estado) {
  return ETIQUETAS_ESTADO[estado] ? estado : "pendiente";
}

function facturaEstaEnBorrador(factura) {
  return Number(factura?.en_borrador) === 1 || factura?.en_borrador === true;
}

function crearChipEstadoFactura(enBorrador) {
  return `<span class="chip chip-factura ${enBorrador ? "chip-factura--borrador" : "chip-factura--activa"}">
    <span class="chip-dot" aria-hidden="true"></span>
    ${enBorrador ? "Borrador" : "Activa"}
  </span>`;
}

function nombreClienteFactura(nombre, apellido) {
  return [nombre, apellido].filter(Boolean).join(" ") || "-";
}

function pluralizar(cantidad, singular, plural) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

// ---------- Iconos ----------

const ICONO_VACIO_FACTURA = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
  <path d="M14 2v6h6"></path>
  <path d="M8 13h8"></path>
  <path d="M8 17h5"></path>
</svg>`;

const ICONO_BUSQUEDA_VACIA = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="11" cy="11" r="7"></circle>
  <path d="m20 20-3.5-3.5"></path>
</svg>`;

const ICONO_OJO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"></path>
  <circle cx="12" cy="12" r="3"></circle>
</svg>`;

const ICONO_BORRADOR = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 4h16v4H4z"></path>
  <path d="M6 8v11a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V8"></path>
  <path d="M9 12h6"></path>
</svg>`;

const ICONO_RESTAURAR = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
  <path d="M3 3v5h5"></path>
</svg>`;

const ICONO_BASURA_CHICA = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 6h18"></path>
  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"></path>
  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
</svg>`;

// ---------- Diálogo de confirmación reutilizable ----------

function confirmarAccion({
  titulo,
  mensaje,
  textoConfirmar = "Eliminar",
  claseConfirmar = "btn-peligro-solido"
}) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay confirmacion-overlay";
    overlay.innerHTML = `
      <div class="modal-contenido modal-contenido--chico" role="alertdialog" aria-modal="true">
        <h2>${escaparHtmlFactura(titulo)}</h2>
        <p class="confirmar-detalle">${escaparHtmlFactura(mensaje)}</p>
        <div class="modal-botones">
          <button type="button" class="btn-cancelar" data-accion="cancelar">Cancelar</button>
          <button type="button" class="${claseConfirmar}" data-accion="confirmar">${escaparHtmlFactura(textoConfirmar)}</button>
        </div>
      </div>
    `;

    const cerrar = (resultado) => {
      document.removeEventListener("keydown", alEscape);
      overlay.remove();
      resolve(resultado);
    };
    const alEscape = (e) => {
      if (e.key === "Escape") cerrar(false);
    };

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) cerrar(false);
    });
    overlay.querySelectorAll("[data-accion]").forEach((boton) => {
      boton.addEventListener("click", () => cerrar(boton.dataset.accion === "confirmar"));
    });
    document.addEventListener("keydown", alEscape);

    document.body.appendChild(overlay);
    overlay.querySelector('[data-accion="cancelar"]')?.focus();
  });
}

// ======================================================
// ===  LISTADO DE FACTURAS  ============================
// ======================================================

const esListadoFacturacion = !!document.getElementById("contenedor") && !!document.getElementById("facturas-total");

const contenedorFacturas = document.getElementById("contenedor");
const inputBusquedaFacturas = document.getElementById("buscar-factura");
const btnLimpiarBusquedaFacturas = document.getElementById("limpiar-busqueda");
const selectEstadoFacturas = document.getElementById("filtro-estado");
const toggleBorradores = document.getElementById("mostrar-borradores");
const errorListadoFacturas = document.getElementById("error-listado");
const contadorFacturas = document.getElementById("contador-listado");

let facturasCargadas = [];
let resumenFacturas = null;
let detalleActualId = null;
let listadoDesactualizado = false;

function mostrarErrorListadoFacturas(mensaje) {
  if (!errorListadoFacturas) return;
  if (!mensaje) {
    errorListadoFacturas.textContent = "";
    errorListadoFacturas.style.display = "none";
    return;
  }
  errorListadoFacturas.textContent = mensaje;
  errorListadoFacturas.style.display = "flex";
}

function actualizarResumenFacturas(resumen) {
  const r = resumen || {};
  const setTexto = (id, valor) => {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
  };

  setTexto("resumen-total", formatearMoneda(r.total_facturado));
  setTexto("resumen-cobrado", formatearMoneda(r.total_cobrado));
  setTexto("resumen-saldo", formatearMoneda(r.saldo_pendiente));
  setTexto("facturacion-count", r.cantidad ?? 0);

  const pagadas = r.pagadas ?? 0;
  const parciales = r.parciales ?? 0;
  const pendientes = r.pendientes ?? 0;
  setTexto(
    "resumen-estados",
    `${pluralizar(pagadas, "pagada", "pagadas")} · ${pluralizar(parciales, "parcial", "parciales")} · ${pluralizar(pendientes, "pendiente", "pendientes")}`
  );

  setTexto("facturas-total", r.cantidad ?? 0);
  const etiquetaTotal = document.getElementById("etiqueta-total");
  if (etiquetaTotal) etiquetaTotal.textContent = (r.cantidad ?? 0) === 1 ? "factura" : "facturas";
  setTexto("facturas-pagadas", pagadas);
  setTexto("facturas-parciales", parciales);
  setTexto("facturas-pendientes", pendientes);

  const borradores = r.borradores ?? 0;
  setTexto("facturas-borradores", borradores);
  const etiquetaBorradores = document.getElementById("etiqueta-borradores");
  if (etiquetaBorradores) etiquetaBorradores.textContent = borradores === 1 ? "borrador" : "borradores";
}

function actualizarBotonLimpiarFacturas() {
  if (btnLimpiarBusquedaFacturas) {
    btnLimpiarBusquedaFacturas.hidden = !(inputBusquedaFacturas?.value || "").trim();
  }
}

function coincideBusquedaFactura(factura, termino) {
  if (!termino) return true;
  return [
    factura?.id_facturacion,
    `#${factura?.id_facturacion}`,
    factura?.nombre_cliente,
    factura?.apellido_cliente,
    nombreClienteFactura(factura?.nombre_cliente, factura?.apellido_cliente),
    factura?.tipo_proyecto,
    factura?.codigo_proyecto,
    formatearFecha(factura?.fecha_facturacion)
  ].some((campo) => normalizarTextoFactura(campo).includes(termino));
}

function obtenerFacturasFiltradas() {
  const termino = normalizarTextoFactura((inputBusquedaFacturas?.value || "").trim());
  const estado = selectEstadoFacturas?.value || "";
  const incluirBorradores = !!toggleBorradores?.checked;

  return facturasCargadas.filter((factura) => {
    if (!incluirBorradores && facturaEstaEnBorrador(factura)) return false;
    if (estado && factura.estado_cobro !== estado) return false;
    return coincideBusquedaFactura(factura, termino);
  });
}

function crearEstadoVacioFacturas({ hayFacturas, conFiltros, incluirBorradores, hayBorradores }) {
  const estado = document.createElement("div");
  estado.className = "estado-vacio";

  let titulo;
  let detalle;
  let accion;
  let claseBoton = "btn-agregar";
  let alHacerClic;
  let icono = ICONO_VACIO_FACTURA;

  if (!hayFacturas) {
    titulo = "Todavía no hay facturas";
    detalle = "Creá la primera factura eligiendo un proyecto y su fecha de emisión.";
    accion = "Nueva factura";
    alHacerClic = () => {
      window.location.href = "agregarFacturacion.html";
    };
  } else if (conFiltros) {
    icono = ICONO_BUSQUEDA_VACIA;
    titulo = "Sin resultados";
    detalle = "No hay facturas que coincidan con la búsqueda o el estado seleccionado.";
    accion = "Limpiar filtros";
    claseBoton = "btn-secundario";
    alHacerClic = () => {
      if (inputBusquedaFacturas) inputBusquedaFacturas.value = "";
      if (selectEstadoFacturas) selectEstadoFacturas.value = "";
      actualizarBotonLimpiarFacturas();
      renderListadoFacturas();
    };
  } else if (!incluirBorradores && hayBorradores) {
    titulo = "No hay facturas activas";
    detalle = "Todas las facturas están en borrador. Podés verlas activando «Mostrar borradores».";
    accion = "Mostrar borradores";
    claseBoton = "btn-secundario";
    alHacerClic = () => {
      if (toggleBorradores) toggleBorradores.checked = true;
      renderListadoFacturas();
    };
  } else {
    titulo = "No hay facturas para mostrar";
    detalle = "Probá cambiando los filtros del listado.";
    accion = "Actualizar";
    claseBoton = "btn-secundario";
    alHacerClic = () => cargarFacturacion();
  }

  estado.innerHTML = `
    <div class="estado-vacio-icono">${icono}</div>
    <h2></h2>
    <p></p>
  `;
  estado.querySelector("h2").textContent = titulo;
  estado.querySelector("p").textContent = detalle;

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = claseBoton;
  boton.textContent = accion;
  boton.addEventListener("click", alHacerClic);

  estado.appendChild(boton);
  return estado;
}

function crearFilaFactura(factura) {
  const fila = document.createElement("tr");
  const enBorrador = facturaEstaEnBorrador(factura);
  fila.className = `fila-factura${enBorrador ? " fila-factura--borrador" : ""}`;

  const cliente = nombreClienteFactura(factura.nombre_cliente, factura.apellido_cliente);
  const proyecto = [factura.tipo_proyecto, factura.codigo_proyecto].filter(Boolean).join(" · ") || "Proyecto sin datos";
  const estado = claseEstado(factura.estado_cobro);
  const saldo = Number(factura.saldo_pendiente) || 0;
  const id = escaparHtmlFactura(factura.id_facturacion);

  const acciones = enBorrador
    ? `
      <button class="btn-restaurar-factura" type="button" data-id="${id}" title="Restaurar la factura #${id}" aria-label="Restaurar la factura #${id}">
        ${ICONO_RESTAURAR}
        <span>Restaurar</span>
      </button>
      <button class="btn-eliminar-definitiva" type="button" data-id="${id}" title="Eliminar definitivamente la factura #${id}" aria-label="Eliminar definitivamente la factura #${id}">
        ${ICONO_BASURA_CHICA}
        <span>Eliminar definitivamente</span>
      </button>`
    : `
      <button class="btn-borrador-factura" type="button" data-id="${id}" title="Enviar a borrador la factura #${id}" aria-label="Enviar a borrador la factura #${id}">
        ${ICONO_BORRADOR}
        <span>Enviar a borrador</span>
      </button>`;

  fila.innerHTML = `
    <td class="celda-factura" data-label="Factura">
      <span class="factura-identidad">
        <span class="factura-numero">Factura #${id}</span>
        ${crearChipEstadoFactura(enBorrador)}
      </span>
      <span class="factura-fecha">${escaparHtmlFactura(formatearFecha(factura.fecha_facturacion))}</span>
    </td>
    <td class="celda-cliente" data-label="Cliente">${escaparHtmlFactura(cliente)}</td>
    <td class="celda-proyecto" data-label="Proyecto">${escaparHtmlFactura(proyecto)}</td>
    <td class="celda-monto" data-label="Monto">${escaparHtmlFactura(formatearMoneda(factura.monto_factura))}</td>
    <td class="celda-cobrado" data-label="Cobrado">${escaparHtmlFactura(formatearMoneda(factura.total_pagado))}</td>
    <td class="celda-saldo" data-label="Saldo">
      <span class="${saldo > 0 ? "saldo-con-deuda" : "saldo-cancelado"}">${escaparHtmlFactura(formatearMoneda(saldo))}</span>
    </td>
    <td class="celda-estado" data-label="Estado">
      <span class="chip chip-${estado}">
        <span class="chip-dot" aria-hidden="true"></span>
        ${escaparHtmlFactura(etiquetaEstado(factura.estado_cobro))}
      </span>
    </td>
    <td class="celda-acciones" data-label="Acciones">
      <div class="acciones-factura">
        <button class="btn-detalle" type="button" data-id="${id}" title="Ver detalle de la factura #${id}" aria-label="Ver detalle de la factura #${id}">
          ${ICONO_OJO}
          <span>Ver detalle</span>
        </button>
        ${acciones}
      </div>
    </td>
  `;

  return fila;
}

function renderListadoFacturas() {
  if (!contenedorFacturas) return;

  contenedorFacturas.innerHTML = "";

  if (facturasCargadas.length === 0) {
    if (contadorFacturas) contadorFacturas.textContent = "Mostrando 0 de 0 facturas";
    contenedorFacturas.appendChild(crearEstadoVacioFacturas({
      hayFacturas: false,
      conFiltros: false,
      incluirBorradores: !!toggleBorradores?.checked,
      hayBorradores: false
    }));
    return;
  }

  const incluirBorradores = !!toggleBorradores?.checked;
  const hayBorradores = facturasCargadas.some((factura) => facturaEstaEnBorrador(factura));
  const filtradas = obtenerFacturasFiltradas();
  const total = facturasCargadas.length;
  const hayFiltros = !!((inputBusquedaFacturas?.value || "").trim() || selectEstadoFacturas?.value);

  if (contadorFacturas) {
    contadorFacturas.textContent = `Mostrando ${filtradas.length} de ${pluralizar(total, "factura", "facturas")}`;
  }

  if (filtradas.length === 0) {
    contenedorFacturas.appendChild(crearEstadoVacioFacturas({
      hayFacturas: true,
      conFiltros: hayFiltros,
      incluirBorradores,
      hayBorradores
    }));
    return;
  }

  const tabla = document.createElement("table");
  tabla.className = "tabla-facturas";
  tabla.innerHTML = `
    <thead>
      <tr>
        <th>Factura</th>
        <th>Cliente</th>
        <th>Proyecto</th>
        <th>Monto</th>
        <th class="celda-cobrado">Cobrado</th>
        <th>Saldo</th>
        <th>Estado</th>
        <th class="celda-acciones">Acciones</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = tabla.querySelector("tbody");
  filtradas.forEach((factura) => tbody.appendChild(crearFilaFactura(factura)));

  contenedorFacturas.appendChild(tabla);
}

async function cargarFacturacion() {
  if (!contenedorFacturas) return;

  mostrarErrorListadoFacturas("");
  if (facturasCargadas.length === 0) {
    contenedorFacturas.innerHTML = '<p class="cargando-listado">Cargando facturas...</p>';
  }

  try {
    const data = await window.facturacionAPI.getFacturacionResumen();
    if (!data) throw new Error("No se pudo cargar la facturación.");

    facturasCargadas = Array.isArray(data.facturas) ? data.facturas : [];
    resumenFacturas = data.resumen || null;
    actualizarResumenFacturas(resumenFacturas);
    renderListadoFacturas();
  } catch (error) {
    console.error("Error al obtener el resumen de facturación:", error);
    facturasCargadas = [];
    resumenFacturas = null;
    actualizarResumenFacturas(null);
    if (contenedorFacturas) contenedorFacturas.innerHTML = "";
    mostrarErrorListadoFacturas(mensajeErrorFactura(error, "No se pudo cargar la facturación. Intentá de nuevo."));
  }
}

function initListadoFacturas() {
  if (!esListadoFacturacion) return;

  inputBusquedaFacturas?.addEventListener("input", () => {
    actualizarBotonLimpiarFacturas();
    renderListadoFacturas();
  });

  btnLimpiarBusquedaFacturas?.addEventListener("click", () => {
    if (!inputBusquedaFacturas) return;
    inputBusquedaFacturas.value = "";
    inputBusquedaFacturas.focus();
    actualizarBotonLimpiarFacturas();
    renderListadoFacturas();
  });

  selectEstadoFacturas?.addEventListener("change", () => {
    renderListadoFacturas();
  });

  toggleBorradores?.addEventListener("change", () => {
    renderListadoFacturas();
  });

  contenedorFacturas?.addEventListener("click", (e) => {
    const btnDetalle = e.target.closest(".btn-detalle");
    if (btnDetalle) {
      abrirDetalle(btnDetalle.dataset.id);
      return;
    }

    const btnBorrador = e.target.closest(".btn-borrador-factura");
    if (btnBorrador) {
      enviarFacturaABorradorListado(btnBorrador.dataset.id, btnBorrador);
      return;
    }

    const btnRestaurar = e.target.closest(".btn-restaurar-factura");
    if (btnRestaurar) {
      restaurarFacturaListado(btnRestaurar.dataset.id, btnRestaurar);
      return;
    }

    const btnEliminar = e.target.closest(".btn-eliminar-definitiva");
    if (btnEliminar) {
      eliminarFacturaDefinitivaListado(btnEliminar.dataset.id, btnEliminar);
    }
  });
}

function buscarFacturaCargada(id) {
  return facturasCargadas.find((f) => String(f.id_facturacion) === String(id));
}

function confirmarEnvioABorrador(id) {
  return confirmarAccion({
    titulo: `¿Enviar la factura #${id} a borrador?`,
    mensaje: "Dejará de mostrarse en el listado principal y de sumar en los totales. Conserva sus ítems y pagos, y podés restaurarla cuando quieras.",
    textoConfirmar: "Enviar a borrador",
    claseConfirmar: "btn-guardar"
  });
}

function confirmarEliminacionDefinitiva(id) {
  return confirmarAccion({
    titulo: `¿Eliminar definitivamente la factura #${id}?`,
    mensaje: "Se eliminarán la factura, sus ítems y sus pagos registrados. Esta acción no se puede deshacer.",
    textoConfirmar: "Eliminar definitivamente"
  });
}

async function enviarFacturaABorradorListado(id, boton) {
  if (!id || boton?.disabled) return;
  const factura = buscarFacturaCargada(id);
  if (!factura || facturaEstaEnBorrador(factura)) return;

  const confirmado = await confirmarEnvioABorrador(id);
  if (!confirmado) return;

  if (boton) boton.disabled = true;
  mostrarErrorListadoFacturas("");

  try {
    await window.facturacionAPI.setFacturaEnBorrador(id, true);
    await cargarFacturacion();
  } catch (error) {
    console.error("Error al enviar la factura a borrador:", error);
    mostrarErrorListadoFacturas(
      mensajeErrorFactura(error, "No se pudo enviar la factura a borrador. Intentá de nuevo.")
    );
    if (boton?.isConnected) boton.disabled = false;
  }
}

async function restaurarFacturaListado(id, boton) {
  if (!id || boton?.disabled) return;
  const factura = buscarFacturaCargada(id);
  if (!factura || !facturaEstaEnBorrador(factura)) return;

  if (boton) boton.disabled = true;
  mostrarErrorListadoFacturas("");

  try {
    await window.facturacionAPI.setFacturaEnBorrador(id, false);
    await cargarFacturacion();
  } catch (error) {
    console.error("Error al restaurar la factura:", error);
    mostrarErrorListadoFacturas(
      mensajeErrorFactura(error, "No se pudo restaurar la factura. Intentá de nuevo.")
    );
    if (boton?.isConnected) boton.disabled = false;
  }
}

async function eliminarFacturaDefinitivaListado(id, boton) {
  if (!id || boton?.disabled) return;
  const factura = buscarFacturaCargada(id);
  if (!factura || !facturaEstaEnBorrador(factura)) return;

  const confirmado = await confirmarEliminacionDefinitiva(id);
  if (!confirmado) return;

  if (boton) boton.disabled = true;
  mostrarErrorListadoFacturas("");

  try {
    await window.facturacionAPI.eliminarFacturaDefinitiva(id);
    await cargarFacturacion();
  } catch (error) {
    console.error("Error al eliminar definitivamente la factura:", error);
    mostrarErrorListadoFacturas(
      mensajeErrorFactura(error, "No se pudo eliminar definitivamente la factura. Intentá de nuevo.")
    );
    if (boton?.isConnected) boton.disabled = false;
  }
}

// ======================================================
// ===  DETALLE DE FACTURA (modal ampliado)  ============
// ======================================================

const modalDetalle = document.getElementById("modal-detalle");
const contenidoDetalle = document.getElementById("detalle-contenido");
const tituloDetalle = document.getElementById("modal-titulo");

function modalDetalleAbierto() {
  return !!modalDetalle && !modalDetalle.hidden;
}

function cerrarDetalle() {
  if (!modalDetalle) return;
  modalDetalle.hidden = true;
  document.body.classList.remove("modal-abierto");
  detalleActualId = null;
  if (listadoDesactualizado) {
    listadoDesactualizado = false;
    cargarFacturacion();
  }
}

function mostrarErrorDetalle(mensaje) {
  const error = document.getElementById("detalle-error");
  if (!error) return;
  if (!mensaje) {
    error.textContent = "";
    error.hidden = true;
    return;
  }
  error.textContent = mensaje;
  error.hidden = false;
}

function construirResumenDetalle(detalle) {
  const estado = claseEstado(detalle.estado_cobro);
  const cliente = nombreClienteFactura(detalle.cliente_nombre, detalle.cliente_apellido);
  const proyecto = [detalle.tipo_proyecto, detalle.codigo_proyecto].filter(Boolean).join(" · ") || "-";
  const enBorrador = facturaEstaEnBorrador(detalle);

  return `
    <div class="detalle-resumen">
      <div class="detalle-dato">
        <span>Cliente</span>
        <strong>${escaparHtmlFactura(cliente)}</strong>
      </div>
      <div class="detalle-dato">
        <span>Proyecto</span>
        <strong>${escaparHtmlFactura(proyecto)}</strong>
      </div>
      <div class="detalle-dato">
        <span>Fecha de emisión</span>
        <strong>${escaparHtmlFactura(formatearFecha(detalle.fecha))}</strong>
      </div>
      <div class="detalle-dato">
        <span>Estado de cobro</span>
        <strong><span class="chip chip-${estado}">
          <span class="chip-dot" aria-hidden="true"></span>
          ${escaparHtmlFactura(etiquetaEstado(detalle.estado_cobro))}
        </span></strong>
      </div>
    </div>

    <div class="detalle-borrador ${enBorrador ? "detalle-borrador--borrador" : ""}">
      <div class="detalle-borrador-texto">
        <span class="detalle-borrador-etiqueta">Estado de la factura</span>
        <div class="detalle-borrador-linea">${crearChipEstadoFactura(enBorrador)}</div>
        <p class="detalle-borrador-nota">${enBorrador
          ? "Factura en borrador. No se muestra en el listado principal ni suma en los totales. Podés restaurarla o eliminarla definitivamente; el borrador no impide gestionar ítems ni pagos."
          : "Las facturas activas no se eliminan directamente. Podés enviarla a borrador para ocultarla del listado y de los totales; después podés restaurarla o eliminarla definitivamente."}</p>
      </div>
      ${enBorrador
        ? `<div class="detalle-borrador-acciones">
            <button type="button" class="btn-restaurar-detalle">
              ${ICONO_RESTAURAR}
              <span>Restaurar</span>
            </button>
            <button type="button" class="btn-eliminar-definitiva-detalle">
              ${ICONO_BASURA_CHICA}
              <span>Eliminar definitivamente</span>
            </button>
          </div>`
        : `<button type="button" class="btn-borrador-detalle">
            ${ICONO_BORRADOR}
            <span>Enviar a borrador</span>
          </button>`}
    </div>

    <div class="detalle-montos">
      <div class="detalle-monto">
        <span>Monto facturado</span>
        <strong>${escaparHtmlFactura(formatearMoneda(detalle.monto_facturado ?? detalle.total_facturado))}</strong>
        <small class="detalle-monto-nota">Costo del proyecto</small>
      </div>
      <div class="detalle-monto">
        <span>Total ítems (desglose)</span>
        <strong>${escaparHtmlFactura(formatearMoneda(detalle.total_items))}</strong>
        <small class="detalle-monto-nota">Informativo</small>
      </div>
      <div class="detalle-monto detalle-monto--cobrado">
        <span>Total cobrado</span>
        <strong>${escaparHtmlFactura(formatearMoneda(detalle.total_pagado))}</strong>
        <small class="detalle-monto-nota">${escaparHtmlFactura(pluralizar((detalle.pagos || []).length, "pago registrado", "pagos registrados"))}</small>
      </div>
      <div class="detalle-monto ${Number(detalle.saldo_pendiente) > 0 ? "detalle-monto--saldo" : "detalle-monto--ok"}">
        <span>Saldo pendiente</span>
        <strong>${escaparHtmlFactura(formatearMoneda(detalle.saldo_pendiente))}</strong>
        <small class="detalle-monto-nota">${Number(detalle.saldo_pendiente) > 0 ? "A cobrar" : "Sin deuda"}</small>
      </div>
    </div>
  `;
}

function construirSeccionItems(detalle) {
  const items = Array.isArray(detalle.items) ? detalle.items : [];
  const filas = items.length
    ? items.map((item) => {
      const subtotal = (Number(item.cantidad) || 0) * (Number(item.precio_unitario) || 0);
      return `
        <tr>
          <td data-label="Descripción">${escaparHtmlFactura(item.descripcion || "-")}${item.id_producto ? ' <span class="item-etiqueta">Producto</span>' : ""}</td>
          <td data-label="Cantidad">${escaparHtmlFactura(item.cantidad)}</td>
          <td data-label="Precio unit.">${escaparHtmlFactura(formatearMoneda(item.precio_unitario))}</td>
          <td data-label="Subtotal">${escaparHtmlFactura(formatearMoneda(subtotal))}</td>
          <td class="celda-acciones" data-label="Acciones">
            <button type="button" class="btn-icono-peligro btn-eliminar-item" data-id="${escaparHtmlFactura(item.id_item)}" aria-label="Eliminar ítem ${escaparHtmlFactura(item.descripcion || "")}" title="Eliminar ítem">
              ${ICONO_BASURA_CHICA}
            </button>
          </td>
        </tr>`;
    }).join("")
    : '<tr><td colspan="5" class="tabla-vacia">Sin ítems cargados.</td></tr>';

  return `
    <section class="detalle-seccion seccion-items">
      <div class="detalle-seccion-cabecera">
        <h3>Ítems</h3>
        <p class="detalle-nota">Desglose informativo. No modifica los productos del proyecto ni el stock.</p>
      </div>
      <div class="tabla-scroll">
        <table class="detalle-tabla">
          <thead>
            <tr>
              <th>Descripción</th>
              <th>Cant.</th>
              <th>Precio unit.</th>
              <th>Subtotal</th>
              <th class="celda-acciones"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>

      <form id="form-item-manual" class="subformulario" novalidate>
        <h4>Agregar ítem manual</h4>
        <div class="subformulario-grid">
          <div class="campo campo--descripcion">
            <label for="item-descripcion">Descripción</label>
            <input type="text" id="item-descripcion" maxlength="200" placeholder="Mano de obra, cableado..." autocomplete="off">
          </div>
          <div class="campo campo--cantidad">
            <label for="item-cantidad">Cantidad</label>
            <input type="number" id="item-cantidad" min="1" step="1" value="1" inputmode="numeric">
          </div>
          <div class="campo campo--precio">
            <label for="item-precio">Precio unitario</label>
            <input type="number" id="item-precio" min="0" step="0.01" placeholder="0,00" inputmode="decimal">
          </div>
          <button type="submit" class="btn-guardar btn-subformulario" id="btn-agregar-item">Agregar ítem</button>
        </div>
        <p id="error-item" class="error-inline" role="alert" hidden></p>
      </form>
    </section>
  `;
}

function construirSeccionPagos(detalle) {
  const pagos = Array.isArray(detalle.pagos) ? detalle.pagos : [];
  const saldo = Number(detalle.saldo_pendiente) || 0;
  const sinSaldo = saldo <= 0;

  const filas = pagos.length
    ? pagos.map((pago) => `
        <tr>
          <td data-label="Fecha">${escaparHtmlFactura(formatearFecha(pago.fecha))}</td>
          <td data-label="Método">${escaparHtmlFactura(pago.metodo_pago || "-")}</td>
          <td data-label="Monto"><strong>${escaparHtmlFactura(formatearMoneda(pago.monto_pago))}</strong></td>
          <td class="celda-acciones" data-label="Acciones">
            <button type="button" class="btn-icono-peligro btn-eliminar-pago" data-id="${escaparHtmlFactura(pago.id_pago)}" aria-label="Eliminar pago de ${escaparHtmlFactura(formatearMoneda(pago.monto_pago))}" title="Eliminar pago">
              ${ICONO_BASURA_CHICA}
            </button>
          </td>
        </tr>`).join("")
    : '<tr><td colspan="4" class="tabla-vacia">Sin pagos registrados.</td></tr>';

  const opcionesMetodo = METODOS_PAGO
    .map((metodo) => `<option value="${escaparHtmlFactura(metodo)}">${escaparHtmlFactura(metodo)}</option>`)
    .join("");

  const montoPrecargado = sinSaldo ? "" : saldo.toFixed(2);

  return `
    <section class="detalle-seccion seccion-pagos">
      <div class="detalle-seccion-cabecera">
        <h3>Pagos</h3>
        <p class="detalle-nota">Los pagos se descuentan del monto facturado (costo del proyecto).</p>
      </div>
      <div class="tabla-scroll">
        <table class="detalle-tabla">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Método</th>
              <th>Monto</th>
              <th class="celda-acciones"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>

      ${sinSaldo
        ? '<p class="pago-completo">La factura no tiene saldo pendiente.</p>'
        : `
      <form id="form-pago" class="subformulario" novalidate>
        <h4>Registrar pago</h4>
        <div class="subformulario-grid subformulario-grid--pago">
          <div class="campo campo--fecha">
            <label for="pago-fecha">Fecha</label>
            <input type="date" id="pago-fecha" value="${hoyISO()}" min="${hoyISO()}" max="${hoyISO()}" readonly aria-readonly="true" title="La fecha del pago es la de hoy">
          </div>
          <div class="campo campo--metodo">
            <label for="pago-metodo">Método de pago</label>
            <select id="pago-metodo">${opcionesMetodo}</select>
          </div>
          <div class="campo campo--monto">
            <label for="pago-monto">Monto</label>
            <input type="number" id="pago-monto" min="0.01" step="0.01" value="${escaparHtmlFactura(montoPrecargado)}" inputmode="decimal">
          </div>
          <button type="submit" class="btn-guardar btn-subformulario" id="btn-agregar-pago">Registrar pago</button>
        </div>
        <p id="error-pago" class="error-inline" role="alert" hidden></p>
      </form>`}
    </section>
  `;
}

// La fecha del pago es la del día: no se puede editar ni elegir otra.
function aplicarFechaPagoHoy(fechaInput = document.getElementById("pago-fecha")) {
  if (!fechaInput) return;
  const hoy = hoyISO();
  fechaInput.value = hoy;
  fechaInput.min = hoy;
  fechaInput.max = hoy;
  fechaInput.readOnly = true;
}

function renderDetalleFactura(detalle) {
  if (!contenidoDetalle) return;

  contenidoDetalle.innerHTML = `
    <div id="detalle-error" class="error-inline" role="alert" hidden></div>
    ${construirResumenDetalle(detalle)}
    ${construirSeccionItems(detalle)}
    ${construirSeccionPagos(detalle)}
  `;

  const formItem = document.getElementById("form-item-manual");
  formItem?.addEventListener("submit", (e) => {
    e.preventDefault();
    agregarItemManualDetalle();
  });

  const formPago = document.getElementById("form-pago");
  formPago?.addEventListener("submit", (e) => {
    e.preventDefault();
    agregarPagoDetalle();
  });

  // La fecha del pago siempre es la de hoy y no se puede modificar.
  const fechaPagoInput = document.getElementById("pago-fecha");
  aplicarFechaPagoHoy(fechaPagoInput);
  fechaPagoInput?.addEventListener("focus", () => aplicarFechaPagoHoy(fechaPagoInput));
  fechaPagoInput?.addEventListener("change", () => aplicarFechaPagoHoy(fechaPagoInput));

  contenidoDetalle.querySelectorAll(".btn-eliminar-item").forEach((btn) => {
    btn.addEventListener("click", () => eliminarItemDetalle(btn.dataset.id));
  });

  contenidoDetalle.querySelectorAll(".btn-eliminar-pago").forEach((btn) => {
    btn.addEventListener("click", () => eliminarPagoDetalle(btn.dataset.id));
  });

  contenidoDetalle.querySelector(".btn-borrador-detalle")?.addEventListener("click", (e) => {
    enviarFacturaABorradorDetalle(e.currentTarget);
  });

  contenidoDetalle.querySelector(".btn-restaurar-detalle")?.addEventListener("click", (e) => {
    restaurarFacturaDetalle(e.currentTarget);
  });

  contenidoDetalle.querySelector(".btn-eliminar-definitiva-detalle")?.addEventListener("click", (e) => {
    eliminarFacturaDefinitivaDetalle(e.currentTarget);
  });
}

async function cargarDetalleFactura(id) {
  if (!contenidoDetalle) return;

  try {
    const detalle = await window.facturacionAPI.getFacturaDetalle(id);
    if (!modalDetalleAbierto()) return;

    if (!detalle) {
      if (tituloDetalle) tituloDetalle.textContent = "Detalle de factura";
      contenidoDetalle.innerHTML = '<p class="detalle-vacio">No se encontró la factura.</p>';
      return;
    }

    if (tituloDetalle) tituloDetalle.textContent = `Factura #${detalle.id_facturacion}`;
    renderDetalleFactura(detalle);
  } catch (error) {
    console.error("Error al obtener detalle de factura:", error);
    if (!contenidoDetalle) return;
    contenidoDetalle.innerHTML = `<div class="error-inline" role="alert">${escaparHtmlFactura(mensajeErrorFactura(error, "No se pudo cargar el detalle de la factura."))}</div>`;
  }
}

async function abrirDetalle(id) {
  if (!modalDetalle || !contenidoDetalle) return;

  detalleActualId = id;
  contenidoDetalle.innerHTML = '<p class="cargando-detalle">Cargando detalle...</p>';
  if (tituloDetalle) tituloDetalle.textContent = `Factura #${id}`;
  modalDetalle.hidden = false;
  document.body.classList.add("modal-abierto");
  document.getElementById("btn-cerrar-modal")?.focus();

  await cargarDetalleFactura(id);
}

async function recargarDetalleActual() {
  if (!detalleActualId) return;
  listadoDesactualizado = true;
  await cargarDetalleFactura(detalleActualId);
}

async function enviarFacturaABorradorDetalle(boton) {
  if (!detalleActualId || !boton || boton.disabled) return;
  const id = detalleActualId;
  const confirmado = await confirmarEnvioABorrador(id);
  if (!confirmado) return;

  boton.disabled = true;
  mostrarErrorDetalle("");

  try {
    await window.facturacionAPI.setFacturaEnBorrador(id, true);
    await recargarDetalleActual();
  } catch (error) {
    console.error("Error al enviar la factura a borrador:", error);
    mostrarErrorDetalle(
      mensajeErrorFactura(error, "No se pudo enviar la factura a borrador. Intentá de nuevo.")
    );
    if (boton.isConnected) boton.disabled = false;
  }
}

async function restaurarFacturaDetalle(boton) {
  if (!detalleActualId || !boton || boton.disabled) return;
  const id = detalleActualId;
  boton.disabled = true;
  mostrarErrorDetalle("");

  try {
    await window.facturacionAPI.setFacturaEnBorrador(id, false);
    await recargarDetalleActual();
  } catch (error) {
    console.error("Error al restaurar la factura:", error);
    mostrarErrorDetalle(
      mensajeErrorFactura(error, "No se pudo restaurar la factura. Intentá de nuevo.")
    );
    if (boton.isConnected) boton.disabled = false;
  }
}

async function eliminarFacturaDefinitivaDetalle(boton) {
  if (!detalleActualId || !boton || boton.disabled) return;
  const id = detalleActualId;
  const confirmado = await confirmarEliminacionDefinitiva(id);
  if (!confirmado) return;

  boton.disabled = true;
  mostrarErrorDetalle("");

  try {
    await window.facturacionAPI.eliminarFacturaDefinitiva(id);
    listadoDesactualizado = true;
    cerrarDetalle();
  } catch (error) {
    console.error("Error al eliminar definitivamente la factura:", error);
    mostrarErrorDetalle(
      mensajeErrorFactura(error, "No se pudo eliminar definitivamente la factura. Intentá de nuevo.")
    );
    if (boton.isConnected) boton.disabled = false;
  }
}

async function agregarItemManualDetalle() {
  if (!detalleActualId) return;

  const descripcionInput = document.getElementById("item-descripcion");
  const cantidadInput = document.getElementById("item-cantidad");
  const precioInput = document.getElementById("item-precio");
  const errorElem = document.getElementById("error-item");
  const btn = document.getElementById("btn-agregar-item");

  const mostrarError = (mensaje) => {
    if (!errorElem) return;
    errorElem.textContent = mensaje;
    errorElem.hidden = false;
  };

  if (errorElem) errorElem.hidden = true;
  mostrarErrorDetalle("");

  const descripcion = (descripcionInput?.value || "").trim();
  const cantidad = Number(cantidadInput?.value);
  const precio = Number(precioInput?.value);

  if (!descripcion) {
    mostrarError("Ingresá una descripción para el ítem.");
    descripcionInput?.focus();
    return;
  }
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    mostrarError("La cantidad debe ser un número entero mayor a 0.");
    cantidadInput?.focus();
    return;
  }
  if (precioInput?.value === "" || !Number.isFinite(precio) || precio < 0) {
    mostrarError("Ingresá un precio unitario válido (mayor o igual a 0).");
    precioInput?.focus();
    return;
  }

  if (btn) btn.disabled = true;

  try {
    await window.facturacionAPI.agregarItemManual(detalleActualId, {
      descripcion,
      cantidad,
      precio_unitario: precio
    });
    await recargarDetalleActual();
  } catch (error) {
    console.error("Error al agregar ítem:", error);
    mostrarError(mensajeErrorFactura(error, "No se pudo agregar el ítem."));
    if (btn) btn.disabled = false;
  }
}

async function eliminarItemDetalle(idItem) {
  if (!detalleActualId || !idItem) return;
  const confirmado = await confirmarAccion({
    titulo: "¿Eliminar el ítem?",
    mensaje: "Se quitará este ítem del desglose de la factura. El monto facturado (costo del proyecto) no cambia."
  });
  if (!confirmado) return;

  try {
    await window.facturacionAPI.eliminarItemFactura(idItem);
    await recargarDetalleActual();
  } catch (error) {
    console.error("Error al eliminar ítem:", error);
    mostrarErrorDetalle(mensajeErrorFactura(error, "No se pudo eliminar el ítem."));
  }
}

async function agregarPagoDetalle() {
  if (!detalleActualId) return;

  const fechaInput = document.getElementById("pago-fecha");
  const metodoInput = document.getElementById("pago-metodo");
  const montoInput = document.getElementById("pago-monto");
  const errorElem = document.getElementById("error-pago");
  const btn = document.getElementById("btn-agregar-pago");

  const mostrarError = (mensaje) => {
    if (!errorElem) return;
    errorElem.textContent = mensaje;
    errorElem.hidden = false;
  };

  if (errorElem) errorElem.hidden = true;
  mostrarErrorDetalle("");

  aplicarFechaPagoHoy(fechaInput);
  const fecha = (fechaInput?.value || "").trim();
  const metodo = (metodoInput?.value || "").trim();
  const montoTexto = (montoInput?.value || "").trim();
  const monto = Number(montoTexto);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    mostrarError("Seleccioná una fecha válida para el pago.");
    fechaInput?.focus();
    return;
  }
  if (fecha !== hoyISO()) {
    mostrarError(`La fecha del pago debe ser la de hoy (${formatearFecha(hoyISO())}).`);
    fechaInput?.focus();
    return;
  }
  if (!metodo) {
    mostrarError("Seleccioná un método de pago válido.");
    metodoInput?.focus();
    return;
  }
  if (montoTexto === "" || !Number.isFinite(monto) || monto <= 0) {
    mostrarError("Ingresá un monto de pago mayor a 0.");
    montoInput?.focus();
    return;
  }

  if (btn) btn.disabled = true;

  try {
    await window.facturacionAPI.agregarPago(detalleActualId, {
      fecha,
      metodo_pago: metodo,
      monto_pago: monto
    });
    await recargarDetalleActual();
  } catch (error) {
    console.error("Error al registrar pago:", error);
    mostrarError(mensajeErrorFactura(error, "No se pudo registrar el pago."));
    if (btn) btn.disabled = false;
  }
}

async function eliminarPagoDetalle(idPago) {
  if (!detalleActualId || !idPago) return;
  const confirmado = await confirmarAccion({
    titulo: "¿Eliminar el pago?",
    mensaje: "Se quitará este pago del registro de la factura y el saldo pendiente se recalculará."
  });
  if (!confirmado) return;

  try {
    await window.facturacionAPI.eliminarPago(idPago);
    await recargarDetalleActual();
  } catch (error) {
    console.error("Error al eliminar pago:", error);
    mostrarErrorDetalle(mensajeErrorFactura(error, "No se pudo eliminar el pago."));
  }
}

document.getElementById("btn-cerrar-modal")?.addEventListener("click", cerrarDetalle);
modalDetalle?.addEventListener("click", (e) => {
  if (e.target === modalDetalle) cerrarDetalle();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (document.querySelector(".confirmacion-overlay")) return;
  if (modalDetalleAbierto()) cerrarDetalle();
});

// ======================================================
// ===  ALTA DE FACTURA (agregarFacturacion.html)  ======
// ======================================================

const esAltaFacturacion = !!document.getElementById("form-agregar-factura");

function mostrarErrorFactura(mensaje) {
  const errorDiv = document.getElementById("mensaje-error");
  if (!errorDiv) return;
  if (!mensaje) {
    errorDiv.textContent = "";
    errorDiv.classList.remove("visible");
    errorDiv.style.display = "none";
    return;
  }
  errorDiv.textContent = mensaje;
  errorDiv.classList.add("visible");
  errorDiv.style.display = "flex";
}

function mostrarErrorCampoFactura(idCampo, visible) {
  const input = document.getElementById(idCampo);
  const error = document.getElementById(`err-${idCampo}`);
  if (input) input.classList.toggle("error", !!visible);
  if (error) error.classList.toggle("visible", !!visible);
}

const MSG_FECHA_FACTURA = "Seleccioná la fecha de la factura.";

// El alta de factura solo acepta la fecha del día: no se pueden emitir
// facturas con fecha pasada ni futura.
function mostrarErrorFechaFactura(mensaje) {
  const error = document.getElementById("err-fecha-factura");
  if (error) error.textContent = mensaje || MSG_FECHA_FACTURA;
  mostrarErrorCampoFactura("fecha-factura", true);
}

function aplicarRangoFechaFactura(fechaInput) {
  if (!fechaInput) return;
  const hoy = hoyISO();
  fechaInput.min = hoy;
  fechaInput.max = hoy;
}

function limpiarErroresCamposFactura() {
  mostrarErrorCampoFactura("proyecto-factura", false);
  mostrarErrorCampoFactura("fecha-factura", false);
}

async function cargarProyectosEnSelectFactura(selectElement) {
  if (!selectElement) return;
  try {
    const proyectos = await window.proyectoAPI.getProyectos();
    selectElement.innerHTML = '<option value="">Seleccione un Proyecto</option>';
    (proyectos || []).forEach((p) => {
      const option = document.createElement("option");
      option.value = p.id_proyecto;
      const cliente = nombreClienteFactura(p.cliente_nombre, p.cliente_apellido);
      option.dataset.cliente = cliente;
      option.dataset.costo = p.costo || 0;
      const etiquetaProyecto = [p.codigo, p.tipo].filter(Boolean).join(" · ") || `Proyecto #${p.id_proyecto}`;
      option.textContent = `${etiquetaProyecto} — ${cliente}`;
      selectElement.appendChild(option);
    });
  } catch (error) {
    console.error("Error al cargar proyectos:", error);
    mostrarErrorFactura("No se pudieron cargar los proyectos. Intentá de nuevo.");
  }
}

function renderVistaItemsProyecto(productos) {
  const seccion = document.getElementById("vista-items");
  const lista = document.getElementById("vista-items-lista");
  const vacio = document.getElementById("vista-items-vacio");
  if (!seccion || !lista || !vacio) return;

  const items = Array.isArray(productos) ? productos : [];
  lista.innerHTML = "";

  if (items.length === 0) {
    seccion.hidden = false;
    lista.hidden = true;
    vacio.hidden = false;
    return;
  }

  items.forEach((producto) => {
    const li = document.createElement("li");
    li.className = "vista-items-item";
    const detalleTipo = producto.tipo ? `${producto.tipo}` : "";
    li.innerHTML = `
      <span class="vista-items-nombre">${escaparHtmlFactura(producto.nombre || "Producto")}</span>
      <span class="vista-items-meta">${escaparHtmlFactura([detalleTipo, `Cantidad: ${producto.cantidad ?? 1}`].filter(Boolean).join(" · "))}</span>
    `;
    lista.appendChild(li);
  });

  seccion.hidden = false;
  lista.hidden = false;
  vacio.hidden = true;
}

function limpiarVistaItemsProyecto() {
  const seccion = document.getElementById("vista-items");
  const lista = document.getElementById("vista-items-lista");
  if (seccion) seccion.hidden = true;
  if (lista) lista.innerHTML = "";
}

let consultaProductosProyecto = 0;

async function cargarVistaItemsProyecto(idProyecto) {
  if (!idProyecto) {
    limpiarVistaItemsProyecto();
    return;
  }

  const seccion = document.getElementById("vista-items");
  const lista = document.getElementById("vista-items-lista");
  const vacio = document.getElementById("vista-items-vacio");
  const solicitud = ++consultaProductosProyecto;

  if (seccion) seccion.hidden = false;
  if (vacio) vacio.hidden = true;
  if (lista) {
    lista.hidden = false;
    lista.innerHTML = '<li class="vista-items-cargando">Cargando productos del proyecto...</li>';
  }

  try {
    const productos = await window.productoProyectoAPI.getProductosProyecto(idProyecto);
    if (solicitud !== consultaProductosProyecto) return;
    renderVistaItemsProyecto(productos);
  } catch (error) {
    if (solicitud !== consultaProductosProyecto) return;
    console.error("Error al cargar productos del proyecto:", error);
    if (lista) lista.innerHTML = '<li class="vista-items-cargando">No se pudieron cargar los productos del proyecto.</li>';
  }
}

function initSelectorProyectoFactura(selectElement) {
  const inputCliente = document.getElementById("cliente-factura");
  const inputCosto = document.getElementById("costo-factura");

  selectElement?.addEventListener("change", () => {
    const opcion = selectElement.selectedOptions[0];
    mostrarErrorCampoFactura("proyecto-factura", false);

    if (!opcion || !opcion.value) {
      if (inputCliente) inputCliente.value = "";
      if (inputCosto) inputCosto.value = "";
      cargarVistaItemsProyecto(null);
      return;
    }

    if (inputCliente) inputCliente.value = opcion.dataset.cliente || "-";
    if (inputCosto) inputCosto.value = formatearMoneda(opcion.dataset.costo);
    cargarVistaItemsProyecto(opcion.value);
  });
}

async function crearFactura() {
  mostrarErrorFactura("");
  limpiarErroresCamposFactura();

  const selectProyecto = document.getElementById("proyecto-factura");
  const idProyecto = parseInt(selectProyecto?.value, 10) || null;
  const fechaInput = document.getElementById("fecha-factura");
  const fecha = (fechaInput?.value || "").trim();

  let valido = true;
  let primerInvalido = null;
  if (!idProyecto) {
    mostrarErrorCampoFactura("proyecto-factura", true);
    primerInvalido = selectProyecto;
    valido = false;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    mostrarErrorFechaFactura(MSG_FECHA_FACTURA);
    if (!primerInvalido) primerInvalido = fechaInput;
    valido = false;
  } else if (fecha !== hoyISO()) {
    mostrarErrorFechaFactura(
      `La fecha de la factura debe ser la de hoy (${formatearFecha(hoyISO())}).`
    );
    if (!primerInvalido) primerInvalido = fechaInput;
    valido = false;
  }
  if (!valido) {
    primerInvalido?.focus();
    return;
  }

  const btnGuardar = document.getElementById("btn-guardar");
  if (btnGuardar) btnGuardar.disabled = true;

  try {
    await window.facturacionAPI.addFacturacion(idProyecto, fecha);
    window.location.href = "facturacion.html";
  } catch (error) {
    console.error("Error al crear factura:", error);
    mostrarErrorFactura(mensajeErrorFactura(error, "No se pudo crear la factura. Intentá de nuevo."));
    if (btnGuardar) btnGuardar.disabled = false;
  }
}

function initFormAgregarFactura() {
  const form = document.getElementById("form-agregar-factura");
  const fechaInput = document.getElementById("fecha-factura");
  if (fechaInput && !fechaInput.value) fechaInput.value = hoyISO();
  aplicarRangoFechaFactura(fechaInput);

  // Si la app quedó abierta y cambió el día, el rango se actualiza al enfocar.
  fechaInput?.addEventListener("focus", () => aplicarRangoFechaFactura(fechaInput));

  fechaInput?.addEventListener("input", () => {
    const error = document.getElementById("err-fecha-factura");
    if (error) error.textContent = MSG_FECHA_FACTURA;
    mostrarErrorCampoFactura("fecha-factura", false);
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    crearFactura();
  });
}

// ======================================================
// ===  INICIALIZACIÓN  =================================
// ======================================================

document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("facturacion.html") || esListadoFacturacion) {
    initListadoFacturas();
    await cargarFacturacion();
  }

  if (pathname.includes("agregarFacturacion.html") || esAltaFacturacion) {
    const selectProyecto = document.getElementById("proyecto-factura");
    initFormAgregarFactura();
    initSelectorProyectoFactura(selectProyecto);
    await cargarProyectosEnSelectFactura(selectProyecto);
  }
});
