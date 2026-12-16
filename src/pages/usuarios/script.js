  // src/pages/usuarios/script.js
  //
  // Un solo script para las 3 pantallas del módulo, mismo patrón que
  // usa Clientes en su script.js (branching por pathname).

  // ---------- Guarda de acceso: solo Administrador entra a este módulo ----------
  async function protegerAccesoAdministrador() {
    try {
      const usuario = await window.authAPI.getCurrentUser();
      if (!usuario || usuario.rol !== 'administrador') {
        alert('Esta sección es solo para administradores.');
        window.location.href = '../../index.html';
      }
    } catch (error) {
      console.error('Error verificando sesión:', error);
      window.location.href = '../usuarios/login.html';
    }
  }

  // ---------- Origen del alta (empleados) ----------
  function esOrigenEmpleados() {
    return new URLSearchParams(window.location.search).get('origen') === 'empleados';
  }

  function volverAlOrigen() {
    window.location.href = esOrigenEmpleados()
      ? '../empleado/empleados.html'
      : 'usuarios.html';
  }

  // ---------- Navegación general ----------
  document.getElementById('home')?.addEventListener('click', () => {
    window.location.href = '../../index.html';
  });

  document.getElementById('btn-add-usuario')?.addEventListener('click', () => {
    window.location.href = 'agregarUsuario.html';
  });

  document.getElementById('btn-volver-lista')?.addEventListener('click', () => {
    window.location.href = 'usuarios.html';
  });

  // Flecha de la cabecera del alta -> vuelve al listado de origen
  document.getElementById('volver-usuarios')?.addEventListener('click', volverAlOrigen);

  document.getElementById('btn-cancelar')?.addEventListener('click', volverAlOrigen);

  document.getElementById('btn-cancelar-eliminar')?.addEventListener('click', () => {
    window.location.href = 'usuarios.html';
  });

  // ---------- Soporte de errores (mismo patrón que Clientes) ----------
  function mostrarError(mensaje) {
    const errorDiv = document.getElementById('error-msg');
    if (errorDiv) {
      errorDiv.textContent = mensaje;
      errorDiv.classList.add('visible');
      errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      alert(mensaje);
    }
  }

  // ---------- Validaciones del formulario de alta ----------
  const CAMPOS_USUARIO = ['email', 'password', 'rol'];
  const CAMPOS_EMPLEADO = ['nombre', 'apellido', 'direccion', 'codigo_postal'];

  const REGLAS_USUARIO = {
    email:    val => val.length <= 254 && /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(val),
    password: val => val.length >= 6 && val.length <= 64 && /\S/.test(val),
    rol:      val => val === 'administrador' || val === 'empleado'
  };

  const REGLAS_EMPLEADO = {
    nombre:        val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{1,50}$/.test(val),
    apellido:      val => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{1,50}$/.test(val),
    direccion:     val => val.length >= 3 && val.length <= 100,
    codigo_postal: val => /^[A-Za-z0-9]{4,10}$/.test(val)
  };

  function setError(id, mensaje) {
    const input = document.getElementById(id);
    const err = document.getElementById(`err-${id}`);
    if (!input) return;

    input.classList.remove('valid');
    input.classList.add('error');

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
      if (input.dataset.errorDefault) err.textContent = input.dataset.errorDefault;
      err.classList.remove('visible');
    }
  }

  function valorCampo(id) {
    return (document.getElementById(id)?.value || '').trim();
  }

  function validarCampo(id, reglas) {
    const input = document.getElementById(id);
    if (!input) return true;

    // La contraseña se valida sin recortar: los espacios forman parte del valor.
    const valor = id === 'password' ? input.value : input.value.trim();
    const valido = reglas[id](valor);
    valido ? setValid(id) : setError(id);
    return valido;
  }

  // Devuelve el primer campo inválido (o null si todos son válidos).
  function validarCampos(campos, reglas) {
    let primerInvalido = null;

    campos.forEach(campo => {
      if (!validarCampo(campo, reglas) && !primerInvalido) {
        primerInvalido = document.getElementById(campo);
      }
    });

    return primerInvalido;
  }

  function limpiarErrores(campos) {
    campos.forEach(campo => {
      const input = document.getElementById(campo);
      const err = document.getElementById(`err-${campo}`);
      if (!input) return;

      input.classList.remove('error', 'valid');
      if (err) {
        if (input.dataset.errorDefault) err.textContent = input.dataset.errorDefault;
        err.classList.remove('visible');
      }
    });
  }

  function inicializarValidaciones(campos, reglas) {
    campos.forEach(campo => {
      const input = document.getElementById(campo);
      const err = document.getElementById(`err-${campo}`);
      if (!input) return;

      if (err && !input.dataset.errorDefault) {
        input.dataset.errorDefault = err.textContent.trim();
      }

      const evento = input.tagName === 'SELECT' ? 'change' : 'input';

      input.addEventListener('blur', () => validarCampo(campo, reglas));
      input.addEventListener(evento, () => {
        if (input.classList.contains('error')) validarCampo(campo, reglas);
      });
    });
  }

  // Quita el prefijo que agrega Electron a los errores de IPC.
  function mensajeDeError(error) {
    const mensaje = error?.message || '';
    return mensaje.split('Error: ').pop() || 'No se pudo crear el usuario.';
  }

  async function emailYaRegistrado(email) {
    try {
      const usuarios = await window.usuariosAPI.getUsuarios();
      const normalizado = email.trim().toLowerCase();
      return usuarios.some(
        u => String(u.email || '').trim().toLowerCase() === normalizado
      );
    } catch (error) {
      // Si la consulta falla, el UNIQUE del backend sigue siendo la red de seguridad.
      console.error('No se pudo verificar el email duplicado:', error);
      return false;
    }
  }

  // ---------- Listado ----------
  function escaparHtmlUsuario(valor) {
    return String(valor ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function etiquetaRolUsuario(rol) {
    if (rol === 'administrador') return 'Administrador';
    if (rol === 'empleado') return 'Empleado';
    return String(rol || '-');
  }

  const ICONO_VACIO_USUARIOS = `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
    <circle cx="9" cy="7" r="4"></circle>
    <path d="M19 8v6"></path>
    <path d="M22 11h-6"></path>
  </svg>`;

  function crearCajaVaciaUsuarios() {
    const caja = document.createElement('div');
    caja.className = 'estado-vacio';

    const icono = document.createElement('span');
    icono.className = 'estado-vacio-icono';
    icono.innerHTML = ICONO_VACIO_USUARIOS;

    const titulo = document.createElement('h2');
    titulo.textContent = 'Todavía no hay usuarios';

    const texto = document.createElement('p');
    texto.textContent = 'Creá el primer usuario para habilitar el acceso al sistema.';

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn-secundario';
    boton.textContent = 'Agregar usuario';
    boton.addEventListener('click', () => {
      window.location.href = 'agregarUsuario.html';
    });

    caja.append(icono, titulo, texto, boton);
    return caja;
  }

  function crearTablaUsuarios(usuarios) {
    const tabla = document.createElement('table');
    tabla.className = 'tabla-usuarios';
    tabla.innerHTML = `
      <caption class="sr-only">Listado de usuarios</caption>
      <thead>
        <tr>
          <th scope="col">Email</th>
          <th scope="col" class="col-rol">Rol</th>
          <th scope="col" class="col-estado">Estado</th>
          <th scope="col" class="col-acciones">Acciones</th>
        </tr>
      </thead>
    `;

    const cuerpo = document.createElement('tbody');

    usuarios.forEach((usuario) => {
      const activo = Boolean(usuario.activo);
      const rol = String(usuario.rol || '');
      const fila = document.createElement('tr');
      fila.className = 'fila-usuario';
      fila.id = `usuario-${usuario.id_usuario}`;

      fila.innerHTML = `
        <td class="celda-email" data-label="Email">
          <span class="usuario-email">${escaparHtmlUsuario(usuario.email)}</span>
        </td>
        <td class="celda-rol" data-label="Rol">
          <span class="chip chip-rol ${rol === 'administrador' ? 'chip-rol--admin' : 'chip-rol--empleado'}">
            ${escaparHtmlUsuario(etiquetaRolUsuario(rol))}
          </span>
        </td>
        <td class="celda-estado" data-label="Estado">
          <span class="chip chip-estado ${activo ? 'chip-estado--activo' : 'chip-estado--inactivo'}">
            ${activo ? 'Activo' : 'Desactivado'}
          </span>
        </td>
        <td class="celda-acciones" data-label="Acciones">
          <button
            type="button"
            class="btn-desactivar"
            value="${escaparHtmlUsuario(usuario.id_usuario)}"
            aria-label="Desactivar usuario ${escaparHtmlUsuario(usuario.email)}"
            ${activo ? '' : 'disabled'}
          >
            Desactivar
          </button>
        </td>
      `;

      cuerpo.appendChild(fila);
    });

    tabla.appendChild(cuerpo);
    return tabla;
  }

  async function cargarUsuarios() {
    const contenedor = document.getElementById('contenedor');
    if (!contenedor) return;

    let usuarios = [];
    try {
      usuarios = await window.usuariosAPI.getUsuarios();
    } catch (error) {
      console.error('Error al obtener usuarios:', error);
      mostrarError(error.message || 'No se pudieron cargar los usuarios.');
      return;
    }

    const lista = Array.isArray(usuarios) ? usuarios : [];
    const contador = document.getElementById('usuarios-count');
    const etiqueta = document.getElementById('etiqueta-total');
    if (contador) contador.textContent = lista.length;
    if (etiqueta) etiqueta.textContent = lista.length === 1 ? 'usuario' : 'usuarios';

    contenedor.innerHTML = '';

    if (lista.length === 0) {
      contenedor.appendChild(crearCajaVaciaUsuarios());
      return;
    }

    contenedor.appendChild(crearTablaUsuarios(lista));

    contenedor.querySelectorAll('.btn-desactivar').forEach((boton) => {
      boton.addEventListener('click', (e) => {
        const id = e.currentTarget.value;
        window.location.href = `eliminarUsuario.html?id=${id}`;
      });
    });
  }

  // ---------- Alta ----------
  let altaEnCurso = false;

  async function createUsuario() {
    if (altaEnCurso) return;

    const errorDiv = document.getElementById('error-msg');
    if (errorDiv) errorDiv.classList.remove('visible');

    const rol = document.getElementById('rol').value;
    const invalidoUsuario = validarCampos(CAMPOS_USUARIO, REGLAS_USUARIO);
    const invalidoEmpleado = rol === 'empleado'
      ? validarCampos(CAMPOS_EMPLEADO, REGLAS_EMPLEADO)
      : null;

    if (invalidoUsuario || invalidoEmpleado) {
      (invalidoUsuario || invalidoEmpleado).focus();
      mostrarError('Revisá los campos marcados en rojo.');
      return;
    }

    const email = valorCampo('email').toLowerCase();
    const password = document.getElementById('password').value;

    const usuario = { email, password, rol };

    // Si es empleado agregamos los datos adicionales
    if (rol === "empleado") {
      usuario.nombre = valorCampo("nombre");
      usuario.apellido = valorCampo("apellido");
      usuario.direccion = valorCampo("direccion");
      usuario.codigo_postal = valorCampo("codigo_postal");

      usuario.especialidades = Array.from(
        document.querySelectorAll(
          "#especialidades-checkboxes input[type='checkbox']:checked"
        )
      ).map(cb => Number(cb.value));
    }

    const btnGuardar = document.querySelector('#form-agregar-usuario button[type="submit"]');
    const textoBoton = btnGuardar?.textContent;

    function setGuardando(activo) {
      if (!btnGuardar) return;
      btnGuardar.disabled = activo;
      btnGuardar.textContent = activo ? 'Guardando...' : textoBoton;
    }

    setGuardando(true);
    altaEnCurso = true;

    try {
      if (await emailYaRegistrado(email)) {
        setError('email', 'Ya existe un usuario con este email.');
        document.getElementById('email')?.focus();
        mostrarError('Ya existe un usuario con este email.');
        return;
      }

      await window.usuariosAPI.addUsuario(usuario);
      volverAlOrigen();
    } catch (error) {
      console.error(error);
      const mensaje = mensajeDeError(error);

      if (/UNIQUE constraint failed: Usuarios\.email/i.test(mensaje) ||
          /Ya existe un usuario con este email/i.test(mensaje)) {
        setError('email', 'Ya existe un usuario con este email.');
        document.getElementById('email')?.focus();
        mostrarError('Ya existe un usuario con este email.');
      } else {
        mostrarError(mensaje);
      }
    } finally {
      altaEnCurso = false;
      setGuardando(false);
    }
  }

  async function cargarEspecialidades() {

  const contenedor = document.getElementById("especialidades-checkboxes");

  if (!contenedor) return;

  try {

    const especialidades = await window.especialidadesAPI.getEspecialidades();

    contenedor.innerHTML = "";

    especialidades.forEach((esp) => {

      const label = document.createElement("label");
      label.className = "checkbox-item";

      label.innerHTML = `
        <input type="checkbox" value="${escaparHtmlUsuario(esp.id_especialidad)}">
        <span>${escaparHtmlUsuario(esp.titulo)}</span>
      `;

      contenedor.appendChild(label);

    });

  } catch (error) {
    console.error(error);
    mostrarError("No se pudieron cargar las especialidades.");
  }

}

  function initFormAgregar() {

  const form = document.getElementById("form-agregar-usuario");
  const rol = document.getElementById("rol");
  const datosEmpleado = document.getElementById("datos-empleado");

  if (!form || !rol || !datosEmpleado) return;

  inicializarValidaciones(CAMPOS_USUARIO, REGLAS_USUARIO);
  inicializarValidaciones(CAMPOS_EMPLEADO, REGLAS_EMPLEADO);

  rol.addEventListener("change", async () => {

    const errorDiv = document.getElementById('error-msg');
    if (errorDiv) errorDiv.classList.remove('visible');

    if (rol.value === "empleado") {

      datosEmpleado.classList.add("activo");
      await cargarEspecialidades();

    } else {

      datosEmpleado.classList.remove("activo");
      limpiarErrores(CAMPOS_EMPLEADO);

    }

  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    await createUsuario();
  });
}
  // ---------- Baja (lógica: activo = 0) ----------
  function initFormEliminar() {
    const btnConfirmar = document.getElementById('btn-confirmar-eliminar');
    if (!btnConfirmar) return;

    const params = new URLSearchParams(window.location.search);
    const idUsuario = params.get('id');
    const idNumerico = Number(idUsuario);
    const idValido =
      idUsuario !== null &&
      String(idUsuario).trim() !== '' &&
      Number.isInteger(idNumerico) &&
      idNumerico > 0;

    if (!idValido) {
      mostrarError('No se encontró el usuario a desactivar.');
      btnConfirmar.disabled = true;
      return;
    }

    let desactivando = false;

    btnConfirmar.addEventListener('click', async () => {
      if (desactivando) return;
      desactivando = true;

      const textoBoton = btnConfirmar.textContent;
      btnConfirmar.disabled = true;
      btnConfirmar.textContent = 'Desactivando...';

      try {
        const resultado = await window.usuariosAPI.deleteUsuario(idNumerico);

        if (!resultado || resultado.changes === 0) {
          mostrarError('El usuario ya no existe o ya estaba desactivado.');
          btnConfirmar.textContent = 'Desactivado';
          return;
        }

        window.location.href = 'usuarios.html';
      } catch (error) {
        console.error('Error al desactivar usuario:', error);
        mostrarError(error.message || 'No se pudo desactivar el usuario.');
        btnConfirmar.disabled = false;
        btnConfirmar.textContent = textoBoton;
      } finally {
        desactivando = false;
      }
    });
  }

  // ---------- Inicialización ----------
  document.addEventListener('DOMContentLoaded', async () => {
    await protegerAccesoAdministrador();

    const pathname = window.location.pathname;

    if (pathname.includes('usuarios.html')) {
      await cargarUsuarios();
    }

    if (pathname.includes('agregarUsuario.html')) {
      initFormAgregar();
    }

    if (pathname.includes('eliminarUsuario.html')) {
      initFormEliminar();
    }
  });