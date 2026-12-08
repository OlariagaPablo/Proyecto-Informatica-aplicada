// Botón "home" -> vuelve al index
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});
// Botón "+ Agregar" -> va a agregarFacturacion.html
document.getElementById("btn-add-factura")?.addEventListener("click", () => {
  window.location.href = "agregarFacturacion.html";
});

// Botón "Cancelar" en agregarFacturacion.html -> vuelve a la lista
document.getElementById("btn-cancelar")?.addEventListener("click", () => {
  window.location.href = "facturacion.html";
});

// ---------- Helpers de formato ----------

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
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

// ---------- Funciones Backend ----------

async function getFacturacionResumen() {
  try {
    return await window.facturacionAPI.getFacturacionResumen();
  } catch (error) {
    console.error("Error al obtener el resumen de facturación:", error);
    return null;
  }
}

function actualizarResumen(resumen) {
  const r = resumen || {};
  const setTexto = (id, valor) => {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
  };

  setTexto("resumen-total", formatearMoneda(r.total_facturado));
  setTexto("resumen-cobrado", formatearMoneda(r.total_cobrado));
  setTexto("resumen-saldo", formatearMoneda(r.saldo_pendiente));
  setTexto("facturacion-count", r.cantidad ?? 0);
  setTexto("resumen-promedio", formatearMoneda(r.promedio));
}

const ESTADOS_FACTURA = {
  pagada: { texto: "Pagada", clase: "estado-pagada" },
  parcial: { texto: "Parcial", clase: "estado-parcial" },
  pendiente: { texto: "Pendiente", clase: "estado-pendiente" }
};

function badgeEstado(estado) {
  const info = ESTADOS_FACTURA[estado] || ESTADOS_FACTURA.pendiente;
  return `<span class="estado-badge ${info.clase}">${info.texto}</span>`;
}

async function cargarFacturacion() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  contenedor.innerHTML = '<p class="contador">Cargando facturas...</p>';

  const data = await getFacturacionResumen();

  if (!data) {
    actualizarResumen(null);
    contenedor.innerHTML = '<p class="contador">No se pudo cargar la facturación.</p>';
    return;
  }

  const { facturas, resumen } = data;
  actualizarResumen(resumen);

  contenedor.innerHTML = "";

  if (!facturas || facturas.length === 0) {
    contenedor.innerHTML = '<p class="contador">Todavía no hay facturas cargadas.</p>';
    return;
  }

  facturas.forEach((factura) => {
    const saldo = Number(factura.saldo) || 0;
    const facturaDiv = document.createElement("div");
    facturaDiv.classList.add("factura-item");
    facturaDiv.innerHTML = `
      <div class="factura-info">
        <p class="factura-titulo">Factura #${factura.id_facturacion} ${badgeEstado(factura.estado)}</p>
        <p class="factura-meta">${factura.tipo_proyecto || "Proyecto sin tipo"} · Código: ${factura.codigo_proyecto || "-"}</p>
        <p class="factura-meta">Cliente: ${factura.nombre_cliente || "-"}</p>
        <p class="factura-meta">Fecha: ${formatearFecha(factura.fecha_facturacion)}</p>
      </div>
      <div class="factura-derecha">
        <div class="factura-monto">${formatearMoneda(factura.monto_factura)}</div>
        <p class="factura-meta">Pagado: ${formatearMoneda(factura.total_pagado)}</p>
        <p class="factura-meta ${saldo > 0 ? "saldo-pendiente" : "saldo-ok"}">Saldo: ${formatearMoneda(saldo)}</p>
        <button class="btn-detalle" type="button" data-id="${factura.id_facturacion}">Ver detalle</button>
      </div>
    `;
    contenedor.appendChild(facturaDiv);
  });

  contenedor.querySelectorAll(".btn-detalle").forEach((btn) => {
    btn.addEventListener("click", () => abrirDetalle(btn.dataset.id));
  });
}

// ---------- Detalle de factura (modal) ----------

function cerrarDetalle() {
  const modal = document.getElementById("modal-detalle");
  if (!modal) return;
  modal.hidden = true;
  document.body.classList.remove("modal-abierto");
}

async function abrirDetalle(id) {
  const modal = document.getElementById("modal-detalle");
  const contenido = document.getElementById("detalle-contenido");
  const titulo = document.getElementById("modal-titulo");
  if (!modal || !contenido) return;

  contenido.innerHTML = '<p class="contador">Cargando detalle...</p>';
  modal.hidden = false;
  document.body.classList.add("modal-abierto");

  try {
    const detalle = await window.facturacionAPI.getFacturaDetalle(id);

    if (!detalle) {
      contenido.innerHTML = '<p class="contador">No se encontró la factura.</p>';
      return;
    }

    if (titulo) titulo.textContent = `Factura #${detalle.id_facturacion}`;

    const items = Array.isArray(detalle.items) ? detalle.items : [];
    const pagos = Array.isArray(detalle.pagos) ? detalle.pagos : [];
    const montoFactura = Number(detalle.costo_presupuestado) || 0;
    const totalItems = Number(detalle.total_facturado) || 0;
    const totalPagado = Number(detalle.total_pagado) || 0;
    const saldo = montoFactura - totalPagado;
    const cliente = [detalle.cliente_nombre, detalle.cliente_apellido].filter(Boolean).join(" ") || "-";

    const filasItems = items.length
      ? items.map((item) => `
          <tr>
            <td>${item.descripcion || "-"}</td>
            <td>${item.cantidad}</td>
            <td>${formatearMoneda(item.precio_unitario)}</td>
            <td>${formatearMoneda(Number(item.cantidad) * Number(item.precio_unitario))}</td>
          </tr>`).join("")
      : '<tr><td colspan="4" class="tabla-vacia">Sin ítems cargados.</td></tr>';

    const filasPagos = pagos.length
      ? pagos.map((pago) => `
          <tr>
            <td>${formatearFecha(pago.fecha)}</td>
            <td>${pago.metodo_pago || "-"}</td>
            <td>${formatearMoneda(pago.monto_pago)}</td>
            <td>${pago.estado || "-"}</td>
          </tr>`).join("")
      : '<tr><td colspan="4" class="tabla-vacia">Sin pagos registrados.</td></tr>';

    contenido.innerHTML = `
      <div class="detalle-resumen">
        <div><span>Cliente</span><strong>${cliente}</strong></div>
        <div><span>Proyecto</span><strong>${detalle.tipo_proyecto || "-"}${detalle.codigo_proyecto ? " · " + detalle.codigo_proyecto : ""}</strong></div>
        <div><span>Fecha</span><strong>${formatearFecha(detalle.fecha)}</strong></div>
        <div><span>Monto facturado</span><strong>${formatearMoneda(montoFactura)}</strong></div>
        <div><span>Total ítems</span><strong>${formatearMoneda(totalItems)}</strong></div>
        <div><span>Total pagado</span><strong>${formatearMoneda(totalPagado)}</strong></div>
        <div><span>Saldo</span><strong class="${saldo > 0 ? "saldo-pendiente" : "saldo-ok"}">${formatearMoneda(saldo)}</strong></div>
      </div>

      <h3>Ítems</h3>
      <div class="tabla-scroll">
        <table class="detalle-tabla">
          <thead>
            <tr><th>Descripción</th><th>Cant.</th><th>Precio unit.</th><th>Subtotal</th></tr>
          </thead>
          <tbody>${filasItems}</tbody>
        </table>
      </div>

      <h3>Pagos</h3>
      <div class="tabla-scroll">
        <table class="detalle-tabla">
          <thead>
            <tr><th>Fecha</th><th>Método</th><th>Monto</th><th>Estado</th></tr>
          </thead>
          <tbody>${filasPagos}</tbody>
        </table>
      </div>
    `;
  } catch (error) {
    console.error("Error al obtener detalle de factura:", error);
    contenido.innerHTML = '<p class="contador">No se pudo cargar el detalle.</p>';
  }
}

document.getElementById("btn-cerrar-modal")?.addEventListener("click", cerrarDetalle);
document.getElementById("modal-detalle")?.addEventListener("click", (e) => {
  if (e.target.id === "modal-detalle") cerrarDetalle();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cerrarDetalle();
});

// ---------- Crear (agregarFacturacion.html) ----------

function mostrarErrorFactura(mensaje) {
  const errorDiv = document.getElementById("mensaje-error");
  if (errorDiv) {
    errorDiv.textContent = mensaje;
    errorDiv.classList.add("visible");
  }
}

function limpiarErrorFactura() {
  const errorDiv = document.getElementById("mensaje-error");
  if (errorDiv) {
    errorDiv.textContent = "";
    errorDiv.classList.remove("visible");
  }
}

async function cargarProyectosEnSelectFactura(selectElement) {
  try {
    const proyectos = await window.proyectoAPI.getProyectos();
    selectElement.innerHTML = '<option value="">Seleccione un Proyecto</option>';
    proyectos.forEach((p) => {
      const option = document.createElement("option");
      option.value = p.id_proyecto;
      const cliente = [p.cliente_nombre, p.cliente_apellido].filter(Boolean).join(" ");
      option.dataset.cliente = cliente || "-";
      option.dataset.costo = p.costo || 0;
      option.textContent = `${p.codigo || p.tipo} ${cliente ? "- " + cliente : ""}`;
      selectElement.appendChild(option);
    });
  } catch (error) {
    console.error("Error al cargar proyectos:", error);
    mostrarErrorFactura("No se pudieron cargar los proyectos.");
  }
}

function initSelectorProyectoFactura(selectElement) {
  const inputCliente = document.getElementById("cliente-factura");
  const inputCosto = document.getElementById("costo-factura");

  selectElement?.addEventListener("change", () => {
    const opcion = selectElement.selectedOptions[0];
    if (!opcion || !opcion.value) {
      inputCliente.value = "";
      inputCosto.value = "";
      return;
    }
    inputCliente.value = opcion.dataset.cliente || "-";
    inputCosto.value = formatearMoneda(opcion.dataset.costo);
  });
}

async function crearFactura() {
  limpiarErrorFactura();

  const idProyecto = parseInt(document.getElementById("proyecto-factura")?.value) || null;
  const fecha = document.getElementById("fecha-factura")?.value;

  if (!idProyecto) {
    mostrarErrorFactura("Seleccioná un proyecto para facturar.");
    return;
  }
  if (!fecha) {
    mostrarErrorFactura("Seleccioná una fecha para la factura.");
    return;
  }

  try {
    await window.facturacionAPI.addFacturacion(idProyecto, fecha);
    window.location.href = "facturacion.html";
  } catch (error) {
    console.error("Error al crear factura:", error);
    mostrarErrorFactura(error?.message || "No se pudo crear la factura. Intentá de nuevo.");
  }
}

function initFormAgregarFactura() {
  const form = document.getElementById("form-agregar-factura");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    crearFactura();
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("facturacion.html")) {
    await cargarFacturacion();
  }

  if (pathname.includes("agregarFacturacion.html")) {
    const selectProyecto = document.getElementById("proyecto-factura");
    await cargarProyectosEnSelectFactura(selectProyecto);
    initSelectorProyectoFactura(selectProyecto);
    initFormAgregarFactura();
  }
});