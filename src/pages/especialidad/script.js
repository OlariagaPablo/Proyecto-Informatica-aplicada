const contenedor = document.getElementById('contenedor');
const contador = document.getElementById('especialidades-count');
const etiquetaTotal = document.getElementById('etiqueta-total');
const errorMsg = document.getElementById('error-msg');
const formAgregar = document.getElementById('form-agregar-especialidad');
const btnHome = document.getElementById('home');

let errorTimer = null;

function mostrarError(msg) {
  if (!errorMsg) return;
  errorMsg.textContent = msg;
  errorMsg.classList.add('visible');
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => errorMsg.classList.remove('visible'), 4000);
}

function ocultarError() {
  if (!errorMsg) return;
  errorMsg.classList.remove('visible');
  errorMsg.textContent = '';
  clearTimeout(errorTimer);
}

// ---------- Listado ----------
function escaparHtmlEspecialidad(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const ICONO_VACIO_ESPECIALIDADES = `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path>
  <path d="M8 7h8"></path>
  <path d="M8 11h6"></path>
</svg>`;

function crearCajaVaciaEspecialidades() {
  const caja = document.createElement('div');
  caja.className = 'estado-vacio';

  const icono = document.createElement('span');
  icono.className = 'estado-vacio-icono';
  icono.innerHTML = ICONO_VACIO_ESPECIALIDADES;

  const titulo = document.createElement('h2');
  titulo.textContent = 'Todavía no hay especialidades';

  const texto = document.createElement('p');
  texto.textContent = 'Agregá la primera especialidad para asignarla al personal.';

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'btn-secundario';
  boton.textContent = 'Agregar la primera';
  boton.addEventListener('click', () => {
    document.getElementById('titulo')?.focus();
  });

  caja.append(icono, titulo, texto, boton);
  return caja;
}

function crearTablaEspecialidades(especialidades) {
  const tabla = document.createElement('table');
  tabla.className = 'tabla-especialidades';
  tabla.innerHTML = `
    <caption class="sr-only">Listado de especialidades</caption>
    <thead>
      <tr>
        <th scope="col">Especialidad</th>
        <th scope="col" class="col-matricula">Matrícula</th>
        <th scope="col" class="col-acciones">Acciones</th>
      </tr>
    </thead>
  `;

  const cuerpo = document.createElement('tbody');

  especialidades.forEach((esp) => {
    const matricula = String(esp.matricula ?? '').trim();
    const fila = document.createElement('tr');
    fila.className = 'fila-especialidad';
    fila.id = `especialidad-${esp.id_especialidad}`;

    fila.innerHTML = `
      <td class="celda-titulo" data-label="Especialidad">
        <span class="especialidad-titulo">${escaparHtmlEspecialidad(esp.titulo)}</span>
      </td>
      <td class="celda-matricula" data-label="Matrícula">
        ${
          matricula
            ? `<span class="chip chip-matricula">${escaparHtmlEspecialidad(matricula)}</span>`
            : '<span class="matricula-vacia">Sin matrícula</span>'
        }
      </td>
      <td class="celda-acciones" data-label="Acciones">
        <button
          type="button"
          class="btn-eliminar-especialidad"
          value="${escaparHtmlEspecialidad(esp.id_especialidad)}"
          aria-label="Eliminar especialidad ${escaparHtmlEspecialidad(esp.titulo)}"
        >
          Eliminar
        </button>
      </td>
    `;

    cuerpo.appendChild(fila);
  });

  tabla.appendChild(cuerpo);
  return tabla;
}

async function cargarEspecialidades() {
  if (!contenedor) return;

  let especialidades = [];
  try {
    especialidades = await window.especialidadesAPI.getEspecialidades();
  } catch (err) {
    mostrarError('No se pudieron cargar las especialidades.');
    console.error(err);
    return;
  }

  const lista = Array.isArray(especialidades) ? especialidades : [];
  if (contador) contador.textContent = lista.length;
  if (etiquetaTotal) etiquetaTotal.textContent = lista.length === 1 ? 'especialidad' : 'especialidades';

  contenedor.innerHTML = '';

  if (lista.length === 0) {
    contenedor.appendChild(crearCajaVaciaEspecialidades());
    return;
  }

  contenedor.appendChild(crearTablaEspecialidades(lista));

  contenedor.querySelectorAll('.btn-eliminar-especialidad').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.location.href = `./eliminarEspecialidad.html?id=${encodeURIComponent(btn.value)}`;
    });
  });
}

// ---------- Validación del alta ----------
const CAMPOS_ESPECIALIDAD = ['titulo', 'matricula'];

const REGLAS_ESPECIALIDAD = {
  titulo: valor => valor.length >= 2 && valor.length <= 80,
  matricula: valor => valor.length <= 40
};

function setErrorEspecialidad(id, mensaje) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('valid');
  input.classList.add('error');

  input.style.animation = 'none';
  void input.offsetHeight;
  input.style.animation = '';

  if (err) {
    err.textContent = mensaje || err.textContent;
    err.classList.add('visible');
  }
}

function setValidEspecialidad(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('error');
  input.classList.add('valid');

  if (err) err.classList.remove('visible');
}

function setNeutralEspecialidad(id) {
  const input = document.getElementById(id);
  const err = document.getElementById(`err-${id}`);
  if (!input) return;

  input.classList.remove('error', 'valid');
  if (err) err.classList.remove('visible');
}

function validarCampoEspecialidad(id) {
  const input = document.getElementById(id);
  if (!input) return true;

  const valor = input.value.trim();

  if (id === 'titulo') {
    if (!valor) {
      setErrorEspecialidad(id, 'El título es obligatorio.');
      return false;
    }
    if (!REGLAS_ESPECIALIDAD.titulo(valor)) {
      setErrorEspecialidad(id, 'El título debe tener entre 2 y 80 caracteres.');
      return false;
    }
  }

  if (id === 'matricula') {
    if (!valor) {
      setNeutralEspecialidad(id);
      return true;
    }
    if (!REGLAS_ESPECIALIDAD.matricula(valor)) {
      setErrorEspecialidad(id, 'La matrícula no puede superar los 40 caracteres.');
      return false;
    }
  }

  setValidEspecialidad(id);
  return true;
}

function validarCamposEspecialidad() {
  let primerInvalido = null;

  CAMPOS_ESPECIALIDAD.forEach((campo) => {
    if (!validarCampoEspecialidad(campo) && !primerInvalido) {
      primerInvalido = document.getElementById(campo);
    }
  });

  return primerInvalido;
}

function limpiarValidacionesEspecialidad() {
  CAMPOS_ESPECIALIDAD.forEach((campo) => {
    const input = document.getElementById(campo);
    const err = document.getElementById(`err-${campo}`);
    if (!input) return;

    input.classList.remove('error', 'valid');
    if (err) err.classList.remove('visible');
  });
}

function inicializarValidacionesEspecialidad() {
  CAMPOS_ESPECIALIDAD.forEach((campo) => {
    const input = document.getElementById(campo);
    if (!input) return;

    input.addEventListener('blur', () => validarCampoEspecialidad(campo));
    input.addEventListener('input', () => {
      if (input.classList.contains('error') || input.classList.contains('valid')) {
        validarCampoEspecialidad(campo);
      }
    });
  });
}

if (formAgregar) {
  inicializarValidacionesEspecialidad();
}

// ---------- Alta ----------
formAgregar?.addEventListener('submit', async (e) => {
  e.preventDefault();
  ocultarError();

  const invalido = validarCamposEspecialidad();
  if (invalido) {
    invalido.focus();
    return;
  }

  const titulo = document.getElementById('titulo').value.trim();
  const matricula = document.getElementById('matricula').value.trim();

  try {
    await window.especialidadesAPI.addEspecialidad({
      titulo,
      matricula: matricula || null
    });

    formAgregar.reset();
    limpiarValidacionesEspecialidad();
    await cargarEspecialidades();
  } catch (err) {
    mostrarError('No se pudo agregar la especialidad.');
    console.error(err);
  }
});

// ---------- Baja ----------
async function eliminarEspecialidad(id) {
  try {
    await window.especialidadesAPI.deleteEspecialidad(Number(id));
    window.location.href = './especialidades.html';
    return true;
  } catch (err) {
    mostrarError('No se pudo eliminar la especialidad.');
    console.error(err);
    return false;
  }
}

if (document.getElementById('form-eliminar-especialidad')) {
  const formEliminar = document.getElementById('form-eliminar-especialidad');
  const btnCancelar = document.getElementById('btn-cancelar-eliminar');
  const btnConfirmar = formEliminar.querySelector('button[type="submit"]');

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const idNumerico = Number(id);
  const idValido =
    id !== null &&
    String(id).trim() !== '' &&
    Number.isInteger(idNumerico) &&
    idNumerico > 0;

  btnCancelar?.addEventListener('click', () => {
    window.location.href = './especialidades.html';
  });

  if (!idValido) {
    mostrarError('No se encontró la especialidad a eliminar.');
    if (btnConfirmar) btnConfirmar.disabled = true;
  } else {
    let eliminando = false;

    formEliminar.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (eliminando) return;
      eliminando = true;

      const textoBoton = btnConfirmar ? btnConfirmar.textContent : '';
      if (btnConfirmar) {
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'Eliminando...';
      }

      const ok = await eliminarEspecialidad(idNumerico);

      if (!ok) {
        eliminando = false;
        if (btnConfirmar) {
          btnConfirmar.disabled = false;
          btnConfirmar.textContent = textoBoton;
        }
      }
    });
  }
}

// ---------- Navegación ----------
btnHome?.addEventListener('click', () => {
  window.location.href = '../../index.html';
});

if (contenedor) {
  cargarEspecialidades();
}
