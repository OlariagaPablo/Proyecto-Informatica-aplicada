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

// Botón "Cancelar" en agregarProducto.html -> vuelve a la lista
document.getElementById("btn-cancelar")?.addEventListener("click", () => {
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

function obtenerIdProducto() {
  const btn = document.querySelectorAll(".btn-editar");
  btn.forEach(boton => {
    boton.addEventListener("click", (e) => {
      const id = e.currentTarget.value;
      window.location.href = `modificarProducto.html?id=${id}`;
    });
  });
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

// Actualiza el contador de productos
function actualizarProductosCount(cantidad) {
  const contador = document.getElementById("productos-count");
  if (contador) contador.textContent = cantidad;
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
  const valido = REGLAS_PRODUCTO[campo](String(input.value ?? '').trim());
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

// El empleado solo consulta: se ocultan las acciones de alta y edición.
async function ocultarAccionesSiEmpleado() {
  try {
    const usuario = await window.authAPI.getCurrentUser();
    if (usuario && usuario.rol !== 'administrador') {
      document.getElementById('btn-add-producto')?.style.setProperty('display', 'none');
      document.querySelectorAll('.btn-editar').forEach((b) => { b.style.display = 'none'; });
    }
  } catch (error) {
    console.error('No se pudo obtener el usuario actual:', error);
  }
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

// Carga productos en inventario.html
async function cargarProductos() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  const productos = await getProductos();
  actualizarProductosCount(productos.length);

  contenedor.innerHTML = ""; // Limpiar antes de agregar

  if (productos.length === 0) {
    contenedor.innerHTML = '<p class="mensaje-vacio">No hay productos en el inventario.</p>';
    await ocultarAccionesSiEmpleado();
    return;
  }

  let fila;

  productos.forEach((producto, index) => {
    if (index % 2 === 0) {
      fila = document.createElement("div");
      fila.className = "clientes-fila";
      contenedor.appendChild(fila);
    }

    // RF10: alerta visual de stock bajo. umbral_minimo = 0 significa
    // "sin umbral configurado" -> no se muestra alerta para no dar falsos positivos.
    const stockBajo = producto.umbral_minimo > 0 && producto.stock <= producto.umbral_minimo;

    const card = document.createElement("div");
    card.className = "cliente-item" + (stockBajo ? " stock-bajo" : "");
    card.id = producto.id_producto;

    card.innerHTML = `
      <div class="cliente-info">
        <h2 class="cliente-nombre">
          ${producto.nombre || ""}
          ${stockBajo ? '<span class="badge-stock-bajo" title="Stock por debajo del mínimo">⚠ Stock bajo</span>' : ''}
        </h2>
        <p class="cliente-email">Tipo: ${producto.tipo || ""}</p>
        <p class="cliente-telefono">Stock: ${producto.stock || 0}${producto.umbral_minimo ? ` (mínimo: ${producto.umbral_minimo})` : ''}</p>
        <p class="cliente-direccion">Precio: $${producto.precio || 0}</p>
        <p class="cliente-proveedor">Proveedor: ${producto.proveedor_nombre || ""}</p>
      </div>
      <button class="btn-editar" id="btn-editar" value="${producto.id_producto}">
        <img src="../../public/icons/content-modified.svg" alt="Editar">
      </button>
    `;

    fila.appendChild(card);
  });
  obtenerIdProducto();
  await ocultarAccionesSiEmpleado();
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
    window.history.back();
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

// Carga los proveedores en el menú desplegable del formulario
async function cargarProveedoresEnSelect(selectElement, idSeleccionado = null) {
  try {
    const proveedores = await window.proveedorAPI.getProveedores();
    selectElement.innerHTML = '<option value="">Seleccione un Proveedor</option>';
    proveedores.forEach(proveedor => {
      const option = document.createElement('option');
      option.value = proveedor.id_proveedor;
      option.textContent = proveedor.nombre;
      if (idSeleccionado && proveedor.id_proveedor == idSeleccionado) {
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