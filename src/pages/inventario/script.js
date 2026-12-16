// script.js - Funcionalidades de la vista Inventario

// ---------- Navegación ----------

// Botón "home" -> vuelve al index
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
});

// Botón "+ Agregar" -> va a agregarProducto.html
document.getElementById("btn-add-producto")?.addEventListener("click", () => {
  window.location.href = "agregarProducto.html";
});

// Botón "Cancelar" en agregarProducto.html y modificarProducto.html -> vuelve a la lista
document.getElementById("btn-cancelar")?.addEventListener("click", () => {
  window.location.href = "inventario.html";
});

// Flecha de volver de los formularios -> vuelve a la lista
document.getElementById("volver-inventario")?.addEventListener("click", () => {
  window.location.href = "inventario.html";
});

// ---------- Backend y UI ----------

// Obtener productos del backend
async function getProductos() {
  try {
    const productos = await window.inventarioAPI.getInventario();
    return productos;
  } catch (error) {
    console.error("Error al obtener productos:", error);
    return [];
  }
}

async function getProductoById(id) {
  try {
    const producto = await window.inventarioAPI.getProductoById(id);
    return producto;
  } catch (error) {
    console.error("Error al obtener producto por ID:", error);
    return null;
  }
}

async function getProductosEliminados() {
  try {
    return await window.inventarioAPI.getProductosEliminados();
  } catch (error) {
    console.error("Error al obtener productos eliminados:", error);
    return [];
  }
}

async function obtenerProductoPorId() {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) throw new Error("ID de producto no proporcionado en la URL");
    const producto = await getProductoById(id);
    return producto;
  } catch (error) {
    console.error("Error al obtener producto por ID:", error);
    return null;
  }
}

// Función reescrita usando async/await
async function validarDuplicadosProducto(nombre, id_proveedor, id_tipo) {
  try {
    // Usamos await para esperar el resultado de la promesa
    const productos = await getProductos();
    const proveedorNombre = id_proveedor ? (await window.proveedorAPI.getProveedorById(id_proveedor))?.nombre : null;

    // Si obtenemos la lista, realizamos la validación
    const validacion = productos.some(producto =>
      producto.nombre === nombre &&
      producto.proveedor_nombre === proveedorNombre &&
      producto.id_tipo === id_tipo
    );
    return validacion; // true si es duplicado, false si no lo es
  } catch (error) {
    // Si hay un error al obtener los productos (ej: error de API/DB)
    console.error("Error al obtener la lista de productos para validación:", error);
  }
}

// Quita el prefijo que agrega Electron ("Error invoking remote method ...")
function mensajeDeError(error) {
  return String(error?.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

const IDS_ALTA = { nombre: 'nombre-producto', tipo: 'tipo-producto', potencia: 'potencia-producto', precio: 'precio-producto', stock: 'stock-producto', proveedor: 'proveedor-producto', umbral: 'umbral-minimo' };
const IDS_MOD = { nombre: 'mod-nombre', tipo: 'mod-tipo', potencia: 'mod-potencia', precio: 'mod-precio', stock: 'mod-stock', proveedor: 'mod-proveedor', umbral: 'mod-umbral-minimo' };

// ---------- Validación de formulario (mismo patrón que cliente y proveedor) ----------

const REGLAS_PRODUCTO = {
  nombre: v => v.length >= 2,
  tipo: v => v !== '',
  potencia: v => Number(v) > 0,
  precio: v => v !== '' && Number(v) >= 0,
  stock: v => /^\d+$/.test(v),
  proveedor: v => v !== '',
  umbral: v => v === '' || /^\d+$/.test(v)
};

function setErrorCampo(id) {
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

function setValidCampo(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;
  input.classList.remove('error');
  input.classList.add('valid');
  if (err) err.classList.remove('visible');
}

function limpiarEstadoCampo(id) {
  document.getElementById(id)?.classList.remove('error', 'valid');
  document.getElementById(`err-${id}`)?.classList.remove('visible');
}

// La potencia solo se valida si el tipo elegido es Panel (id_tipo = 1).
function campoAplica(campo, ids) {
  if (campo !== 'potencia') return true;
  return parseInt(document.getElementById(ids.tipo)?.value) === 1;
}

// `exigirProveedor` es false al modificar: un producto puede haber quedado sin proveedor.
function validarCampoProducto(campo, ids, exigirProveedor) {
  const id = ids[campo];
  const input = document.getElementById(id);
  if (!input) return true;
  if (!campoAplica(campo, ids) || (campo === 'proveedor' && !exigirProveedor)) {
    limpiarEstadoCampo(id);
    return true;
  }
  // El umbral es opcional: vacío queda neutro, sin verde ni rojo.
  const valor = String(input.value ?? '').trim();
  if (campo === 'umbral' && valor === '') {
    limpiarEstadoCampo(id);
    return true;
  }
  const valido = REGLAS_PRODUCTO[campo](valor);
  valido ? setValidCampo(id) : setErrorCampo(id);
  return valido;
}

function validarProducto(ids, exigirProveedor) {
  let valido = true;
  let primerInvalido = null;
  Object.keys(ids).forEach((campo) => {
    if (!validarCampoProducto(campo, ids, exigirProveedor)) {
      valido = false;
      if (!primerInvalido) primerInvalido = document.getElementById(ids[campo]);
    }
  });
  if (primerInvalido) primerInvalido.focus();
  return valido;
}

function inicializarValidacionesProducto(ids, exigirProveedor) {
  Object.keys(ids).forEach((campo) => {
    const input = document.getElementById(ids[campo]);
    if (!input) return;
    input.addEventListener('blur', () => validarCampoProducto(campo, ids, exigirProveedor));
    const alCambiar = () => {
      limpiarError();
      if (input.classList.contains('error')) validarCampoProducto(campo, ids, exigirProveedor);
    };
    input.addEventListener('input', alCambiar);
    input.addEventListener('change', alCambiar);
  });
  // Al cambiar el tipo, el estado de la potencia deja de valer
  document.getElementById(ids.tipo)?.addEventListener('change', () => limpiarEstadoCampo(ids.potencia));
}

function mostrarError(mensaje) {
    const errorDiv = document.getElementById("mensaje-error-duplicado");
    if (errorDiv) {
        // Establecer el contenido
        errorDiv.textContent = mensaje;

        // Agregar la clase CSS y mostrar el elemento
        errorDiv.classList.add('error-notification');
        errorDiv.style.display = 'flex'; // Usamos 'flex' si el CSS usa display: flex
        // Desplazarse al mensaje de error
        errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function limpiarError() {
    const errorDiv = document.getElementById("mensaje-error-duplicado");
    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.style.display = 'none'; // Ocultar el elemento
    }
}

// ---------- INVENTARIO: Listado ----------

const contenedorProductos = document.getElementById("contenedor");
const esListadoInventario = !!contenedorProductos && !!document.getElementById("productos-activos");
const inputBusquedaProductos = document.getElementById("buscar-producto");
const btnLimpiarProductos = document.getElementById("limpiar-busqueda");
const toggleEliminadosProductos = document.getElementById("mostrar-eliminados");
const toggleStockBajoProductos = document.getElementById("solo-stock-bajo");
const countActivos = document.getElementById("productos-activos");
const countEliminados = document.getElementById("productos-eliminados");
const countStockBajo = document.getElementById("productos-stock-bajo");
const etiquetaActivos = document.getElementById("etiqueta-activos");
const etiquetaEliminados = document.getElementById("etiqueta-eliminados");
const etiquetaStockBajo = document.getElementById("etiqueta-stock-bajo");
const contadorProductos = document.getElementById("contador-listado");
const errorProductos = document.getElementById("error-msg");
const btnNuevoProducto = document.getElementById("btn-add-producto");

const ICONO_LAPIZ_PRODUCTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 20h9"></path>
  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
</svg>`;

const ICONO_ELIMINAR_PRODUCTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 6h18"></path>
  <path d="M8 6V4h8v2"></path>
  <path d="m19 6-1 14H6L5 6"></path>
  <path d="M10 11v5"></path>
  <path d="M14 11v5"></path>
</svg>`;

const ICONO_RESTAURAR_PRODUCTO = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 3v5h5"></path>
  <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"></path>
</svg>`;

const ICONO_CAJA = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m7.5 4.27 9 5.15"></path>
  <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path>
  <path d="m3.3 7 8.7 5 8.7-5"></path>
  <path d="M12 22V12"></path>
</svg>`;

// Administrador y empleado pueden modificar; solo otros roles quedan en modo lectura.
let rolConsultado = false;
let soloLectura = false;

async function detectarSoloLectura() {
  if (rolConsultado) return soloLectura;
  rolConsultado = true;

  try {
    const usuario = await window.authAPI?.getCurrentUser?.();
    soloLectura = !!usuario && !["administrador", "empleado"].includes(usuario.rol);
  } catch (error) {
    console.error("No se pudo obtener el usuario actual:", error);
    soloLectura = false;
  }

  document.body.classList.toggle("body-solo-lectura", soloLectura);
  if (soloLectura && btnNuevoProducto) btnNuevoProducto.style.display = "none";
  return soloLectura;
}

// Normaliza para buscar sin distinguir mayúsculas ni acentos
function normalizarTextoProducto(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escaparHtmlProducto(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[caracter]));
}

function formatearPrecioProducto(valor) {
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

// RF10: umbral_minimo = 0 significa "sin umbral configurado", así que no se
// marca como stock bajo para no generar falsos positivos.
function esStockBajo(producto) {
  const umbral = Number(producto?.umbral_minimo);
  return umbral > 0 && Number(producto?.stock) <= umbral;
}

function descripcionPanelProducto(producto) {
  if (normalizarTextoProducto(producto?.tipo) !== "panel") return "";
  const potencia = Number(producto?.potencia_w);
  if (!Number.isFinite(potencia) || potencia <= 0) return "Panel";
  return `Panel · ${potencia.toLocaleString("es-AR")} W`;
}

function coincideBusquedaProducto(producto, termino) {
  if (!termino) return true;
  return [
    producto?.nombre,
    producto?.tipo,
    producto?.proveedor_nombre,
    producto?.potencia_w,
    producto?.precio,
    formatearPrecioProducto(producto?.precio),
    producto?.stock
  ].some((campo) => normalizarTextoProducto(campo).includes(termino));
}

function mostrarErrorProductos(mensaje) {
  if (!errorProductos) return;
  if (!mensaje) {
    errorProductos.textContent = "";
    errorProductos.style.display = "none";
    return;
  }
  errorProductos.textContent = mensaje;
  errorProductos.style.display = "flex";
}

function actualizarBotonLimpiarProductos() {
  if (btnLimpiarProductos) btnLimpiarProductos.hidden = !(inputBusquedaProductos?.value || "").trim();
}

function limpiarBusquedaProductos() {
  if (!inputBusquedaProductos) return;
  inputBusquedaProductos.value = "";
  inputBusquedaProductos.focus();
  actualizarBotonLimpiarProductos();
  cargarProductos();
}

function limpiarFiltrosProductos() {
  if (inputBusquedaProductos) inputBusquedaProductos.value = "";
  if (toggleStockBajoProductos) toggleStockBajoProductos.checked = false;
  if (toggleEliminadosProductos) toggleEliminadosProductos.checked = false;
  actualizarBotonLimpiarProductos();
  cargarProductos();
}

function actualizarResumenProductos({ activos, eliminados, stockBajo, visibles, total }) {
  if (countActivos) countActivos.textContent = activos;
  if (countEliminados) countEliminados.textContent = eliminados;
  if (countStockBajo) countStockBajo.textContent = stockBajo;
  if (etiquetaActivos) etiquetaActivos.textContent = activos === 1 ? "activo" : "activos";
  if (etiquetaEliminados) etiquetaEliminados.textContent = eliminados === 1 ? "eliminado" : "eliminados";
  if (etiquetaStockBajo) etiquetaStockBajo.textContent = "con stock bajo";
  if (contadorProductos) {
    const sustantivo = total === 1 ? "producto" : "productos";
    contadorProductos.textContent = `Mostrando ${visibles} de ${total} ${sustantivo}`;
  }
}

function crearEstadoVacioProductos({ hayProductos, conFiltro, incluirEliminados, hayEliminados, soloLectura }) {
  const caja = document.createElement("div");
  caja.className = "estado-vacio";
  caja.innerHTML = `<div class="estado-vacio-icono">${ICONO_CAJA}</div>`;

  let titulo;
  let detalle;
  let accion;
  let claseBoton = "btn-agregar";
  let alHacerClic;

  if (!hayProductos) {
    titulo = "Todavía no hay productos";
    detalle = "Cargá el primer producto para empezar a controlar el stock.";
    if (soloLectura) {
      accion = "Actualizar";
      claseBoton = "btn-secundario";
      alHacerClic = () => cargarProductos();
    } else {
      accion = "Nuevo producto";
      alHacerClic = () => {
        window.location.href = "agregarProducto.html";
      };
    }
  } else if (conFiltro) {
    titulo = "No se encontraron productos";
    detalle = "Probá con otro nombre, tipo, proveedor, potencia o precio.";
    accion = "Limpiar filtros";
    claseBoton = "btn-secundario";
    alHacerClic = limpiarFiltrosProductos;
  } else if (!incluirEliminados && hayEliminados) {
    titulo = "No hay productos activos";
    detalle = "Todos los productos están eliminados. Podés verlos activando «Mostrar eliminados».";
    accion = "Mostrar eliminados";
    alHacerClic = () => {
      if (toggleEliminadosProductos) toggleEliminadosProductos.checked = true;
      cargarProductos();
    };
  } else {
    titulo = "No hay productos para mostrar";
    detalle = "Probá actualizando el listado.";
    accion = "Actualizar";
    claseBoton = "btn-secundario";
    alHacerClic = () => cargarProductos();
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

function crearFilaProducto(producto, eliminado, soloLecturaActual) {
  const stockBajo = !eliminado && esStockBajo(producto);
  const minimo = Number(producto?.umbral_minimo);
  const meta = descripcionPanelProducto(producto);

  const etiquetaEliminado = eliminado
    ? '<span class="etiqueta-eliminado">Eliminado</span>'
    : "";

  const badgeStock = stockBajo
    ? '<span class="badge-stock-bajo" title="Stock por debajo del mínimo">Stock bajo</span>'
    : "";

  const acciones = eliminado
    ? `<button type="button" class="btn-restaurar" value="${producto.id_producto}" title="Restaurar producto">
        ${ICONO_RESTAURAR_PRODUCTO}
        <span>Restaurar</span>
      </button>`
    : `<button type="button" class="btn-editar" value="${producto.id_producto}" title="Editar producto">
        ${ICONO_LAPIZ_PRODUCTO}
        <span>Editar</span>
      </button>
      <button type="button" class="btn-eliminar-producto" value="${producto.id_producto}" title="Eliminar producto">
        ${ICONO_ELIMINAR_PRODUCTO}
        <span>Eliminar</span>
      </button>`;

  const fila = document.createElement("tr");
  fila.className = "fila-producto"
    + (eliminado ? " fila-eliminada" : "")
    + (stockBajo ? " fila-stock-bajo" : "");
  fila.id = `producto-${producto.id_producto}`;

  fila.innerHTML = `
    <td class="celda-producto" data-label="Producto">
      <span class="producto-linea">
        <span class="producto-nombre">${escaparHtmlProducto(producto.nombre || "Sin nombre")}</span>
        ${etiquetaEliminado}
      </span>
      ${meta ? `<span class="producto-meta">${escaparHtmlProducto(meta)}</span>` : ""}
    </td>
    <td class="celda-tipo" data-label="Tipo">${escaparHtmlProducto(producto.tipo || "Sin tipo")}</td>
    <td class="celda-proveedor" data-label="Proveedor">${escaparHtmlProducto(producto.proveedor_nombre || "Sin proveedor")}</td>
    <td class="celda-stock" data-label="Stock">
      <span class="stock-contenido">
        <span class="stock-cantidad">${escaparHtmlProducto(Number(producto.stock) || 0)}</span>
        ${minimo > 0 ? `<span class="stock-minimo">mínimo ${escaparHtmlProducto(minimo)}</span>` : ""}
        ${badgeStock}
      </span>
    </td>
    <td class="celda-precio" data-label="Precio">${escaparHtmlProducto(formatearPrecioProducto(producto.precio))}</td>
    ${soloLecturaActual ? "" : `<td class="celda-acciones">${acciones}</td>`}
  `;

  return fila;
}

function crearTablaProductos(registros, soloLecturaActual) {
  const tabla = document.createElement("table");
  tabla.className = "tabla-productos";
  tabla.innerHTML = `
    <caption class="sr-only">Listado de productos</caption>
    <thead>
      <tr>
        <th scope="col">Producto</th>
        <th scope="col" class="celda-tipo">Tipo</th>
        <th scope="col" class="celda-proveedor">Proveedor</th>
        <th scope="col" class="celda-stock">Stock</th>
        <th scope="col" class="celda-precio">Precio</th>
        ${soloLecturaActual ? "" : '<th scope="col" class="celda-acciones">Acciones</th>'}
      </tr>
    </thead>
  `;

  const cuerpo = document.createElement("tbody");
  registros.forEach(({ producto, eliminado }) =>
    cuerpo.appendChild(crearFilaProducto(producto, eliminado, soloLecturaActual))
  );
  tabla.appendChild(cuerpo);

  return tabla;
}

async function restaurarProducto(id, boton) {
  const confirmado = window.confirm(
    "¿Restaurar este producto? Volverá al listado de activos con su stock y sus asignaciones."
  );
  if (!confirmado) return;

  try {
    if (boton) boton.disabled = true;
    mostrarErrorProductos("");
    await window.inventarioAPI.reactivarProducto(id);
    await cargarProductos();
  } catch (error) {
    console.error("Error al restaurar producto:", error);
    const msg = mensajeDeError(error);
    mostrarErrorProductos(
      /Ya existe/.test(msg) ? msg : "No se pudo restaurar el producto. Intentá de nuevo."
    );
    if (boton) boton.disabled = false;
  }
}

function conectarAccionesProductos() {
  contenedorProductos.querySelectorAll(".btn-editar").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `modificarProducto.html?id=${btn.value}`;
    });
  });

  contenedorProductos.querySelectorAll(".btn-eliminar-producto").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.location.href = `eliminarProducto.html?id=${btn.value}`;
    });
  });

  contenedorProductos.querySelectorAll(".btn-restaurar").forEach((btn) => {
    btn.addEventListener("click", () => restaurarProducto(btn.value, btn));
  });
}

// Carga el listado de inventario.html
async function cargarProductos() {
  if (!esListadoInventario) return;

  try {
    mostrarErrorProductos("");
    const soloLecturaActual = await detectarSoloLectura();
    const incluirEliminados = !!toggleEliminadosProductos?.checked;
    const soloStockBajo = !!toggleStockBajoProductos?.checked;

    const [activos, eliminados] = await Promise.all([
      getProductos(),
      getProductosEliminados()
    ]);

    const registros = activos
      .filter((producto) => !soloStockBajo || esStockBajo(producto))
      .map((producto) => ({ producto, eliminado: false }));

    if (incluirEliminados) {
      eliminados.forEach((producto) => registros.push({ producto, eliminado: true }));
    }

    const termino = normalizarTextoProducto((inputBusquedaProductos?.value || "").trim());
    const visibles = termino
      ? registros.filter(({ producto }) => coincideBusquedaProducto(producto, termino))
      : registros;
    const stockBajo = activos.filter(esStockBajo).length;
    const conFiltro = !!termino || soloStockBajo;

    actualizarResumenProductos({
      activos: activos.length,
      eliminados: eliminados.length,
      stockBajo,
      visibles: visibles.length,
      total: activos.length + eliminados.length
    });
    actualizarBotonLimpiarProductos();

    contenedorProductos.innerHTML = "";

    if (visibles.length === 0) {
      contenedorProductos.appendChild(crearEstadoVacioProductos({
        hayProductos: activos.length + eliminados.length > 0,
        conFiltro,
        incluirEliminados,
        hayEliminados: eliminados.length > 0,
        soloLectura: soloLecturaActual
      }));
      return;
    }

    contenedorProductos.appendChild(crearTablaProductos(visibles, soloLecturaActual));
    conectarAccionesProductos();
  } catch (error) {
    mostrarErrorProductos("No se pudieron cargar los productos.");
    console.error("Error al cargar productos:", error);
  }
}

if (esListadoInventario) {
  const alCambiarBusqueda = () => {
    actualizarBotonLimpiarProductos();
    cargarProductos();
  };

  inputBusquedaProductos?.addEventListener("input", alCambiarBusqueda);
  inputBusquedaProductos?.addEventListener("search", alCambiarBusqueda);
  btnLimpiarProductos?.addEventListener("click", limpiarBusquedaProductos);
  toggleEliminadosProductos?.addEventListener("change", () => cargarProductos());
  toggleStockBajoProductos?.addEventListener("change", () => cargarProductos());
}


// Crear producto desde agregarProducto.html
async function createProducto() {
  const form = document.getElementById("form-agregar-producto");
  if (!form) return;
  limpiarError();
  if (!validarProducto(IDS_ALTA, true)) return;

  const tipoSeleccionado = document.getElementById("tipo-producto");
  const idTipo = parseInt(tipoSeleccionado?.value) || null;
  const esPanel = idTipo === 1; // id_tipo = 1 corresponde a "Panel" en TipoProducto

  const nuevoProducto = {
    nombre: document.getElementById("nombre-producto")?.value || '',
    id_tipo: idTipo,
    potencia_w: esPanel ? (parseFloat(document.getElementById("potencia-producto")?.value) || null) : null,
    precio: parseFloat(document.getElementById("precio-producto")?.value) || 0,
    stock: parseInt(document.getElementById("stock-producto")?.value) || 0,
    id_proveedor: parseInt(document.getElementById("proveedor-producto")?.value) || null,
    umbral_minimo: parseInt(document.getElementById("umbral-minimo")?.value) || 0
  };

  const esDuplicado = await validarDuplicadosProducto(nuevoProducto.nombre, nuevoProducto.id_proveedor, nuevoProducto.id_tipo);
  if (esDuplicado) {
    mostrarError("Error: Ya existe un producto con el mismo NOMBRE, TIPO y PROVEEDOR.");
    return;
  }
  try {
    await window.inventarioAPI.guardarProducto(nuevoProducto);
    window.location.href = "inventario.html";
  } catch (error) {
    console.error("Error al crear producto:", error);
    const msg = mensajeDeError(error);
    mostrarError(/Ya existe/.test(msg) ? msg : "No se pudo guardar el producto.");
  }
}

function initFormSubmit() {
  const form = document.getElementById("form-agregar-producto");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    createProducto();
  });
}

function initFormSubmitModificar() {
  const btnGuardar = document.getElementById("btn-guardar");
  const btnEliminar = document.getElementById("btn-eliminar");

  btnGuardar?.addEventListener("click", async (e) => {
    e.preventDefault();
    await updateProducto();
  });

  btnEliminar?.addEventListener("click", (e) => {
    e.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) {
      window.location.href = `eliminarProducto.html?id=${id}`;
    } else {
      alert("No se encontró el producto para eliminar.");
    }
  });
}

async function updateProducto() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    console.error("ID de producto no proporcionado en la URL");
    return;
  }

  limpiarError();
  if (!validarProducto(IDS_MOD, false)) return;

  const tipoSeleccionado = document.getElementById("mod-tipo");
  const idTipo = parseInt(tipoSeleccionado?.value) || null;
  const esPanel = idTipo === 1; // mismo criterio que createProducto

  const productoActualizado = {
    nombre: document.getElementById("mod-nombre")?.value || '',
    id_tipo: idTipo,
    potencia_w: esPanel ? (parseFloat(document.getElementById("mod-potencia")?.value) || null) : null,
    precio: parseFloat(document.getElementById("mod-precio")?.value) || 0,
    stock: parseInt(document.getElementById("mod-stock")?.value) || 0,
    id_proveedor: parseInt(document.getElementById("mod-proveedor")?.value) || null,
    umbral_minimo: parseInt(document.getElementById("mod-umbral-minimo")?.value) || 0
  };

  try {
    await window.inventarioAPI.updateProducto(id, productoActualizado);
    window.location.href = "inventario.html";
  } catch (error) {
    console.error("Error al actualizar producto:", error);
    const msg = mensajeDeError(error);
    mostrarError(/Ya existe/.test(msg) ? msg : "No se pudo guardar el producto.");
  }
}

async function deleteProducto() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    console.error("ID de producto no proporcionado en la URL");
    return;
  }
  if (confirm("¿Estás seguro de que quieres eliminar este producto?")) {
    try {
      await window.inventarioAPI.eliminarProducto(id);
      console.log("Producto eliminado correctamente");
      window.location.href = "inventario.html";
    } catch (error) {
      console.error("Error al eliminar producto:", error);
      alert("No se pudo eliminar el producto.");
    }
  }
}

function rellenarFormulario(producto) {
  if (producto) {
    document.getElementById("mod-nombre").value = producto.nombre || "";
    document.getElementById("mod-precio").value = producto.precio || 0;
    document.getElementById("mod-stock").value = producto.stock || 0;
    document.getElementById("mod-proveedor").value = producto.id_proveedor || "";
    document.getElementById("mod-umbral-minimo").value = producto.umbral_minimo || 0;
    document.getElementById("mod-potencia").value = producto.potencia_w || "";
    // mod-tipo ya queda seleccionado por cargarTiposEnSelect(..., producto.id_tipo)
    actualizarCampoPotencia("mod-tipo", "mod-potencia");
  }
}

// Carga los tipos en el menú desplegable del formulario
async function cargarTiposEnSelect(selectElement, idSeleccionado = null) {
  try {
    const tipos = await window.inventarioAPI.getTiposProducto();
    selectElement.innerHTML = '<option value="">Seleccione un Tipo</option>';
    tipos.forEach(tipo => {
      const option = document.createElement('option');
      option.value = tipo.id_tipo;
      option.textContent = tipo.nombre;
      if (idSeleccionado && tipo.id_tipo == idSeleccionado) {
        option.selected = true;
      }
      selectElement.appendChild(option);
    });
  } catch (error) {
    console.error('Error al cargar tipos de producto:', error);
  }
}

// Muestra/oculta y habilita/deshabilita el campo Potencia según el tipo elegido.
// Criterio unificado con createProducto/updateProducto: id_tipo === 1 es "Panel".
function actualizarCampoPotencia(selectId, potenciaInputId) {
  const select = document.getElementById(selectId);
  const inputPotencia = document.getElementById(potenciaInputId);
  if (!select || !inputPotencia) return;

  const esPanel = parseInt(select.value) === 1;

  inputPotencia.disabled = !esPanel;
  inputPotencia.required = esPanel;
  (inputPotencia.closest('.campo') || inputPotencia).style.display = esPanel ? '' : 'none';
  if (!esPanel) inputPotencia.value = '';
}

// Carga los proveedores activos en el menú desplegable del formulario. Si el
// producto ya tenía un proveedor inactivo, se agrega la opción marcada como
// "(inactivo)" y queda seleccionada para no perder la referencia al guardar.
async function cargarProveedoresEnSelect(selectElement, idSeleccionado = null) {
  try {
    const proveedores = await window.proveedorAPI.getProveedores();
    selectElement.innerHTML = '<option value="">Seleccione un Proveedor</option>';
    proveedores.forEach(proveedor => {
      const inactivo = Number(proveedor.activo) === 0;
      const esSeleccionado = !!idSeleccionado && proveedor.id_proveedor == idSeleccionado;
      if (inactivo && !esSeleccionado) return;

      const option = document.createElement('option');
      option.value = proveedor.id_proveedor;
      option.textContent = inactivo ? `${proveedor.nombre} (inactivo)` : proveedor.nombre;
      if (esSeleccionado) {
        option.selected = true;
      }
      selectElement.appendChild(option);
    });
  } catch (error) {
    console.error('Error al cargar proveedores:', error);
  }
}

// ---------------------------- INICIALIZACIÓN ----------------------------
document.addEventListener("DOMContentLoaded", async () => {
  const pathname = window.location.pathname;

  if (pathname.includes("inventario.html")) {
    await cargarProductos();
  }
  if (pathname.includes("agregarProducto.html")) {
    await cargarProveedoresEnSelect(document.getElementById("proveedor-producto"));
    await cargarTiposEnSelect(document.getElementById("tipo-producto"));
    actualizarCampoPotencia("tipo-producto", "potencia-producto");
    document.getElementById("tipo-producto")?.addEventListener("change", () =>
      actualizarCampoPotencia("tipo-producto", "potencia-producto")
    );
    inicializarValidacionesProducto(IDS_ALTA, true);
    initFormSubmit();
  }
  if (pathname.includes("modificarProducto.html")) {
    const producto = await obtenerProductoPorId();
    if (producto) {
      await cargarProveedoresEnSelect(document.getElementById("mod-proveedor"), producto.id_proveedor);
      await cargarTiposEnSelect(document.getElementById("mod-tipo"), producto.id_tipo);
      rellenarFormulario(producto);
      document.getElementById("mod-tipo")?.addEventListener("change", () =>
        actualizarCampoPotencia("mod-tipo", "mod-potencia")
      );
    } else {
      console.error("No se encontró el producto - ID inválido");
    }
    inicializarValidacionesProducto(IDS_MOD, false);
    initFormSubmitModificar();
  }
  if (pathname.includes("eliminarProducto.html")) {
    console.log("En eliminarProducto.html");
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    document.getElementById("btn-cancelar")?.addEventListener("click", () => {
      window.history.back();
    });

    const form = document.getElementById("form-eliminar-producto");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await window.inventarioAPI.eliminarProducto(id);
        console.log("Producto eliminado correctamente");
        window.location.href = "inventario.html";
      } catch (error) {
        console.error("Error al eliminar producto:", error);
        alert("No se pudo eliminar el producto.");
      }
    });
  }
});