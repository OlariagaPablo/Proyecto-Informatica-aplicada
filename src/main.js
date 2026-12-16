// main.js

import {
    // Funciones de Usuarios
    getUsuarios,
    createUsuario,
    loginUsuario,
    updateUsuario,
    eliminarUsuario,
    // Funciones de Empleados
    getEmpleados,
    getEmpleadoById,
    updateEmpleado,
    eliminarEmpleado,
    // Funciones de Especialidades
    getEspecialidades,
    crearEspecialidad,
    eliminarEspecialidad,
    // Funciones de Clientes
    getClientes,
    createCliente,
    getClienteById,
    updateCliente,
    getClienteDependencias,
    setClienteActivo,

    // Funciones de Inventario
    getInventario,
    getProductosEliminados,
    guardarProducto,
    getProductoById as getProductoByIdInv,
    getTiposProducto,
    eliminarProducto,
    reactivarProducto,
    updateProducto as updateProductoInv,

    // Funciones de Proveedores
    getProveedores,
    guardarProveedor,
    getProveedorById,
    updateProveedor,
    setProveedorActivo,

    // Funciones de Proyectos
    getProyectos,
    getProyectosEliminados,
    guardarProyecto,
    getProyectoById,
    updateProyecto,
    eliminarProyecto,
    reactivarProyecto,

     // Funciones de Facturación
    getFacturas,
    getFacturasResumen,
    crearFactura,
    setFacturaEnBorrador,
    eliminarFacturaDefinitiva,

    // Productos del proyecto
    asignarProductoProyecto,
    getProductosDeProyecto,
    quitarProductoProyecto,
    getPanelesDeProyecto,

    // Funciones de Simulación
    crearSimulacion,
    getSimulaciones,
    getSimulacionById,
    eliminarSimulacion,
    // Auditoría
    registrarAuditoria,
    getAuditoria,

    crearItemsDesdeProyecto,
    agregarItemManual,
    getItemsDeFactura,
    eliminarItemFactura,
    agregarPago,
    getPagosDeFactura,
    eliminarPago,
    getFacturaDetalle,

    // Inicialización de la BD (debe llamarse desde app.whenReady)
    initDatabase

} from '../backend/Querys/consulta.js';

import { setCurrentUser, getCurrentUser, clearCurrentUser, requireRole, withAudit } from '../backend/db/session.js';

// Permisos: el rol 'empleado' puede operar Clientes, Inventario, Proyectos,
// Proveedores, Facturación y Simulación (igual que el administrador).
// Usuarios, Empleados, Especialidades y Auditoría siguen siendo solo del administrador.
const requireStaff = (handler) => async (event, ...args) => {
    const usuario = getCurrentUser();
    if (usuario?.rol === 'empleado') {
        return await handler(event, ...args);
    }
    return await requireRole('administrador')(handler)(event, ...args);
};

import { BrowserWindow, Menu, app, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js')
        }
    });

    win.removeMenu();
    win.loadFile('./src/pages/usuarios/login.html');
}

// ======================================================
// AUTENTICACIÓN
// ======================================================
// Login y logout no usan requireRole (todavía no hay sesión activa en el
// login, y en el logout ya no importa el rol) - por eso se audita a mano acá.

ipcMain.handle('login', async (event, { email, password }) => {
    const usuario = await loginUsuario(email, password);

    await registrarAuditoria({
        id_usuario: usuario?.id_usuario ?? null,
        rol: usuario?.rol ?? null,
        tipo_evento: 'login',
        modulo: 'Usuarios',
        resultado: usuario ? 'exito' : 'error'
    });

    if (!usuario) {
        return { ok: false, error: 'Usuario o contraseña incorrectos' };
    }
    setCurrentUser(usuario);
    return { ok: true, usuario };
});

ipcMain.handle('logout', async () => {
    const usuario = getCurrentUser();
    await registrarAuditoria({
        id_usuario: usuario?.id_usuario,
        rol: usuario?.rol,
        tipo_evento: 'logout',
        modulo: 'Usuarios',
        resultado: 'exito'
    });
    clearCurrentUser();
    return { ok: true };
});

ipcMain.handle('get-current-user', async () => {
    return getCurrentUser();
});

// ======================================================
// USUARIOS (solo administrador)
// ======================================================

ipcMain.handle("add-usuario", requireRole('administrador')(withAudit('Usuarios', 'alta')(
    async (event, usuario) => {
        return await createUsuario(usuario);
    }
)));

// Listar usuarios expone email/rol de todas las cuentas: se audita como
// "acceso a información sensible" (lo pide el enunciado explícitamente).
ipcMain.handle("get-usuarios", requireRole('administrador')(withAudit('Usuarios', 'acceso')(
    async () => {
        return await getUsuarios();
    }
)));

ipcMain.handle("update-usuario", requireRole('administrador')(withAudit('Usuarios', 'modificacion')(
    async (event, id, data) => {
        return await updateUsuario(id, data);
    }
)));

ipcMain.handle("delete-usuario", requireRole('administrador')(withAudit('Usuarios', 'baja')(
    async (event, id) => {
        return await eliminarUsuario(id);
    }
)));

// ======================================================
// CLIENTES (administrador y empleado: lectura y escritura)
// ======================================================

ipcMain.handle("get-clientes", async () => {
    return await getClientes();
});

ipcMain.handle("get-clientes-by-id", async (event, id) => {
    return await getClienteById(id);
});

ipcMain.handle("add-cliente", requireStaff(withAudit('Clientes', 'alta')(
    async (event, cliente) => {
        return await createCliente(cliente);
    }
)));

ipcMain.handle("update-cliente", requireStaff(withAudit('Clientes', 'modificacion')(
    async (event, id, data) => {
        return await updateCliente(id, data);
    }
)));

ipcMain.handle("get-cliente-dependencias", requireStaff(async (event, id) => {
    return await getClienteDependencias(id);
}));

ipcMain.handle("desactivar-cliente", requireStaff(withAudit('Clientes', 'baja')(
    async (event, id) => {
        return await setClienteActivo(id, 0);
    }
)));

ipcMain.handle("reactivar-cliente", requireStaff(withAudit('Clientes', 'modificacion')(
    async (event, id) => {
        return await setClienteActivo(id, 1);
    }
)));

// ======================================================
// PROVEEDORES (administrador y empleado: lectura y escritura)
// ======================================================

ipcMain.handle("get-proveedores", requireStaff(async () => {
    return await getProveedores();
}));

ipcMain.handle("get-proveedor-by-id", requireStaff(async (event, id) => {
    return await getProveedorById(id);
}));

ipcMain.handle("add-proveedor", requireStaff(withAudit('Proveedores', 'alta')(
    async (event, proveedor) => {
        return await guardarProveedor(proveedor);
    }
)));

ipcMain.handle("update-proveedor", requireStaff(withAudit('Proveedores', 'modificacion')(
    async (event, id, data) => {
        return await updateProveedor(id, data);
    }
)));

ipcMain.handle("desactivar-proveedor", requireStaff(withAudit('Proveedores', 'baja')(
    async (event, id) => {
        return await setProveedorActivo(id, 0);
    }
)));

ipcMain.handle("reactivar-proveedor", requireStaff(withAudit('Proveedores', 'modificacion')(
    async (event, id) => {
        return await setProveedorActivo(id, 1);
    }
)));

// ======================================================
// INVENTARIO (administrador y empleado: lectura y escritura)
// ======================================================

ipcMain.handle("get-inventario", async () => {
    return await getInventario();
});

ipcMain.handle("get-productos-eliminados", async () => {
    return await getProductosEliminados();
});

ipcMain.handle("get-producto-by-id", async (event, id) => {
    return await getProductoByIdInv(id);
});

ipcMain.handle("get-tipos-producto", async () => {
    return await getTiposProducto();
});

ipcMain.handle("guardar-producto", requireStaff(withAudit('Inventario', 'alta')(
    async (event, producto) => {
        return await guardarProducto(producto);
    }
)));

ipcMain.handle("eliminar-producto", requireStaff(withAudit('Inventario', 'baja')(
    async (event, id) => {
        return await eliminarProducto(id);
    }
)));

ipcMain.handle("reactivar-producto", requireStaff(withAudit('Inventario', 'modificacion')(
    async (event, id) => {
        return await reactivarProducto(id);
    }
)));

ipcMain.handle("update-producto", requireStaff(withAudit('Inventario', 'modificacion')(
    async (event, id, data) => {
        return await updateProductoInv(id, data);
    }
)));

// ======================================================
// PROYECTOS (administrador y empleado: lectura y escritura)
// ======================================================

ipcMain.handle("get-proyectos", async () => {
  return await getProyectos();
});

ipcMain.handle("get-proyectos-eliminados", async () => {
  return await getProyectosEliminados();
});

ipcMain.handle("get-proyecto-by-id", async (event, id) => {
  return await getProyectoById(id);
});

ipcMain.handle("guardar-proyecto", requireStaff(withAudit('Proyectos', 'alta')(
    async (event, proyecto) => {
        return await guardarProyecto(proyecto);
    }
)));

ipcMain.handle("update-proyecto", requireStaff(withAudit('Proyectos', 'modificacion')(
    async (event, id, data) => {
        return await updateProyecto(id, data);
    }
)));

ipcMain.handle("eliminar-proyecto", requireStaff(withAudit('Proyectos', 'baja')(
    async (event, id) => {
        return await eliminarProyecto(id);
    }
)));

ipcMain.handle("reactivar-proyecto", requireStaff(withAudit('Proyectos', 'modificacion')(
    async (event, id) => {
        return await reactivarProyecto(id);
    }
)));

// ======================================================
// ESPECIALIDADES (solo administrador, ni lectura para empleado)
// ======================================================

ipcMain.handle("get-especialidades", requireRole('administrador')(async () => {
    return await getEspecialidades();
}));

ipcMain.handle("add-especialidad", requireRole('administrador')(withAudit('Especialidades', 'alta')(
    async (event, especialidad) => {
        return await crearEspecialidad(especialidad);
    }
)));

ipcMain.handle("delete-especialidad", requireRole('administrador')(withAudit('Especialidades', 'baja')(
    async (event, id) => {
        return await eliminarEspecialidad(id);
    }
)));

// ======================================================
// EMPLEADOS (escritura: solo administrador / lectura del listado: también empleado)
// ======================================================

// Lectura abierta al empleado: la usa el formulario de Proyectos para asignar personal.
ipcMain.handle("get-empleados", requireStaff(async () => {
    return await getEmpleados();
}));

ipcMain.handle("get-empleado-by-id", requireRole('administrador')(async (event, id) => {
    return await getEmpleadoById(id);
}));

ipcMain.handle("update-empleado", requireRole('administrador')(withAudit('Empleados', 'modificacion')(
    async (event, id, data) => {
        return await updateEmpleado(id, data);
    }
)));

ipcMain.handle("delete-empleado", requireRole('administrador')(withAudit('Empleados', 'baja')(
    async (event, id) => {
        return await eliminarEmpleado(id);
    }
)));

// ======================================================
// FACTURACIÓN (administrador y empleado: lectura y escritura)
// ======================================================

ipcMain.handle("get-facturacion", requireStaff(withAudit('Facturación', 'acceso')(
    async () => {
        return await getFacturas();
    }
)));

ipcMain.handle("get-facturacion-resumen", requireStaff(withAudit('Facturación', 'acceso')(
    async () => {
        return await getFacturasResumen();
    }
)));

// Las facturas activas no se eliminan: primero pasan a borrador.
ipcMain.handle("set-factura-en-borrador", requireStaff(withAudit('Facturación', 'modificacion')(
    async (event, id_facturacion, en_borrador) => {
        return await setFacturaEnBorrador(id_facturacion, en_borrador);
    }
)));

// Eliminación definitiva: el backend solo la permite para facturas en borrador.
ipcMain.handle("eliminar-factura-definitiva", requireStaff(withAudit('Facturación', 'baja')(
    async (event, id_facturacion) => {
        return await eliminarFacturaDefinitiva(id_facturacion);
    }
)));

// Crea la factura y, en el mismo paso, precarga los ítems desde los
// productos ya asignados al proyecto (Producto_Proyecto). Si crearFactura
// falla (p. ej. proyecto sin cliente), nunca llega a crear items.
ipcMain.handle(
    "add-facturacion",
    requireStaff(
        withAudit("Facturación", "alta")(
            async (event, id_proyecto, fecha) => {
                const factura = await crearFactura(id_proyecto, fecha);
                await crearItemsDesdeProyecto(factura.id_facturacion, id_proyecto);
                return factura;
            }
        )
    )
);

ipcMain.handle("get-factura-detalle", requireStaff(withAudit('Facturación', 'acceso')(
    async (event, id_facturacion) => {
        return await getFacturaDetalle(id_facturacion);
    }
)));

ipcMain.handle("get-items-factura", requireStaff(async (event, id_facturacion) => {
    return await getItemsDeFactura(id_facturacion);
}));

ipcMain.handle("agregar-item-manual", requireStaff(withAudit('Facturación', 'modificacion')(
    async (event, id_facturacion, item) => {
        return await agregarItemManual(id_facturacion, item);
    }
)));

ipcMain.handle("eliminar-item-factura", requireStaff(withAudit('Facturación', 'modificacion')(
    async (event, id_item) => {
        return await eliminarItemFactura(id_item);
    }
)));

ipcMain.handle("get-pagos-factura", requireStaff(async (event, id_facturacion) => {
    return await getPagosDeFactura(id_facturacion);
}));

ipcMain.handle("agregar-pago", requireStaff(withAudit('Facturación', 'modificacion')(
    async (event, id_facturacion, pago) => {
        return await agregarPago(id_facturacion, pago);
    }
)));

ipcMain.handle("eliminar-pago", requireStaff(withAudit('Facturación', 'modificacion')(
    async (event, id_pago) => {
        return await eliminarPago(id_pago);
    }
)));

// ======================================================
// PRODUCTOS ASIGNADOS A PROYECTO (administrador y empleado: lectura y escritura)
// ======================================================
 
ipcMain.handle("get-productos-proyecto", async (event, id_proyecto) => {
    return await getProductosDeProyecto(id_proyecto);
});
 
ipcMain.handle("get-paneles-proyecto", async (event, id_proyecto) => {
    return await getPanelesDeProyecto(id_proyecto);
});
 
ipcMain.handle("asignar-producto-proyecto", requireStaff(withAudit('Proyectos', 'modificacion')(
    async (event, id_proyecto, id_producto, cantidad) => {
        return await asignarProductoProyecto(id_proyecto, id_producto, cantidad);
    }
)));
 
ipcMain.handle("quitar-producto-proyecto", requireStaff(withAudit('Proyectos', 'modificacion')(
    async (event, id_proyecto, id_producto) => {
        return await quitarProductoProyecto(id_proyecto, id_producto);
    }
)));
 
// ======================================================
// SIMULACIÓN (administrador y empleado: lectura y escritura)
// ======================================================

ipcMain.handle("add-simulacion", requireStaff(async (event, datos) => {
    return await crearSimulacion(datos);
}));
 
ipcMain.handle("get-simulaciones", requireStaff(async () => {
    return await getSimulaciones();
}));
 
ipcMain.handle("get-simulacion-by-id", requireStaff(async (event, id) => {
    return await getSimulacionById(id);
}));
 
ipcMain.handle("delete-simulacion", requireStaff(async (event, id) => {
    return await eliminarSimulacion(id);
}));

// ======================================================
// AUDITORÍA (solo administrador)
// ======================================================

ipcMain.handle("get-auditoria", requireRole('administrador')(async (event, limite) => {
    return await getAuditoria(limite);
}));

// ======================================================
// LOG / DEBUG
// ======================================================

ipcMain.on("log-message", (event, msg) => {
    console.log("Log from renderer:", msg);
});

// ======================================================
// INICIALIZACIÓN
// ======================================================

app.whenReady().then(async () => {
    try {
        await initDatabase(app);
    } catch (error) {
        console.error('Error inicializando la base de datos:', error);
    }
    Menu.setApplicationMenu(null); // sin barra File / Edit / View / Window / Help
    createWindow();
}).catch((error) => {
    console.error("An error occurred during app initialization:", error);
});