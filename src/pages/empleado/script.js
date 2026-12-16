let errorTimer = null;

function mostrarError(msg) {
  const errorMsg = document.getElementById('error-msg');
  if (!errorMsg) return alert(msg);

  errorMsg.textContent = msg;
  errorMsg.classList.add('visible');
  errorMsg.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // Cancelamos el timer anterior para que un error viejo no oculte uno nuevo
  clearTimeout(errorTimer);
  errorTimer = setTimeout(() => errorMsg.classList.remove('visible'), 4000);
}

// ======================================================
// VALIDACIONES (mismo patrón que Clientes)
// ======================================================

const CAMPOS_EMPLEADO = ['nombre', 'apellido', 'direccion', 'codigo_postal'];

const REGLAS_EMPLEADO = {
  nombre:         val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{2,50}$/.test(val),
  apellido:       val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{1,50}$/.test(val),
  direccion:      val => val.length >= 3 && val.length <= 100,
  codigo_postal:  val => /^[A-Za-z0-9]{4,10}$/.test(val)
};

function limpiarMensajeCampo(id) {
  const err = document.getElementById(`err-${id}`);
  const input = document.getElementById(id);
  if (err && input?.dataset.errorDefault) {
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

  const regla = REGLAS_EMPLEADO[id.replace(/^mod-/, '')];
  const valido = !!regla && regla(input.value.trim());

  valido ? setValid(id) : setError(id);
  return valido;
}

function validarFormulario(prefijo = '') {
  let valido = true;
  let primerInvalido = null;

  CAMPOS_EMPLEADO.forEach(campo => {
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
  CAMPOS_EMPLEADO.forEach(campo => {
    const input = document.getElementById(`${prefijo}${campo}`);
    const err = document.getElementById(`err-${prefijo}${campo}`);
    if (!input) return;

    // Guardamos el mensaje original para poder restaurarlo
    if (err && !input.dataset.errorDefault) {
      input.dataset.errorDefault = err.textContent.trim();
    }

    input.addEventListener('blur', () => validarCampo(input.id));
    input.addEventListener('input', () => {
      const errorMsg = document.getElementById('error-msg');
      if (errorMsg) errorMsg.classList.remove('visible');
      if (input.classList.contains('error')) validarCampo(input.id);
    });
  });
}

function valorCampo(prefijo, campo) {
  return (document.getElementById(`${prefijo}${campo}`)?.value || '').trim();
}

// ======================================================
// LISTA DE EMPLEADOS
// ======================================================

if (document.getElementById('contenedor') && document.getElementById('empleados-count')) {

  const contenedor = document.getElementById('contenedor');
  const countEmpleados = document.getElementById('empleados-count');
  const countSinEspecialidades = document.getElementById('empleados-sin-especialidades');
  const etiquetaEmpleados = document.getElementById('etiqueta-empleados');
  const etiquetaSinEspecialidades = document.getElementById('etiqueta-sin-especialidades');
  const contadorListado = document.getElementById('contador-listado');
  const inputBusqueda = document.getElementById('buscar-empleado');
  const btnLimpiar = document.getElementById('limpiar-busqueda');
  const btnAdd = document.getElementById('btn-add-empleado');
  const btnHome = document.getElementById('home');

  const ICONO_LAPIZ = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 20h9"></path>
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
  </svg>`;

  const ICONO_BAJA = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9"></circle>
    <path d="M8 12h8"></path>
  </svg>`;

  const ICONO_USUARIOS = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
    <circle cx="9" cy="7" r="4"></circle>
    <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
  </svg>`;

  // Normaliza para buscar sin distinguir mayúsculas ni acentos
  function normalizarTexto(valor) {
    return String(valor ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function escaparHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[caracter]));
  }

  function obtenerEspecialidades(empleado) {
    return String(empleado.especialidades || '')
      .split(',')
      .map((titulo) => titulo.trim())
      .filter(Boolean);
  }

  function coincideBusqueda(empleado, termino) {
    if (!termino) return true;
    return [
      empleado.nombre,
      empleado.apellido,
      empleado.email,
      empleado.direccion,
      empleado.codigo_postal,
      empleado.especialidades
    ].some((campo) => normalizarTexto(campo).includes(termino));
  }

  function actualizarBotonLimpiar() {
    if (btnLimpiar) btnLimpiar.hidden = !(inputBusqueda?.value || '').trim();
  }

  function limpiarBusqueda() {
    if (!inputBusqueda) return;
    inputBusqueda.value = '';
    inputBusqueda.focus();
    actualizarBotonLimpiar();
    cargarEmpleados();
  }

  function crearEstadoVacio({ hayEmpleados, conFiltro }) {
    const caja = document.createElement('div');
    caja.className = 'estado-vacio';
    caja.innerHTML = `<div class="estado-vacio-icono">${ICONO_USUARIOS}</div>`;

    let titulo;
    let detalle;
    let accion;
    let claseBoton = 'btn-agregar';
    let alHacerClic;

    if (!hayEmpleados) {
      titulo = 'Todavía no hay empleados';
      detalle = 'Agregá el primer empleado para poder asignarlo a proyectos y especialidades.';
      accion = 'Nuevo empleado';
      alHacerClic = () => {
        window.location.href = '../usuarios/agregarUsuario.html?origen=empleados';
      };
    } else if (conFiltro) {
      titulo = 'No se encontraron empleados';
      detalle = 'Probá con otro nombre, email, especialidad o dirección.';
      accion = 'Limpiar búsqueda';
      claseBoton = 'btn-secundario';
      alHacerClic = limpiarBusqueda;
    } else {
      titulo = 'No hay empleados para mostrar';
      detalle = 'Probá actualizando el listado.';
      accion = 'Actualizar';
      claseBoton = 'btn-secundario';
      alHacerClic = () => cargarEmpleados();
    }

    const encabezado = document.createElement('h2');
    encabezado.textContent = titulo;

    const texto = document.createElement('p');
    texto.textContent = detalle;

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = claseBoton;
    boton.textContent = accion;
    boton.addEventListener('click', alHacerClic);

    caja.append(encabezado, texto, boton);
    return caja;
  }

  function actualizarResumen({ total, sinEspecialidades, visibles }) {
    if (countEmpleados) countEmpleados.textContent = total;
    if (countSinEspecialidades) countSinEspecialidades.textContent = sinEspecialidades;
    if (etiquetaEmpleados) etiquetaEmpleados.textContent = total === 1 ? 'empleado' : 'empleados';
    if (etiquetaSinEspecialidades) {
      etiquetaSinEspecialidades.textContent = sinEspecialidades === 1
        ? 'sin especialidad'
        : 'sin especialidades';
    }
    if (contadorListado) {
      const sustantivo = total === 1 ? 'empleado' : 'empleados';
      contadorListado.textContent = `Mostrando ${visibles} de ${total} ${sustantivo}`;
    }
  }

  function crearFila(empleado) {
    const nombreCompleto = `${empleado.nombre || ''} ${empleado.apellido || ''}`.trim();
    const especialidades = obtenerEspecialidades(empleado);

    const fila = document.createElement('tr');
    fila.className = 'empleado-item';
    fila.id = empleado.id_empleado;

    const chipsEspecialidades = especialidades.length
      ? `<span class="especialidades-lista">${especialidades
          .map((titulo) => `<span class="chip chip-especialidad">${escaparHtml(titulo)}</span>`)
          .join('')}</span>`
      : '<span class="dato-vacio">Sin especialidades</span>';

    fila.innerHTML = `
      <td class="celda-empleado" data-label="Empleado">
        <span class="empleado-nombre">${escaparHtml(nombreCompleto || 'Sin nombre')}</span>
        <span class="empleado-email">${escaparHtml(empleado.email || 'Sin email')}</span>
      </td>
      <td data-label="Especialidades">${chipsEspecialidades}</td>
      <td class="celda-direccion" data-label="Dirección">${escaparHtml(empleado.direccion || '—')}</td>
      <td class="celda-postal" data-label="Código postal">${escaparHtml(empleado.codigo_postal || '—')}</td>
      <td class="celda-acciones">
        <button type="button" class="btn-editar" value="${empleado.id_empleado}" title="Editar empleado">
          ${ICONO_LAPIZ}
          <span>Editar</span>
        </button>
        <button type="button" class="btn-desactivar" value="${empleado.id_empleado}" title="Desactivar empleado">
          ${ICONO_BAJA}
          <span>Desactivar</span>
        </button>
      </td>
    `;

    return fila;
  }

  function crearTabla(empleados) {
    const tabla = document.createElement('table');
    tabla.className = 'tabla-empleados';
    tabla.innerHTML = `
      <caption class="sr-only">Listado de empleados</caption>
      <thead>
        <tr>
          <th scope="col">Empleado</th>
          <th scope="col">Especialidades</th>
          <th scope="col" class="celda-direccion">Dirección</th>
          <th scope="col" class="celda-postal">Código postal</th>
          <th scope="col">Acciones</th>
        </tr>
      </thead>
    `;

    const cuerpo = document.createElement('tbody');
    empleados.forEach((empleado) => cuerpo.appendChild(crearFila(empleado)));
    tabla.appendChild(cuerpo);

    return tabla;
  }

  function conectarAcciones() {
    contenedor.querySelectorAll('.btn-editar').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.location.href = `./modificarEmpleado.html?id=${btn.value}`;
      });
    });

    contenedor.querySelectorAll('.btn-desactivar').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.location.href = `./eliminarEmpleado.html?id=${btn.value}`;
      });
    });
  }

  async function cargarEmpleados() {

    try {

      const empleados = await window.empleadosAPI.getEmpleados();
      const termino = normalizarTexto((inputBusqueda?.value || '').trim());
      const visibles = termino
        ? empleados.filter((empleado) => coincideBusqueda(empleado, termino))
        : empleados;
      const sinEspecialidades = empleados.filter(
        (empleado) => obtenerEspecialidades(empleado).length === 0
      ).length;

      actualizarResumen({
        total: empleados.length,
        sinEspecialidades,
        visibles: visibles.length
      });
      actualizarBotonLimpiar();

      contenedor.innerHTML = '';

      if (visibles.length === 0) {
        contenedor.appendChild(crearEstadoVacio({
          hayEmpleados: empleados.length > 0,
          conFiltro: !!termino
        }));
        return;
      }

      contenedor.appendChild(crearTabla(visibles));
      conectarAcciones();

    } catch (err) {

      mostrarError('No se pudieron cargar los empleados.');
      console.error(err);

    }

  }

  const alCambiarBusqueda = () => {
    actualizarBotonLimpiar();
    cargarEmpleados();
  };

  inputBusqueda?.addEventListener('input', alCambiarBusqueda);
  inputBusqueda?.addEventListener('search', alCambiarBusqueda);
  btnLimpiar?.addEventListener('click', limpiarBusqueda);

  btnAdd?.addEventListener('click', () => {

    window.location.href = '../usuarios/agregarUsuario.html?origen=empleados';

  });

  btnHome?.addEventListener('click', () => {

    window.location.href = '../../index.html';

  });

  cargarEmpleados();

}


// ======================================================
// MODIFICAR EMPLEADO
// ======================================================

if (document.getElementById('form-modificar-empleado')) {

  const form = document.getElementById('form-modificar-empleado');
  const checkboxesContenedor = document.getElementById('mod-especialidades-checkboxes');
  const btnVolver = document.getElementById('btn-volver-lista');
  const btnEliminar = document.getElementById('btn-eliminar-empleado');
  const btnGuardar = form.querySelector('button[type="submit"]');

  const params = new URLSearchParams(window.location.search);
  const idEmpleado = params.get('id');
  const idNumerico = Number(idEmpleado);

  let idValido =
    idEmpleado !== null &&
    String(idEmpleado).trim() !== '' &&
    Number.isInteger(idNumerico) &&
    idNumerico > 0;

  function deshabilitarFormulario() {
    idValido = false;
    form.querySelectorAll('input, button').forEach((el) => {
      el.disabled = true;
    });
  }

  function obtenerDatosEmpleado() {
    return {
      nombre: valorCampo('mod-', 'nombre'),
      apellido: valorCampo('mod-', 'apellido'),
      direccion: valorCampo('mod-', 'direccion'),
      codigo_postal: valorCampo('mod-', 'codigo_postal')
    };
  }

  function marcarCheckboxes(especialidades, seleccionadas) {

    checkboxesContenedor.innerHTML = '';

    especialidades.forEach((esp) => {

      const marcado = seleccionadas.some(
        (s) => Number(s.id_especialidad) === esp.id_especialidad
      );

      const label = document.createElement('label');

      label.className = 'checkbox-item';

      label.innerHTML = `
        <input type="checkbox" value="${esp.id_especialidad}" ${marcado ? 'checked' : ''}>
        ${esp.titulo}
      `;

      checkboxesContenedor.appendChild(label);

    });

  }

  async function cargarDatos() {

    if (!idValido) return;

    try {

      const [empleado, especialidades] = await Promise.all([
        window.empleadosAPI.getEmpleadoById(idNumerico),
        window.especialidadesAPI.getEspecialidades()
      ]);

      if (!empleado) {
        mostrarError('No se encontró el empleado.');
        deshabilitarFormulario();
        return;
      }

      document.getElementById('mod-nombre').value = empleado.nombre || '';
      document.getElementById('mod-apellido').value = empleado.apellido || '';
      document.getElementById('mod-direccion').value = empleado.direccion || '';
      document.getElementById('mod-codigo_postal').value = empleado.codigo_postal || '';

      marcarCheckboxes(especialidades, empleado.especialidades || []);

    } catch (err) {

      mostrarError('No se pudieron cargar los datos del empleado.');
      console.error(err);
      deshabilitarFormulario();

    }

  }

  if (!idValido) {
    mostrarError('No se especificó un empleado válido para modificar.');
    deshabilitarFormulario();
  }

  inicializarValidaciones('mod-');

  form.addEventListener('submit', async (e) => {

    e.preventDefault();

    if (!idValido) return;

    // Validación de formato de todos los campos
    if (!validarFormulario('mod-')) {
      mostrarError('Revisá los campos marcados.');
      return;
    }

    const datos = obtenerDatosEmpleado();

    const especialidades = Array.from(
      checkboxesContenedor.querySelectorAll('input[type="checkbox"]:checked')
    ).map(cb => Number(cb.value));

    const textoBoton = btnGuardar?.textContent;
    if (btnGuardar) {
      btnGuardar.disabled = true;
      btnGuardar.textContent = 'Guardando...';
    }

    try {

      const resultado = await window.empleadosAPI.updateEmpleado(idNumerico, {
        ...datos,
        especialidades
      });

      if (!resultado || resultado.changes === 0) {
        mostrarError('El empleado ya no existe. Volvé a la lista e intentá de nuevo.');
        return;
      }

      window.location.href = './empleados.html';

    } catch (err) {

      mostrarError('No se pudieron guardar los cambios.');
      console.error(err);

    } finally {

      if (btnGuardar) {
        btnGuardar.disabled = false;
        btnGuardar.textContent = textoBoton;
      }

    }

  });

  if (btnEliminar) {

    btnEliminar.addEventListener('click', () => {

      if (!idValido) {
        mostrarError('No se encontró el empleado para desactivar.');
        return;
      }

      window.location.href = `./eliminarEmpleado.html?id=${idNumerico}`;

    });

  }

  if (btnVolver) {

    btnVolver.addEventListener('click', () => {

      window.location.href = './empleados.html';

    });

  }

  cargarDatos();

}

// ======================================================
// ELIMINAR EMPLEADO
// ======================================================

if (document.getElementById('btn-confirmar-eliminar')) {

  const btnConfirmar = document.getElementById('btn-confirmar-eliminar');
  const params = new URLSearchParams(window.location.search);
  const idEmpleado = params.get('id');
  const idNumerico = Number(idEmpleado);
  const idValido =
    idEmpleado !== null &&
    String(idEmpleado).trim() !== '' &&
    Number.isInteger(idNumerico) &&
    idNumerico > 0;

  if (!idValido) {
    mostrarError('No se encontró el empleado a desactivar.');
    btnConfirmar.disabled = true;
  }

  btnConfirmar.addEventListener('click', async () => {

    if (!idValido) return;

    const textoBoton = btnConfirmar.textContent;
    btnConfirmar.disabled = true;
    btnConfirmar.textContent = 'Desactivando...';

    try {

      const resultado = await window.empleadosAPI.deleteEmpleado(idNumerico);

      if (!resultado || resultado.changes === 0) {
        mostrarError('El empleado ya no existe o ya estaba desactivado.');
        btnConfirmar.textContent = 'Desactivado';
        return;
      }

      window.location.href = './empleados.html';

    } catch (err) {

      mostrarError('No se pudo desactivar el empleado.');
      console.error(err);
      btnConfirmar.disabled = false;
      btnConfirmar.textContent = textoBoton;

    }

  });

  document.getElementById('btn-cancelar-eliminar')?.addEventListener('click', () => {

    window.location.href = './empleados.html';

  });

}
