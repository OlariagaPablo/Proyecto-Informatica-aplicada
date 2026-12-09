// script.js - Funcionalidades de la vista Proveedores

// ---------- Navegación ----------

// Botón "home" -> vuelve al index
document.getElementById("home")?.addEventListener("click", () => {
  window.location.href = "../../index.html";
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
  try {
    return await window.proveedorAPI.getProveedores();
  } catch (error) {
    console.error("Error al obtener proveedores:", error);
    return [];
  }
}

async function getProveedorById(id) {
  try {
    return await window.proveedorAPI.getProveedorById(id);
  } catch (error) {
    console.error("Error al obtener proveedor por ID:", error);
    return null;
  }
}

async function deleteProveedor(id) {
  if (!id) {
    console.error("ID de proveedor no proporcionado en la URL");
    return;
  }

  try {
    await window.proveedorAPI.deleteProveedor(id);
    console.log("Proveedor eliminado correctamente.");
    window.location.href = "proveedor.html";
  } catch (error) {
    console.error("Error al eliminar proveedor:", error);
  }
}


// ---------- Funciones de soporte UI ----------

function obtenerIdProveedor() {
  const btn = document.querySelectorAll(".btn-editar");
  btn.forEach(boton => {
    boton.addEventListener("click", (e) => {
      const id = e.currentTarget.value;
      window.location.href = `modificarProveedor.html?id=${id}`;
    });
  });
}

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

function actualizarProveedoresCount(cantidad) {
  const contador = document.getElementById("proveedores-count");
  if (contador) contador.textContent = cantidad;
}

async function cargarProveedores() {
  const contenedor = document.getElementById("contenedor");
  if (!contenedor) return;

  const proveedores = await getProveedores();
  actualizarProveedoresCount(proveedores.length);
  contenedor.innerHTML = "";

  let fila;

  proveedores.forEach((proveedor, index) => {
    if (index % 2 === 0) {
      fila = document.createElement("div");
      fila.className = "clientes-fila";
      contenedor.appendChild(fila);
    }

    const card = document.createElement("div");
    card.className = "cliente-item";
    card.id = proveedor.id_proveedor;

    card.innerHTML = `
      <div class="cliente-info">
        <h2 class="cliente-nombre">${proveedor.nombre || ""}</h2>
        <p class="cliente-email">${proveedor.email || ""}</p>
        <p class="cliente-telefono">${proveedor.telefono || ""}</p>
        <p class="cliente-direccion">${proveedor.direccion || ""}</p>
      </div>
      <button class="btn-editar" id="btn-editar" value="${proveedor.id_proveedor}">
        <img src="../../public/icons/content-modified.svg" alt="Editar">
      </button>
    `;

    fila.appendChild(card);
  });

  obtenerIdProveedor();
}

// ---------- CRUD: Validaciones ----------

const CAMPOS_PROVEEDOR = ['nombre', 'direccion', 'telefono', 'email', 'codigo_postal'];

// Reglas por nombre base (los valores llegan recortados con trim)
const REGLAS = {
  nombre:        val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9&.,'\- ]{2,80}$/.test(val),
  direccion:     val => val.length >= 3 && val.length <= 100,
  telefono:      val => /^\+?\d{7,15}$/.test(val),
  email:         val => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
  codigo_postal: val => /^\d{4,10}$/.test(val)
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

function initFormSubmitModificar() {
  const form = document.getElementById("form-modificar-proveedor");
  const btnEliminar = document.getElementById("btn-eliminar");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await updateProveedor();
  });

  btnEliminar?.addEventListener("click", (e) => {
    e.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) {
      window.location.href = `eliminarProveedor.html?id=${id}`;
    }
  });
}


// ---------- UI: Rellenar Formulario ----------

function rellenarFormulario(proveedor) {
  if (proveedor) {
    document.getElementById("mod-nombre").value = proveedor.nombre || "";
    document.getElementById("mod-telefono").value = proveedor.telefono || "";
    document.getElementById("mod-email").value = proveedor.email || "";
    document.getElementById("mod-direccion").value = proveedor.direccion || "";
    document.getElementById("mod-codigo_postal").value = proveedor.codigo_postal || "";
  }
}


// ---------- Eliminar Proveedor ----------

function initEliminarProveedor() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  const btnCancelar = document.getElementById("cancelar-eliminar");
  const btnConfirmar = document.getElementById("confirmar-eliminar");

  // Cancelar
  btnCancelar?.addEventListener("click", () => {
    window.history.back();
  });

  // Confirmar eliminación
  btnConfirmar?.addEventListener("click", async () => {
    if (!id) {
      console.error("No se encontró el ID del proveedor en la URL.");
      return;
    }

    try {
      await deleteProveedor(id);
      console.log("Proveedor eliminado correctamente.");
    } catch (error) {
      console.error("Error al eliminar proveedor:", error);
    }
  });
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
