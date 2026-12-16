import { createRequire } from 'module';
// Usar require para obtener la versión CommonJS de sqlite3 y así poder llamar a .verbose()
const requireC = createRequire(import.meta.url);
const sqlite3 = requireC('sqlite3').verbose();
import path from 'path';
import { app } from 'electron';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import os from 'os';

const SALT_ROUNDS = 10;

// No inicializamos la conexión a la base de datos en tiempo de import
// porque necesitamos que la app de Electron esté lista y que
// process.resourcesPath esté correctamente establecido en el empaquetado.
let db = null;
let dbPath = null;

export async function initDatabase(electronApp = app) {
  const userData = electronApp.getPath('userData');
  const dbFolder = path.join(userData, 'db');
  dbPath = path.join(dbFolder, 'Paneles.db');

  // Crear carpeta si no existe
  if (!fs.existsSync(dbFolder)) {
    fs.mkdirSync(dbFolder, { recursive: true });
  }

  // Si no existe la DB, copiar la que está en /backend/db/
  const packagedDb = path.join(process.resourcesPath || '', 'backend', 'db', 'Paneles.db');
  const devDb = path.resolve('backend', 'db', 'Paneles.db');

  // Si no existe la DB en userData, copiar la que está en /backend/db/
  const source = fs.existsSync(packagedDb) ? packagedDb : devDb;
  if (!fs.existsSync(source)) {
    throw new Error(`No se encontró la base de datos de origen en: ${source}`);
  }

  // Si no existe el destino, copiar. Si existe pero está vacío (sin tablas), reescribirlo.
  const shouldCopy = !fs.existsSync(dbPath);
  if (!shouldCopy) {
    // comprobar si la DB de destino tiene tablas
    const Database = sqlite3.Database;
    const tableCount = await new Promise((resolve) => {
      const tmpDb = new Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
        if (err) return resolve(0);
        tmpDb.get("SELECT count(*) as cnt FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", (err, row) => {
          if (err) resolve(0);
          else resolve(row?.cnt || 0);
          tmpDb.close();
        });
      });
    });
    if (tableCount === 0) {
      // reescribir con la DB de origen
      fs.copyFileSync(source, dbPath);
      console.log('Base de datos destino estaba vacía. Copiada DB de origen a:', dbPath);
    }
  } else {
    fs.copyFileSync(source, dbPath);
    console.log('Base de datos copiada a:', dbPath);
  }

  console.log('Usando base de datos en:', dbPath);

  db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        console.error('Error al conectar a la base:', err.message);
        reject(err);
        return;
      }

      console.log('Conexión exitosa a Paneles.db');
      connection.run('PRAGMA foreign_keys = ON', (pragmaErr) => {
        if (pragmaErr) {
          reject(pragmaErr);
          return;
        }

        // El índice único de Producto se asegura en las migraciones, después
        // de garantizar la columna activo (ver migrarIndiceProductoActivo).
        resolve(connection);
      });
    });
    connection.on('error', (connectionErr) => {
      console.error('Error en la conexión a la base:', connectionErr.message);
    });
  });

  await migrarClienteActivo(db);
  await migrarProyectoActivo(db);
  await migrarProductoActivo(db);
  await migrarIndiceProductoActivo(db);
  await migrarProveedorActivo(db);
  await migrarFacturacionEnBorrador(db);
  await seedDatosIniciales(db);

  return db;
}

// Carga datos de ejemplo coherentes con el sistema solo cuando la base está
// totalmente vacía. Si ya existe cualquier registro, no hace nada. Así se
// puede llamar en cada inicio sin duplicar ni pisar datos reales.
async function seedDatosIniciales(database) {
  const tablas = [
    'Usuarios',
    'Empleado',
    'Especialidad',
    'Empleado_Especialidad',
    'Cliente',
    'Proveedor',
    'TipoProducto',
    'Producto',
    'Proyecto',
    'Empleado_Proyecto',
    'Producto_Proyecto',
    'Facturacion',
    'ItemFactura',
    'RegistroPagos',
    'Simulacion'
  ];

  for (const tabla of tablas) {
    const fila = await dbGet(database, `SELECT 1 AS existe FROM ${tabla} LIMIT 1`);
    if (fila) return;
  }

  const [hashAdmin, hashEmpleado] = await Promise.all([
    bcrypt.hash('admin1234', SALT_ROUNDS),
    bcrypt.hash('empleado123', SALT_ROUNDS)
  ]);

  await dbRun(database, 'BEGIN TRANSACTION');

  try {
    const insertar = async (sql, params = []) => (await dbRun(database, sql, params)).lastID;

    // Único administrador (credenciales de backend/db/crear_admin.js)
    await insertar(
      `INSERT INTO Usuarios (email, password_hash, rol, activo)
       VALUES (?, ?, ?, 1)`,
      ['admin@paneles.com', hashAdmin, 'administrador']
    );

    // Especialidades
    const idEspSolar = await insertar(
      'INSERT INTO Especialidad (titulo) VALUES (?)',
      ['Energía Solar Fotovoltaica']
    );
    const idEspElectrica = await insertar(
      'INSERT INTO Especialidad (titulo) VALUES (?)',
      ['Instalaciones Eléctricas']
    );
    const idEspEficiencia = await insertar(
      'INSERT INTO Especialidad (titulo) VALUES (?)',
      ['Eficiencia Energética']
    );
    const idEspSeguridad = await insertar(
      'INSERT INTO Especialidad (titulo) VALUES (?)',
      ['Seguridad e Higiene']
    );

    // Empleados (usuarios con rol empleado y su ficha)
    const crearEmpleado = async (email, nombre, apellido, direccion, codigo_postal, especialidades) => {
      const idUsuario = await insertar(
        `INSERT INTO Usuarios (email, password_hash, rol, activo)
         VALUES (?, ?, ?, 1)`,
        [email, hashEmpleado, 'empleado']
      );
      const idEmpleado = await insertar(
        `INSERT INTO Empleado (id_usuario, nombre, apellido, direccion, codigo_postal)
         VALUES (?, ?, ?, ?, ?)`,
        [idUsuario, nombre, apellido, direccion, codigo_postal]
      );
      for (const idEspecialidad of especialidades) {
        await insertar(
          'INSERT INTO Empleado_Especialidad (id_empleado, id_especialidad) VALUES (?, ?)',
          [idEmpleado, idEspecialidad]
        );
      }
      return idEmpleado;
    };

    const idEmpLucas = await crearEmpleado(
      'lucas.fernandez@paneles.com',
      'Lucas',
      'Fernández',
      'Av. San Martín 1450',
      '5500',
      [idEspSolar, idEspElectrica]
    );
    const idEmpSofia = await crearEmpleado(
      'sofia.ramirez@paneles.com',
      'Sofía',
      'Ramírez',
      'Godoy Cruz 320',
      '5501',
      [idEspSolar, idEspEficiencia]
    );
    const idEmpMartin = await crearEmpleado(
      'martin.herrera@paneles.com',
      'Martín',
      'Herrera',
      'Mitre 780',
      '5515',
      [idEspElectrica, idEspSeguridad]
    );

    // Clientes
    const idCliLaura = await insertar(
      `INSERT INTO Cliente (nombre, apellido, documento, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Laura', 'Benítez', '32456789', 'laura.benitez@gmail.com', '2614567890', 'San Martín 1145', '5500']
    );
    const idCliRoberto = await insertar(
      `INSERT INTO Cliente (nombre, apellido, documento, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Roberto', 'Giménez', '28765432', 'roberto.gimenez@hotmail.com', '2615551234', 'Av. San Martín 820', '5500']
    );
    const idCliValeria = await insertar(
      `INSERT INTO Cliente (nombre, apellido, documento, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Valeria', 'Sosa', '35678123', 'valeria.sosa@gmail.com', '2616667890', 'Godoy Cruz 245', '5501']
    );
    const idCliDiego = await insertar(
      `INSERT INTO Cliente (nombre, apellido, documento, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Diego', 'Marín', '30123456', 'diego.marin@yahoo.com', '2634567890', 'Mitre 530', '5515']
    );
    const idCliCarolina = await insertar(
      `INSERT INTO Cliente (nombre, apellido, documento, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Carolina', 'Ortiz', '34112233', 'carolina.ortiz@gmail.com', '2617778901', 'Alsina 120', '5501']
    );

    // Proveedores
    const idProvSolar = await insertar(
      `INSERT INTO Proveedor (nombre, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?)`,
      ['Solar Argentina S.A.', 'ventas@solarargentina.com', '1145678900', 'Av. Belgrano 1240', '1093']
    );
    const idProvInversores = await insertar(
      `INSERT INTO Proveedor (nombre, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?)`,
      ['Inversores del Oeste S.R.L.', 'comercial@inversoresdeloeste.com', '2614445566', 'Belgrano 560', '5500']
    );
    const idProvEstructuras = await insertar(
      `INSERT INTO Proveedor (nombre, email, telefono, direccion, codigo_postal)
       VALUES (?, ?, ?, ?, ?)`,
      ['Estructuras Metálicas Cuyo', 'presupuestos@estructurascuyo.com', '2614556677', 'Acceso Sur 2150', '5515']
    );

    // Tipos de producto (id_tipo = 1 debe ser Panel para las simulaciones)
    await dbRun(
      database,
      `INSERT INTO TipoProducto (id_tipo, nombre) VALUES
       (1, 'Panel'),
       (2, 'Inversor'),
       (3, 'Estructura'),
       (4, 'Batería')`
    );

    // Productos: el stock es el disponible actual, ya descontado lo asignado
    // a los proyectos de ejemplo.
    const idProdPanel550 = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Panel monocristalino 550 W', 285000, 58, 10, idProvSolar, 1, 550]
    );
    const idProdPanel600 = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Panel monocristalino 600 W', 320000, 25, 8, idProvSolar, 1, 600]
    );
    const idProdInvHibrido = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Inversor híbrido 5 kW', 1250000, 10, 3, idProvInversores, 2, 5000]
    );
    const idProdInvString = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['Inversor string 10 kW', 2100000, 5, 2, idProvInversores, 2, 10000]
    );
    const idProdEstructCoplanar = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      ['Estructura de montaje coplanar', 145000, 29, 5, idProvEstructuras, 3]
    );
    const idProdEstructInclinada = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      ['Estructura para techo inclinado', 168000, 17, 4, idProvEstructuras, 3]
    );
    const idProdBateria5 = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      ['Batería de litio 5.12 kWh', 1850000, 6, 2, idProvInversores, 4]
    );
    const idProdBateria10 = await insertar(
      `INSERT INTO Producto (nombre, precio, stock, umbral_minimo, id_proveedor, id_tipo, potencia_w)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      ['Batería de litio 10.24 kWh', 3400000, 4, 1, idProvInversores, 4]
    );

    // Proyectos
    const idProy1 = await insertar(
      `INSERT INTO Proyecto (tipo, costo, duracion, fecha, direccion, codigo, id_cliente, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      ['Instalación solar residencial', 5900000, 15, '2026-11-10', 'San Martín 1145, Mendoza', 'PRO-SOL-001', idCliLaura]
    );
    const idProy2 = await insertar(
      `INSERT INTO Proyecto (tipo, costo, duracion, fecha, direccion, codigo, id_cliente, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      ['Instalación solar comercial', 9700000, 30, '2026-11-25', 'Av. San Martín 820, Mendoza', 'PRO-SOL-002', idCliRoberto]
    );
    const idProy3 = await insertar(
      `INSERT INTO Proyecto (tipo, costo, duracion, fecha, direccion, codigo, id_cliente, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      ['Ampliación fotovoltaica con baterías', 9750000, 20, '2026-12-02', 'Godoy Cruz 245, Mendoza', 'PRO-SOL-003', idCliValeria]
    );
    const idProy4 = await insertar(
      `INSERT INTO Proyecto (tipo, costo, duracion, fecha, direccion, codigo, id_cliente, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      ['Auditoría y eficiencia energética', 1200000, 10, '2026-12-10', 'Mitre 530, Maipú', 'PRO-EFI-004', idCliDiego]
    );

    const asignarEmpleado = (idProyecto, idEmpleado) => insertar(
      'INSERT INTO Empleado_Proyecto (id_proyecto, id_empleado) VALUES (?, ?)',
      [idProyecto, idEmpleado]
    );
    await asignarEmpleado(idProy1, idEmpLucas);
    await asignarEmpleado(idProy1, idEmpSofia);
    await asignarEmpleado(idProy2, idEmpLucas);
    await asignarEmpleado(idProy2, idEmpMartin);
    await asignarEmpleado(idProy3, idEmpSofia);
    await asignarEmpleado(idProy3, idEmpMartin);
    await asignarEmpleado(idProy4, idEmpSofia);

    const asignarProducto = (idProyecto, idProducto, cantidad) => insertar(
      'INSERT INTO Producto_Proyecto (id_proyecto, id_producto, cantidad) VALUES (?, ?, ?)',
      [idProyecto, idProducto, cantidad]
    );
    await asignarProducto(idProy1, idProdPanel550, 12);
    await asignarProducto(idProy1, idProdInvHibrido, 1);
    await asignarProducto(idProy1, idProdEstructCoplanar, 1);
    await asignarProducto(idProy2, idProdPanel600, 20);
    await asignarProducto(idProy2, idProdInvString, 1);
    await asignarProducto(idProy2, idProdEstructInclinada, 1);
    await asignarProducto(idProy3, idProdPanel550, 10);
    await asignarProducto(idProy3, idProdInvHibrido, 1);
    await asignarProducto(idProy3, idProdBateria5, 2);

    // Factura 1: parcialmente cobrada (total 5.900.000, pagado 4.500.000)
    const idFact1 = await insertar(
      `INSERT INTO Facturacion (id_proyecto, fecha, en_borrador)
       VALUES (?, ?, 0)`,
      [idProy1, '2026-11-15']
    );
    const itemFact1 = (descripcion, idProducto, cantidad, precioUnitario) => insertar(
      `INSERT INTO ItemFactura (id_facturacion, descripcion, id_producto, cantidad, precio_unitario)
       VALUES (?, ?, ?, ?, ?)`,
      [idFact1, descripcion, idProducto, cantidad, precioUnitario]
    );
    await itemFact1('Panel monocristalino 550 W', idProdPanel550, 12, 285000);
    await itemFact1('Inversor híbrido 5 kW', idProdInvHibrido, 1, 1250000);
    await itemFact1('Estructura de montaje coplanar', idProdEstructCoplanar, 1, 145000);
    await itemFact1('Mano de obra e instalación', null, 1, 700000);
    await itemFact1('Tablero y protecciones eléctricas', null, 1, 385000);

    await insertar(
      `INSERT INTO RegistroPagos (fecha, metodo_pago, monto_pago, estado, id_facturacion)
       VALUES (?, ?, ?, ?, ?)`,
      ['2026-11-20', 'Transferencia', 3000000, 'confirmado', idFact1]
    );
    await insertar(
      `INSERT INTO RegistroPagos (fecha, metodo_pago, monto_pago, estado, id_facturacion)
       VALUES (?, ?, ?, ?, ?)`,
      ['2026-12-05', 'Efectivo', 1500000, 'confirmado', idFact1]
    );

    // Factura 2: pagada por completo (total 9.700.000)
    const idFact2 = await insertar(
      `INSERT INTO Facturacion (id_proyecto, fecha, en_borrador)
       VALUES (?, ?, 0)`,
      [idProy2, '2026-12-01']
    );
    const itemFact2 = (descripcion, idProducto, cantidad, precioUnitario) => insertar(
      `INSERT INTO ItemFactura (id_facturacion, descripcion, id_producto, cantidad, precio_unitario)
       VALUES (?, ?, ?, ?, ?)`,
      [idFact2, descripcion, idProducto, cantidad, precioUnitario]
    );
    await itemFact2('Panel monocristalino 600 W', idProdPanel600, 20, 320000);
    await itemFact2('Inversor string 10 kW', idProdInvString, 1, 2100000);
    await itemFact2('Estructura para techo inclinado', idProdEstructInclinada, 1, 168000);
    await itemFact2('Mano de obra e instalación', null, 1, 1032000);

    await insertar(
      `INSERT INTO RegistroPagos (fecha, metodo_pago, monto_pago, estado, id_facturacion)
       VALUES (?, ?, ?, ?, ?)`,
      ['2026-12-10', 'Transferencia', 9700000, 'confirmado', idFact2]
    );

    // Simulación sobre el proyecto residencial (12 paneles de 550 W)
    const simulacionCantidad = 12;
    const simulacionPotencia = 550;
    const simulacionHorasSol = 5.5;
    const simulacionConsumo = 1200;
    const simulacionTarifa = 120;
    const produccionMensual = (simulacionCantidad * simulacionPotencia * simulacionHorasSol * 30) / 1000;
    const ahorroEstimado = Math.min(produccionMensual, simulacionConsumo) * simulacionTarifa;
    await insertar(
      `INSERT INTO Simulacion
       (id_proyecto, cantidad_paneles, potencia_panel_w, horas_sol_dia,
        consumo_previo_kwh, tarifa_kwh, produccion_mensual_kwh, ahorro_estimado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idProy1,
        simulacionCantidad,
        simulacionPotencia,
        simulacionHorasSol,
        simulacionConsumo,
        simulacionTarifa,
        produccionMensual,
        ahorroEstimado
      ]
    );

    await dbRun(database, 'COMMIT');
    console.log('Datos iniciales de ejemplo cargados.');
  } catch (error) {
    await dbRun(database, 'ROLLBACK').catch(() => {});
    throw error;
  }
}

// Migración idempotente: agrega Cliente.activo a bases creadas antes de
// implementar la baja por desactivación. No borra ni reinicia nada.
function migrarClienteActivo(database) {
  return new Promise((resolve, reject) => {
    database.all('PRAGMA table_info(Cliente)', (err, columnas) => {
      if (err) {
        reject(err);
        return;
      }

      const yaExiste = (columnas || []).some((columna) => columna.name === 'activo');
      if (yaExiste) {
        resolve();
        return;
      }

      database.run(
        'ALTER TABLE Cliente ADD COLUMN activo INTEGER NOT NULL DEFAULT 1',
        (alterErr) => {
          if (alterErr) {
            reject(alterErr);
            return;
          }
          console.log('Migración aplicada: columna Cliente.activo agregada.');
          resolve();
        }
      );
    });
  });
}

// Migración idempotente: agrega Proyecto.activo a bases creadas antes de
// implementar la baja lógica de proyectos. Los proyectos existentes quedan
// activos. No borra ni reinicia nada.
function migrarProyectoActivo(database) {
  return new Promise((resolve, reject) => {
    database.all('PRAGMA table_info(Proyecto)', (err, columnas) => {
      if (err) {
        reject(err);
        return;
      }

      const yaExiste = (columnas || []).some((columna) => columna.name === 'activo');
      if (yaExiste) {
        resolve();
        return;
      }

      database.run(
        'ALTER TABLE Proyecto ADD COLUMN activo INTEGER NOT NULL DEFAULT 1',
        (alterErr) => {
          if (alterErr) {
            reject(alterErr);
            return;
          }
          console.log('Migración aplicada: columna Proyecto.activo agregada.');
          resolve();
        }
      );
    });
  });
}

// Migración idempotente: agrega Producto.activo a bases creadas antes de
// implementar la baja lógica de productos. Los productos existentes quedan
// activos. No borra ni reinicia nada.
function migrarProductoActivo(database) {
  return new Promise((resolve, reject) => {
    database.all('PRAGMA table_info(Producto)', (err, columnas) => {
      if (err) {
        reject(err);
        return;
      }

      const yaExiste = (columnas || []).some((columna) => columna.name === 'activo');
      if (yaExiste) {
        resolve();
        return;
      }

      database.run(
        'ALTER TABLE Producto ADD COLUMN activo INTEGER NOT NULL DEFAULT 1',
        (alterErr) => {
          if (alterErr) {
            reject(alterErr);
            return;
          }
          console.log('Migración aplicada: columna Producto.activo agregada.');
          resolve();
        }
      );
    });
  });
}

// Migración idempotente: el índice único de Producto debe aplicar solo a los
// activos, para poder crear un producto con el mismo nombre + tipo + proveedor
// de uno eliminado. Solo recrea el índice; no toca ninguna fila.
function migrarIndiceProductoActivo(database) {
  return new Promise((resolve, reject) => {
    database.get(
      "SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'ux_producto_nombre_tipo_proveedor'",
      (err, fila) => {
        if (err) {
          reject(err);
          return;
        }

        const sql = String((fila && fila.sql) || '');
        const esParcial = /where\s+activo\s*=\s*1/i.test(sql);
        if (fila && esParcial) {
          resolve();
          return;
        }

        database.run('BEGIN TRANSACTION', (beginErr) => {
          if (beginErr) {
            reject(beginErr);
            return;
          }

          database.run('DROP INDEX IF EXISTS ux_producto_nombre_tipo_proveedor', (dropErr) => {
            if (dropErr) {
              database.run('ROLLBACK', () => reject(dropErr));
              return;
            }

            database.run(
              `CREATE UNIQUE INDEX ux_producto_nombre_tipo_proveedor
               ON Producto (LOWER(TRIM(nombre)), id_tipo, id_proveedor)
               WHERE activo = 1`,
              (indexErr) => {
                if (indexErr) {
                  database.run('ROLLBACK', () => reject(indexErr));
                  return;
                }

                database.run('COMMIT', (commitErr) => {
                  if (commitErr) {
                    reject(commitErr);
                    return;
                  }
                  console.log('Migración aplicada: índice único de Producto limitado a activos.');
                  resolve();
                });
              }
            );
          });
        });
      }
    );
  });
}

// Migración idempotente: agrega Proveedor.activo a bases creadas antes de
// implementar la baja por desactivación. Los proveedores existentes quedan
// activos. No borra ni reinicia nada.
function migrarProveedorActivo(database) {
  return new Promise((resolve, reject) => {
    database.all('PRAGMA table_info(Proveedor)', (err, columnas) => {
      if (err) {
        reject(err);
        return;
      }

      const yaExiste = (columnas || []).some((columna) => columna.name === 'activo');
      if (yaExiste) {
        resolve();
        return;
      }

      database.run(
        'ALTER TABLE Proveedor ADD COLUMN activo INTEGER NOT NULL DEFAULT 1',
        (alterErr) => {
          if (alterErr) {
            reject(alterErr);
            return;
          }
          console.log('Migración aplicada: columna Proveedor.activo agregada.');
          resolve();
        }
      );
    });
  });
}

// Migración idempotente: agrega Facturacion.en_borrador a bases creadas antes
// del flujo de borradores. Las facturas existentes quedan activas
// (en_borrador = 0). Si la base viene de la versión con Facturacion.bloqueada,
// se conserva el estado pasando esas facturas a borrador.
function migrarFacturacionEnBorrador(database) {
  return new Promise((resolve, reject) => {
    database.all('PRAGMA table_info(Facturacion)', (err, columnas) => {
      if (err) {
        reject(err);
        return;
      }

      const nombres = (columnas || []).map((columna) => columna.name);
      if (nombres.includes('en_borrador')) {
        resolve();
        return;
      }

      const teniaBloqueada = nombres.includes('bloqueada');
      database.run(
        'ALTER TABLE Facturacion ADD COLUMN en_borrador INTEGER NOT NULL DEFAULT 0 CHECK (en_borrador IN (0, 1))',
        (alterErr) => {
          if (alterErr) {
            reject(alterErr);
            return;
          }

          const finalizar = () => {
            console.log('Migración aplicada: columna Facturacion.en_borrador agregada.');
            resolve();
          };

          if (!teniaBloqueada) {
            finalizar();
            return;
          }

          database.run(
            'UPDATE Facturacion SET en_borrador = CASE WHEN bloqueada = 1 THEN 1 ELSE 0 END',
            (updateErr) => {
              if (updateErr) {
                reject(updateErr);
                return;
              }
              finalizar();
            }
          );
        }
      );
    });
  });
}

function getDbOrThrow() {
  if (!db) throw new Error('Base de datos no inicializada. Llama a initDatabase(app) desde el proceso main antes de usar las consultas.');
  return db;
}

// ======================================
// ===  FUNCIONES DE USUARIOS  ========
// ======================================

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const ROLES_VALIDOS = ["administrador", "empleado"];
const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\- ]{1,50}$/;

function normalizarEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validarEmail(email) {
  const normalizado = normalizarEmail(email);
  if (normalizado.length > 254 || !EMAIL_REGEX.test(normalizado)) {
    throw new Error("Ingresá un correo electrónico válido.");
  }
  return normalizado;
}

function validarPassword(password) {
  const valor = typeof password === "string" ? password : "";
  if (valor.length < 6 || valor.length > 64 || !/\S/.test(valor)) {
    throw new Error("La contraseña debe tener entre 6 y 64 caracteres.");
  }
  return valor;
}

function validarRol(rol) {
  if (!ROLES_VALIDOS.includes(rol)) {
    throw new Error("Seleccioná un rol válido.");
  }
  return rol;
}

function validarDatosEmpleado(datos) {
  const nombre = String(datos.nombre || "").trim();
  const apellido = String(datos.apellido || "").trim();
  const direccion = String(datos.direccion || "").trim();
  const codigo_postal = String(datos.codigo_postal || "").trim();

  if (!REGEX_NOMBRE.test(nombre)) {
    throw new Error("Ingresá un nombre válido (1 a 50 letras).");
  }
  if (!REGEX_NOMBRE.test(apellido)) {
    throw new Error("Ingresá un apellido válido (1 a 50 letras).");
  }
  if (direccion.length < 3 || direccion.length > 100) {
    throw new Error("Ingresá una dirección válida (mínimo 3 caracteres).");
  }
  if (!/^[A-Za-z0-9]{4,10}$/.test(codigo_postal)) {
    throw new Error("Ingresá un código postal válido (4 a 10 letras o números).");
  }

  return { nombre, apellido, direccion, codigo_postal };
}

export const createUsuario = (usuario) => {
  return new Promise(async (resolve, reject) => {
    let datos;
    let empleado = null;

    try {
      const email = validarEmail(usuario?.email);
      const rol = validarRol(usuario?.rol);
      const password = validarPassword(usuario?.password);

      datos = { ...usuario, email, rol, password };

      if (rol === "empleado") {
        empleado = validarDatosEmpleado(usuario);
      }
    } catch (err) {
      return reject(err);
    }

    const database = getDbOrThrow();

    let hash;
    try {
      hash = await bcrypt.hash(datos.password, SALT_ROUNDS);
    } catch (err) {
      return reject(err);
    }

    database.serialize(() => {
      database.run("BEGIN TRANSACTION");

      database.run(
        "INSERT INTO Usuarios (email, password_hash, rol) VALUES (?, ?, ?)",
        [datos.email, hash, datos.rol],
        function (err) {
          if (err) {
            database.run("ROLLBACK");
            if (/UNIQUE constraint failed: Usuarios\.email/i.test(err.message || "")) {
              return reject(new Error("Ya existe un usuario con este email."));
            }
            return reject(err);
          }

          const idUsuario = this.lastID;

          // Si es administrador termina acá
          if (datos.rol === "administrador") {
            database.run("COMMIT");
            return resolve({
              id_usuario: idUsuario,
              email: datos.email,
              rol: datos.rol
            });
          }

          // Si es empleado crea también la ficha del empleado
          database.run(
            `INSERT INTO Empleado
            (id_usuario, nombre, apellido, direccion, codigo_postal)
            VALUES (?, ?, ?, ?, ?)`,
            [
              idUsuario,
              empleado.nombre,
              empleado.apellido,
              empleado.direccion,
              empleado.codigo_postal
            ],
            function (err) {
              if (err) {
                database.run("ROLLBACK");
                return reject(err);
              }

              const idEmpleado = this.lastID;
              const especialidades = Array.isArray(usuario.especialidades)
                ? usuario.especialidades
                    .map(Number)
                    .filter((idEsp) => Number.isInteger(idEsp) && idEsp > 0)
                : [];

              if (especialidades.length === 0) {
                database.run("COMMIT");
                return resolve({
                  id_usuario: idUsuario,
                  id_empleado: idEmpleado
                });
              }

              const stmt = database.prepare(
                `INSERT INTO Empleado_Especialidad
                (id_empleado,id_especialidad)
                VALUES (?,?)`
              );

              let pendientes = especialidades.length;
              let huboError = false;

              especialidades.forEach((idEsp) => {
                stmt.run(idEmpleado, idEsp, (err) => {
                  if (err && !huboError) {
                    huboError = true;
                    database.run("ROLLBACK");
                    return reject(err);
                  }

                  pendientes--;

                  if (pendientes === 0 && !huboError) {
                    stmt.finalize();
                    database.run("COMMIT");
                    resolve({
                      id_usuario: idUsuario,
                      id_empleado: idEmpleado
                    });
                  }
                });
              });
            }
          );
        }
      );
    });
  });
};

// Verifica usuario y contraseña. Devuelve el usuario (sin el hash)
// si es válido, o null si el usuario no existe o la contraseña
// no coincide.
export const loginUsuario = (email, password) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get(
      'SELECT * FROM Usuarios WHERE lower(email) = ? AND activo = 1',
      [normalizarEmail(email)],
      (err, row) => {
        if (err) return reject(err);
        if (!row) return resolve(null);
        bcrypt.compare(password, row.password_hash, (err, match) => {
          if (err) return reject(err);
          if (!match) return resolve(null);
          const { password_hash, ...usuarioSinPassword } = row;
          resolve(usuarioSinPassword);
        });
      }
    );
  });
};

export const getUsuarios = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      'SELECT id_usuario, email, rol, activo, fecha_creacion FROM Usuarios',
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};

// data puede incluir: email, rol, activo, password (opcional).
// Si viene password, se re-hashea. Si no viene, no se toca el hash actual.
export const updateUsuario = (id, data) => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = getDbOrThrow();
      const campos = { ...(data || {}) };

      if (campos.email !== undefined) {
        campos.email = validarEmail(campos.email);
      }

      if (campos.rol !== undefined) {
        campos.rol = validarRol(campos.rol);
      }

      if (campos.password) {
        campos.password_hash = await bcrypt.hash(validarPassword(campos.password), SALT_ROUNDS);
        delete campos.password;
      } else {
        delete campos.password;
      }

      if (Object.keys(campos).length === 0) {
        return resolve({ changes: 0 });
      }

      const fields = Object.keys(campos).map((key) => `${key} = ?`).join(', ');
      const values = Object.values(campos);
      database.run(
        `UPDATE Usuarios SET ${fields} WHERE id_usuario = ?`,
        [...values, id],
        function (err) {
          if (err) {
            if (/UNIQUE constraint failed: Usuarios\.email/i.test(err.message || "")) {
              return reject(new Error("Ya existe un usuario con este email."));
            }
            return reject(err);
          }
          resolve({ changes: this.changes });
        }
      );
    } catch (err) {
      reject(err);
    }
  });
};

// Baja lógica en lugar de DELETE, para no perder trazabilidad
// de quién creó/modificó registros históricos (facturas, proyectos, etc.)
export const eliminarUsuario = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run(
      'UPDATE Usuarios SET activo = 0 WHERE id_usuario = ?',
      id,
      function (err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      }
    );
  });
};

// ======================================
// ===  FUNCIONES DE CLIENTES  ========
// ======================================

export const getClientes = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all("SELECT * FROM Cliente", (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
};

export const createCliente = (cliente) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    const stmt = database.prepare('INSERT INTO Cliente (nombre, apellido, documento, email, telefono, direccion, codigo_postal) VALUES (?, ?, ?, ?, ?, ?, ?)');
    stmt.run(cliente.nombre, cliente.apellido, cliente.documento, cliente.email, cliente.telefono, cliente.direccion, cliente.codigo_postal || null, function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ ...cliente, id_cliente: this.lastID });
      }
    });
  });
};

export const getClienteById = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get('SELECT * FROM Cliente WHERE id_cliente = ?', [id], (err, row) => {
      if (err) {
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
};

export const updateCliente = (id, data) => {
  return new Promise((resolve, reject) => {
    const fields = Object.keys(data).map(key => `${key} = ?`).join(', ');
    const values = Object.values(data);
    const database = getDbOrThrow();
    database.run(`UPDATE Cliente SET ${fields} WHERE id_cliente = ?`, [...values, id], function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ changes: this.changes });
      }
    });
  });
};

// Cuenta las dependencias de un cliente para mostrar el impacto de
// desactivarlo. Un proyecto se considera dependencia siempre: el modelo
// actual no distingue proyectos activos de finalizados. Las facturas se
// cuentan por su id_cliente cuando la columna existe (esquemas viejos) o
// por el proyecto asociado (esquema 3FN sin id_cliente).
export const getClienteDependencias = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all('PRAGMA table_info(Facturacion)', (pragmaErr, columnas) => {
      if (pragmaErr) {
        reject(pragmaErr);
        return;
      }

      const facturaTieneCliente = (columnas || []).some((c) => c.name === 'id_cliente');
      const consultaFacturas = facturaTieneCliente
        ? `SELECT COUNT(DISTINCT F.id_facturacion)
             FROM Facturacion F
             LEFT JOIN Proyecto P ON F.id_proyecto = P.id_proyecto
            WHERE F.id_cliente = ? OR P.id_cliente = ?`
        : `SELECT COUNT(*)
             FROM Facturacion F
             INNER JOIN Proyecto P ON F.id_proyecto = P.id_proyecto
            WHERE P.id_cliente = ?`;

      const params = facturaTieneCliente ? [id, id, id] : [id, id];

      database.get(
        `SELECT
           (SELECT COUNT(*) FROM Proyecto WHERE id_cliente = ?) AS proyectos,
           (${consultaFacturas}) AS facturas`,
        params,
        (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve({
              proyectos: row?.proyectos || 0,
              facturas: row?.facturas || 0
            });
          }
        }
      );
    });
  });
};

// Baja lógica: el cliente deja de listarse y de ofrecerse para proyectos
// nuevos, pero conserva historial y relaciones.
export const setClienteActivo = (id, activo) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run(
      'UPDATE Cliente SET activo = ? WHERE id_cliente = ?',
      [activo ? 1 : 0, id],
      function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ changes: this.changes });
        }
      }
    );
  });
};

// ======================================
// ===  FUNCIONES DE PROVEEDORES  ========
// ======================================

// Conteo de productos por proveedor: incluye los dados de baja lógica porque
// son justamente los que necesitan conservar la trazabilidad del proveedor.
const SELECT_PROVEEDOR_CON_PRODUCTOS = `
  SELECT
    Pr.*,
    (SELECT COUNT(*) FROM Producto P WHERE P.id_proveedor = Pr.id_proveedor) AS productos_count
  FROM Proveedor Pr`;

export const getProveedores = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(SELECT_PROVEEDOR_CON_PRODUCTOS, (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
};

export const guardarProveedor = (proveedor) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    const stmt = database.prepare('INSERT INTO Proveedor (nombre, email, telefono, direccion, codigo_postal) VALUES (?, ?, ?, ?, ?)');
    stmt.run(proveedor.nombre, proveedor.email, proveedor.telefono, proveedor.direccion, proveedor.codigo_postal, function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ ...proveedor, id_proveedor: this.lastID });
      }
    });
  });
};

export const getProveedorById = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get(`${SELECT_PROVEEDOR_CON_PRODUCTOS} WHERE Pr.id_proveedor = ?`, [id], (err, row) => {
      if (err) {
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
};

const CAMPOS_PROVEEDOR = ['nombre', 'email', 'telefono', 'direccion', 'codigo_postal'];
const CAMPOS_PRODUCTO = ['nombre', 'precio', 'stock', 'umbral_minimo', 'id_proveedor', 'id_tipo', 'potencia_w'];

// Arma "campo = ?" solo con columnas permitidas: los nombres de columna
// nunca salen directamente de lo que manda el cliente.
const armarSet = (data, permitidos) => {
  const claves = Object.keys(data || {}).filter((k) => permitidos.includes(k));
  if (claves.length === 0) throw new Error('No hay campos válidos para actualizar');
  return { fields: claves.map((k) => `${k} = ?`).join(', '), values: claves.map((k) => data[k]) };
};

export const updateProveedor = (id, data) => {
  return new Promise((resolve, reject) => {
    let set;
    try { set = armarSet(data, CAMPOS_PROVEEDOR); } catch (e) { return reject(e); }
    const database = getDbOrThrow();
    database.run(`UPDATE Proveedor SET ${set.fields} WHERE id_proveedor = ?`, [...set.values, id], function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ changes: this.changes });
      }
    });
  });
};

// Baja lógica: el proveedor deja de listarse y de ofrecerse para productos
// nuevos, pero conserva sus datos y las referencias de los productos que ya
// lo tenían (trazabilidad). Se puede reactivar cuando se quiera.
export const setProveedorActivo = (id, activo) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run(
      'UPDATE Proveedor SET activo = ? WHERE id_proveedor = ?',
      [activo ? 1 : 0, id],
      function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ changes: this.changes });
        }
      }
    );
  });
};

// ======================================
// ===  FUNCIONES DE INVENTARIO  ========
// ======================================

// Lista inventario por estado. activo = 1 son los vigentes; activo = 0 los
// que están en el apartado de eliminados y se pueden restaurar.
const listarProductos = (activo) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      `SELECT
      P.*,
      TP.nombre AS tipo,
          Pr.nombre AS proveedor_nombre
      FROM Producto P
      JOIN TipoProducto TP
          ON P.id_tipo = TP.id_tipo
      LEFT JOIN Proveedor Pr
          ON P.id_proveedor = Pr.id_proveedor
      WHERE P.activo = ?`,
      [activo],
       (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
};

export const getInventario = () => listarProductos(1);

export const getProductosEliminados = () => listarProductos(0);

const errorProducto = (err) =>
  /UNIQUE constraint failed/i.test(err.message)
    ? new Error('Ya existe un producto con el mismo nombre, tipo y proveedor.')
    : err;

export const guardarProducto = (producto) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    const stmt = database.prepare('INSERT INTO Producto (nombre, id_tipo, potencia_w, precio, stock, id_proveedor, umbral_minimo) VALUES (?, ?, ?, ?, ?, ?, ? )');
    stmt.run(
      producto.nombre,
      producto.id_tipo,
      producto.potencia_w || null,
      producto.precio,
      producto.stock,
      producto.id_proveedor,
      producto.umbral_minimo || 0,
      function(err) {
        if (err) {
          reject(errorProducto(err));
        } else {
          resolve({ ...producto, id_producto: this.lastID });
        }
      }
    );
  });
};

export const getProductoById = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get(
      `SELECT P.*, TP.nombre AS tipo, Pr.nombre AS proveedor_nombre
       FROM Producto P
       JOIN TipoProducto TP ON P.id_tipo = TP.id_tipo
       LEFT JOIN Proveedor Pr ON P.id_proveedor = Pr.id_proveedor
       WHERE P.id_producto = ?`,
      [id],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      }
    );
  });
};

export const getTiposProducto = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all("SELECT * FROM TipoProducto", (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

export const updateProducto = (id, data) => {
  return new Promise((resolve, reject) => {
    let set;
    try { set = armarSet(data, CAMPOS_PRODUCTO); } catch (e) { return reject(e); }
    const database = getDbOrThrow();
    database.run(`UPDATE Producto SET ${set.fields} WHERE id_producto = ?`, [...set.values, id], function(err) {
      if (err) {
        reject(errorProducto(err));
      } else {
        resolve({ changes: this.changes });
      }
    });
  });
};

// Baja lógica: el producto pasa a Eliminados conservando su id, su stock,
// sus asignaciones a proyectos y las referencias de ItemFactura.
export const eliminarProducto = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run('UPDATE Producto SET activo = 0 WHERE id_producto = ?', id, function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ changes: this.changes });
      }
    });
  });
};

// Restaura la misma fila (mismo id_producto). Si ya hay un producto activo
// con el mismo nombre + tipo + proveedor, el índice parcial lo rechaza y se
// devuelve el mensaje amigable de duplicado.
export const reactivarProducto = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run('UPDATE Producto SET activo = 1 WHERE id_producto = ? AND activo = 0', id, function(err) {
      if (err) {
        reject(errorProducto(err));
      } else {
        resolve({ changes: this.changes });
      }
    });
  });
};

// ======================================
// ===  FUNCIONES DE PROYECTOS  ========
// ======================================


const asignarEmpleadosAProyecto = (database, idProyecto, empleados = []) => {
  return new Promise((resolve, reject) => {
    database.run('DELETE FROM Empleado_Proyecto WHERE id_proyecto = ?', idProyecto, (err) => {
      if (err) return reject(err);
      if (!empleados || empleados.length === 0) return resolve();
 
      const stmt = database.prepare(
        'INSERT INTO Empleado_Proyecto (id_proyecto, id_empleado) VALUES (?, ?)'
      );
      let pendientes = empleados.length;
      let huboError = false;
 
      empleados.forEach((idEmpleado) => {
        stmt.run(idProyecto, idEmpleado, (err) => {
          if (err && !huboError) {
            huboError = true;
            return reject(err);
          }
          pendientes -= 1;
          if (pendientes === 0 && !huboError) resolve();
        });
      });
    });
  });
};

export const guardarProyecto = (proyecto) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();

    const stmt = database.prepare(
      `INSERT INTO Proyecto
      (tipo, costo, duracion, fecha, direccion, codigo, id_cliente)
      VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    stmt.run(
      proyecto.tipo,
      proyecto.costo,
      proyecto.duracion,
      proyecto.fecha,
      proyecto.direccion,
      proyecto.codigo,
      proyecto.id_cliente || null,
      async function (err) {
        if (err) return reject(err);

        const idProyecto = this.lastID;

        try {
          await asignarEmpleadosAProyecto(
            database,
            idProyecto,
            proyecto.empleados
          );

          resolve({
            ...proyecto,
            id_proyecto: idProyecto
          });
        } catch (e) {
          reject(e);
        }
      }
    );
  });
};

// Listado compartido por activos y eliminados: la baja es lógica, así que el
// proyecto conserva empleados, productos e historial.
const listarProyectos = (activo) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      `SELECT P.*, C.nombre AS cliente_nombre, C.apellido AS cliente_apellido,
              GROUP_CONCAT(E.nombre || ' ' || E.apellido, ', ') AS empleados_nombres
       FROM Proyecto P
       LEFT JOIN Cliente C ON P.id_cliente = C.id_cliente
       LEFT JOIN Empleado_Proyecto EP ON P.id_proyecto = EP.id_proyecto
       LEFT JOIN Empleado E ON EP.id_empleado = E.id_empleado
       WHERE P.activo = ?
       GROUP BY P.id_proyecto`,
      [activo ? 1 : 0],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};

export const getProyectos = () => listarProyectos(1);

export const getProyectosEliminados = () => listarProyectos(0);

export const getProyectoById = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get(
      `SELECT P.*, C.nombre AS cliente_nombre, C.apellido AS cliente_apellido
       FROM Proyecto P
       LEFT JOIN Cliente C ON P.id_cliente = C.id_cliente
       WHERE P.id_proyecto = ?`,
      [id],
      (err, proyecto) => {
        if (err) return reject(err);
        if (!proyecto) return resolve(null);
 
        database.all(
          `SELECT E.id_empleado, E.nombre, E.apellido
           FROM Empleado_Proyecto EP
           JOIN Empleado E ON EP.id_empleado = E.id_empleado
           WHERE EP.id_proyecto = ?`,
          [id],
          (err, empleados) => {
            if (err) return reject(err);
            resolve({ ...proyecto, empleados });
          }
        );
      }
    );
  });
};

export const updateProyecto = (id, data) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    const { empleados, ...camposProyecto } = data;
 
    const aplicarDatosBasicos = () => {
      return new Promise((res, rej) => {
        if (Object.keys(camposProyecto).length === 0) return res();
        const fields = Object.keys(camposProyecto).map((key) => `${key} = ?`).join(', ');
        const values = Object.values(camposProyecto);
        database.run(
          `UPDATE Proyecto SET ${fields} WHERE id_proyecto = ?`,
          [...values, id],
          (err) => (err ? rej(err) : res())
        );
      });
    };
 
    const aplicarEmpleados = () => {
      if (empleados === undefined) return Promise.resolve(); // no vino el campo, no tocar
      return asignarEmpleadosAProyecto(database, id, empleados);
    };
 
    aplicarDatosBasicos()
      .then(aplicarEmpleados)
      .then(() => resolve({ changes: 1 }))
      .catch(reject);
  });
};

// Baja lógica: el proyecto deja de listarse y de ofrecerse para facturación y
// simulación, pero conserva sus empleados, productos asignados e historial.
// Antes se borraba físicamente y se devolvían los productos al stock.
export const setProyectoActivo = (id, activo) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run(
      'UPDATE Proyecto SET activo = ? WHERE id_proyecto = ?',
      [activo ? 1 : 0, id],
      function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ changes: this.changes });
        }
      }
    );
  });
};

export const eliminarProyecto = (id) => setProyectoActivo(id, 0);

export const reactivarProyecto = (id) => setProyectoActivo(id, 1);

// ======================================
// ===  PRODUCTOS ASIGNADOS A PROYECTO  =
// ======================================

// Helpers para trabajar con promesas sobre la conexión compartida.
const dbRun = (database, sql, params = []) =>
  new Promise((resolve, reject) => {
    database.run(sql, params, function (err) {
      if (err) reject(err); else resolve({ changes: this.changes, lastID: this.lastID });
    });
  });
const dbGet = (database, sql, params = []) =>
  new Promise((resolve, reject) => {
    database.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });

// Cola: las operaciones de stock se ejecutan de a una, así dos transacciones
// nunca se pisan sobre la misma conexión.
let colaStock = Promise.resolve();
const enCola = (tarea) => {
  const resultado = colaStock.then(tarea, tarea);
  colaStock = resultado.catch(() => {});
  return resultado;
};

// Asigna un producto a un proyecto con una cantidad y descuenta del stock
// solo la diferencia respecto a la cantidad previamente asignada (upsert).
// Rechaza si no hay stock suficiente. El resultado solo se informa cuando
// el COMMIT terminó bien.
export const asignarProductoProyecto = (id_proyecto, id_producto, cantidad) =>
  enCola(async () => {
    const database = getDbOrThrow();
    const cant = Number(cantidad);
    if (!Number.isInteger(cant) || cant <= 0) {
      throw new Error('La cantidad debe ser un número entero mayor a 0');
    }

    await dbRun(database, 'BEGIN TRANSACTION');
    try {
      const fila = await dbGet(
        database,
        'SELECT cantidad FROM Producto_Proyecto WHERE id_proyecto = ? AND id_producto = ?',
        [id_proyecto, id_producto]
      );
      const diferencia = cant - (fila ? fila.cantidad : 0); // lo que hay que descontar

      const prod = await dbGet(database, 'SELECT stock, activo FROM Producto WHERE id_producto = ?', [id_producto]);
      if (!prod) throw new Error('Producto inexistente');
      if (Number(prod.activo) === 0) throw new Error('El producto está eliminado y no se puede asignar.');
      if (diferencia > prod.stock) throw new Error('Stock insuficiente');

      await dbRun(
        database,
        `INSERT INTO Producto_Proyecto (id_proyecto, id_producto, cantidad)
         VALUES (?, ?, ?)
         ON CONFLICT(id_proyecto, id_producto) DO UPDATE SET cantidad = excluded.cantidad`,
        [id_proyecto, id_producto, cant]
      );
      await dbRun(database, 'UPDATE Producto SET stock = stock - ? WHERE id_producto = ?', [diferencia, id_producto]);
      await dbRun(database, 'COMMIT');
      return { changes: 1 };
    } catch (e) {
      await dbRun(database, 'ROLLBACK').catch(() => {});
      throw e;
    }
  });

export const getProductosDeProyecto = (id_proyecto) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      `SELECT
          PP.id_proyecto,
          PP.id_producto,
          PP.cantidad,
          P.nombre,
          TP.nombre AS tipo,
          P.potencia_w
       FROM Producto_Proyecto PP
       INNER JOIN Producto P
           ON PP.id_producto = P.id_producto
       INNER JOIN TipoProducto TP
           ON P.id_tipo = TP.id_tipo
       WHERE PP.id_proyecto = ?`,
      [id_proyecto],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};

// Quita un producto de un proyecto y devuelve al stock la cantidad que
// tenía asignada.
export const quitarProductoProyecto = (id_proyecto, id_producto) =>
  enCola(async () => {
    const database = getDbOrThrow();
    await dbRun(database, 'BEGIN TRANSACTION');
    try {
      const fila = await dbGet(
        database,
        'SELECT cantidad FROM Producto_Proyecto WHERE id_proyecto = ? AND id_producto = ?',
        [id_proyecto, id_producto]
      );
      if (!fila) {
        await dbRun(database, 'ROLLBACK');
        return { changes: 0 }; // no había nada asignado
      }
      await dbRun(database, 'DELETE FROM Producto_Proyecto WHERE id_proyecto = ? AND id_producto = ?', [id_proyecto, id_producto]);
      await dbRun(database, 'UPDATE Producto SET stock = stock + ? WHERE id_producto = ?', [fila.cantidad, id_producto]);
      await dbRun(database, 'COMMIT');
      return { changes: 1 };
    } catch (e) {
      await dbRun(database, 'ROLLBACK').catch(() => {});
      throw e;
    }
  });

// Agrega la cantidad total de paneles y la potencia PONDERADA (por si el
// proyecto mezcla paneles de distinta potencia) de un proyecto, leyendo
// directamente de Producto_Proyecto + Producto. Esto es lo que va a usar
// crearSimulacion en vez de recibir esos números a mano.
export const getPanelesDeProyecto = (id_proyecto) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get(
      `SELECT
          COALESCE(SUM(PP.cantidad), 0) AS cantidad_paneles,
          CASE WHEN SUM(PP.cantidad) > 0
               THEN SUM(PP.cantidad * P.potencia_w) * 1.0 / SUM(PP.cantidad)
               ELSE 0
          END AS potencia_panel_w
       FROM Producto_Proyecto PP
       INNER JOIN Producto P ON PP.id_producto = P.id_producto
       WHERE PP.id_proyecto = ? AND P.id_tipo = 1 AND P.activo = 1`,
      [id_proyecto],
      (err, row) => {
        if (err) reject(err);
        else resolve(row); // { cantidad_paneles, potencia_panel_w }
      }
    );
  });
};
 
// ======================================
// ===  FUNCIONES DE ESPECIALIDADES  ===
// ======================================
 
export const getEspecialidades = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all("SELECT * FROM Especialidad", (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};
 
export const crearEspecialidad = (especialidad) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    const stmt = database.prepare(
      'INSERT INTO Especialidad (titulo, matricula) VALUES (?, ?)'
    );
    stmt.run(especialidad.titulo, especialidad.matricula || null, function (err) {
      if (err) reject(err);
      else resolve({ ...especialidad, id_especialidad: this.lastID });
    });
  });
};
 
export const eliminarEspecialidad = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    // ON DELETE CASCADE en Empleado_Especialidad se encarga de limpiar
    // las asignaciones a empleados automáticamente.
    database.run('DELETE FROM Especialidad WHERE id_especialidad = ?', id, function (err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
};
 
// ======================================
// ===  FUNCIONES DE EMPLEADOS  ========
// ======================================
 
export const getEmpleados = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    // GROUP_CONCAT arma una lista de especialidades por empleado en
    // una sola consulta, en vez de hacer N+1 queries.
    // JOIN con Usuarios + filtro activo=1 para no listar empleados dados de baja.
    database.all(
      `SELECT E.*, U.email AS email, GROUP_CONCAT(Es.titulo, ', ') AS especialidades
       FROM Empleado E
       INNER JOIN Usuarios U ON E.id_usuario = U.id_usuario
       LEFT JOIN Empleado_Especialidad EE ON E.id_empleado = EE.id_empleado
       LEFT JOIN Especialidad Es ON EE.id_especialidad = Es.id_especialidad
       WHERE U.activo = 1
       GROUP BY E.id_empleado`,
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};
 
export const getEmpleadoById = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get('SELECT * FROM Empleado WHERE id_empleado = ?', [id], (err, empleado) => {
      if (err) return reject(err);
      if (!empleado) return resolve(null);
 
      database.all(
        `SELECT Es.id_especialidad, Es.titulo
         FROM Empleado_Especialidad EE
         JOIN Especialidad Es ON EE.id_especialidad = Es.id_especialidad
         WHERE EE.id_empleado = ?`,
        [id],
        (err, especialidades) => {
          if (err) return reject(err);
          resolve({ ...empleado, especialidades });
        }
      );
    });
  });
};
 
 
export const updateEmpleado = (id, data) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    const { especialidades, ...camposEmpleado } = data;
    const hayCampos = Object.keys(camposEmpleado).length > 0;

    const aplicarDatosBasicos = () => {
      return new Promise((res, rej) => {
        if (!hayCampos) return res(null);
        const fields = Object.keys(camposEmpleado).map((key) => `${key} = ?`).join(', ');
        const values = Object.values(camposEmpleado);
        database.run(
          `UPDATE Empleado SET ${fields} WHERE id_empleado = ?`,
          [...values, id],
          function (err) {
            if (err) return rej(err);
            res(this.changes);
          }
        );
      });
    };
 
    const aplicarEspecialidades = () => {
      return new Promise((res, rej) => {
        if (!especialidades) return res(); // no vino el campo, no tocar relaciones
        database.run('DELETE FROM Empleado_Especialidad WHERE id_empleado = ?', id, (err) => {
          if (err) return rej(err);
          if (especialidades.length === 0) return res();
 
          const stmtRel = database.prepare(
            'INSERT INTO Empleado_Especialidad (id_empleado, id_especialidad) VALUES (?, ?)'
          );
          let pendientes = especialidades.length;
          especialidades.forEach((idEsp) => {
            stmtRel.run(id, idEsp, (err) => {
              if (err) return rej(err);
              pendientes -= 1;
              if (pendientes === 0) res();
            });
          });
        });
      });
    };
 
    aplicarDatosBasicos()
      .then((changes) => {
        // Si se intentó actualizar datos y el empleado no existe,
        // no tocamos las especialidades (evita relaciones huérfanas).
        if (hayCampos && changes === 0) {
          return { changes: 0 };
        }
        return aplicarEspecialidades().then(() => ({ changes: 1 }));
      })
      .then(resolve)
      .catch(reject);
  });
};

export const eliminarEmpleado = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();

    database.get(
      "SELECT id_usuario FROM Empleado WHERE id_empleado = ?",
      [id],
      (err, empleado) => {
        if (err) return reject(err);
        if (!empleado) return reject(new Error("Empleado inexistente"));

        // Baja lógica (igual que eliminarUsuario), no DELETE físico:
        // preserva la trazabilidad si el empleado está vinculado a
        // proyectos o facturas históricas.
        database.run(
          "UPDATE Usuarios SET activo = 0 WHERE id_usuario = ?",
          [empleado.id_usuario],
          function (err) {
            if (err) return reject(err);
            resolve({ changes: this.changes });
          }
        );
      }
    );
  });
};
// ======================================
// ===  FUNCIONES DE FACTURACION  ========
// ======================================

const dbAll = (database, sql, params = []) =>
  new Promise((resolve, reject) => {
    database.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });

const redondear2 = (valor) => Math.round((Number(valor) || 0) * 100) / 100;

const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const METODOS_PAGO = [
  'Efectivo',
  'Transferencia',
  'Tarjeta de débito',
  'Tarjeta de crédito',
  'Cheque',
  'Otro'
];

// Estado de cobro derivado de los pagos: no se guarda en la base.
const calcularEstadoCobro = (totalFacturado, totalPagado) => {
  const total = redondear2(totalFacturado);
  const pagado = redondear2(totalPagado);
  if (pagado <= 0) return 'pendiente';
  if (total > 0 && pagado + 0.009 >= total) return 'pagada';
  return 'parcial';
};

// El monto de la factura es el costo del proyecto (dato que siempre existe);
// los ítems son el desglose y los pagos se comparan contra ese monto.
// Si el proyecto ya no está o no tiene costo, se usa la suma de ítems.
const calcularTotalesFactura = (costoProyecto, totalItems, totalPagado) => {
  const items = redondear2(totalItems);
  const montoFacturado = costoProyecto == null ? items : redondear2(costoProyecto);
  const pagado = redondear2(totalPagado);
  return {
    monto_facturado: montoFacturado,
    total_items: items,
    total_pagado: pagado,
    saldo_pendiente: redondear2(Math.max(0, montoFacturado - pagado)),
    estado_cobro: calcularEstadoCobro(montoFacturado, pagado)
  };
};

const obtenerTotalesFactura = async (database, id_facturacion) => {
  const factura = await dbGet(
    database,
    `SELECT F.id_facturacion, P.costo AS costo_proyecto
       FROM Facturacion F
       LEFT JOIN Proyecto P ON F.id_proyecto = P.id_proyecto
      WHERE F.id_facturacion = ?`,
    [id_facturacion]
  );
  if (!factura) return null;

  const itemsRow = await dbGet(
    database,
    `SELECT COALESCE(SUM(cantidad * precio_unitario), 0) AS total
       FROM ItemFactura WHERE id_facturacion = ?`,
    [id_facturacion]
  );
  const pagosRow = await dbGet(
    database,
    `SELECT COALESCE(SUM(monto_pago), 0) AS total
       FROM RegistroPagos WHERE id_facturacion = ?`,
    [id_facturacion]
  );

  return calcularTotalesFactura(
    factura.costo_proyecto,
    itemsRow?.total,
    pagosRow?.total
  );
};

export const crearFactura = (id_proyecto, fecha) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();

    if (!fecha || !FECHA_ISO_REGEX.test(String(fecha).trim())) {
      reject(new Error('Seleccioná una fecha válida para la factura.'));
      return;
    }

    database.get(
      'SELECT id_cliente FROM Proyecto WHERE id_proyecto = ? AND activo = 1',
      [id_proyecto],
      (err, proyecto) => {
        if (err) return reject(err);
        if (!proyecto) return reject(new Error('Proyecto inexistente'));
        if (!proyecto.id_cliente) {
          return reject(new Error('El proyecto no tiene un cliente asociado'));
        }
 
        database.run(
          'INSERT INTO Facturacion (id_proyecto, fecha) VALUES (?, ?)',
          [id_proyecto, String(fecha).trim()],
          function (err) {
            if (err) reject(err);
            else resolve({ id_facturacion: this.lastID, id_proyecto, fecha });
          }
        );
      }
    );
  });
};
 
export const getFacturas = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      `SELECT F.id_facturacion, F.fecha AS fecha_facturacion, F.en_borrador,
              P.tipo AS tipo_proyecto, P.costo AS costo_proyecto,
              P.duracion AS duracion_dias, P.direccion AS ubicacion_proyecto,
              P.codigo AS codigo_proyecto,
              C.nombre AS nombre_cliente, C.telefono AS telefono_cliente, C.id_cliente
       FROM Facturacion F
       INNER JOIN Proyecto P ON F.id_proyecto = P.id_proyecto
       INNER JOIN Cliente C ON P.id_cliente = C.id_cliente
       ORDER BY F.id_facturacion DESC`,
      (err, rows) => {
        if (err) reject(err);
        else resolve((rows || []).map((row) => ({
          ...row,
          en_borrador: row.en_borrador ? 1 : 0
        })));
      }
    );
  });
};

// Resumen de facturación: una sola consulta con agregados por factura.
// El monto de la factura es el costo del proyecto (P.costo); los ítems son
// el desglose y los pagos definen el estado de cobro (pendiente, parcial o
// pagada). Se usan LEFT JOIN para no perder facturas cuyo proyecto o
// cliente haya sido eliminado.
export const getFacturasResumen = async () => {
  const database = getDbOrThrow();
  const rows = await dbAll(
    database,
    `SELECT F.id_facturacion, F.fecha AS fecha_facturacion,
            F.id_proyecto, F.en_borrador,
            P.tipo AS tipo_proyecto, P.costo AS monto_proyecto,
            P.duracion AS duracion_dias, P.direccion AS ubicacion_proyecto,
            P.codigo AS codigo_proyecto,
            C.nombre AS nombre_cliente, C.apellido AS apellido_cliente,
            C.telefono AS telefono_cliente, P.id_cliente,
            COALESCE((
              SELECT SUM(I.cantidad * I.precio_unitario)
              FROM ItemFactura I
              WHERE I.id_facturacion = F.id_facturacion
            ), 0) AS total_items,
            (SELECT COUNT(*) FROM ItemFactura I
              WHERE I.id_facturacion = F.id_facturacion) AS cantidad_items,
            COALESCE((
              SELECT SUM(R.monto_pago)
              FROM RegistroPagos R
              WHERE R.id_facturacion = F.id_facturacion
            ), 0) AS total_pagado
     FROM Facturacion F
     LEFT JOIN Proyecto P ON F.id_proyecto = P.id_proyecto
     LEFT JOIN Cliente C ON P.id_cliente = C.id_cliente
     ORDER BY F.fecha DESC, F.id_facturacion DESC`
  );

  const facturas = rows.map((row) => {
    const totales = calcularTotalesFactura(
      row.monto_proyecto,
      row.total_items,
      row.total_pagado
    );
    return {
      ...row,
      en_borrador: row.en_borrador ? 1 : 0,
      monto_factura: totales.monto_facturado,
      total_items: totales.total_items,
      cantidad_items: Number(row.cantidad_items) || 0,
      total_pagado: totales.total_pagado,
      saldo_pendiente: totales.saldo_pendiente,
      estado_cobro: totales.estado_cobro
    };
  });

  // Los totales y contadores de facturación se calculan solo con las
  // facturas activas: las que están en borrador no impactan en el resumen.
  const activas = facturas.filter((f) => f.en_borrador === 0);
  const cantidad = activas.length;
  const borradores = facturas.length - cantidad;
  const totalFacturado = redondear2(
    activas.reduce((acc, f) => acc + f.monto_factura, 0)
  );
  const totalCobrado = redondear2(
    activas.reduce((acc, f) => acc + f.total_pagado, 0)
  );
  const saldoPendiente = redondear2(
    activas.reduce((acc, f) => acc + f.saldo_pendiente, 0)
  );

  return {
    facturas,
    resumen: {
      cantidad,
      borradores,
      total_facturado: totalFacturado,
      total_cobrado: totalCobrado,
      saldo_pendiente: saldoPendiente,
      promedio: cantidad > 0 ? redondear2(totalFacturado / cantidad) : 0,
      pagadas: activas.filter((f) => f.estado_cobro === 'pagada').length,
      parciales: activas.filter((f) => f.estado_cobro === 'parcial').length,
      pendientes: activas.filter((f) => f.estado_cobro === 'pendiente').length
    }
  };
};

// Las facturas no se eliminan directamente: primero pasan a borrador
// (ocultas del listado principal y de los totales) y desde ahí se pueden
// restaurar o eliminar definitivamente. El borrador no impide gestionar
// ítems ni pagos.
export const setFacturaEnBorrador = async (id_facturacion, en_borrador) => {
  const database = getDbOrThrow();

  if (en_borrador !== true && en_borrador !== false && en_borrador !== 1 && en_borrador !== 0) {
    throw new Error('El estado de borrador no es válido.');
  }

  const id = Number(id_facturacion);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('La factura no existe.');
  }

  const factura = await dbGet(
    database,
    'SELECT id_facturacion FROM Facturacion WHERE id_facturacion = ?',
    [id]
  );
  if (!factura) throw new Error('La factura no existe.');

  const valor = en_borrador === true || en_borrador === 1 ? 1 : 0;
  await dbRun(
    database,
    'UPDATE Facturacion SET en_borrador = ? WHERE id_facturacion = ?',
    [valor, id]
  );

  return { id_facturacion: id, en_borrador: valor };
};

// Eliminación definitiva: solo se permite sobre facturas que ya están en
// borrador. Los ítems y pagos asociados se eliminan en cascada (FK activas).
export const eliminarFacturaDefinitiva = async (id_facturacion) => {
  const database = getDbOrThrow();

  const id = Number(id_facturacion);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('La factura no existe.');
  }

  const factura = await dbGet(
    database,
    'SELECT id_facturacion, en_borrador FROM Facturacion WHERE id_facturacion = ?',
    [id]
  );
  if (!factura) throw new Error('La factura no existe.');
  if (Number(factura.en_borrador) !== 1) {
    throw new Error('Primero enviá la factura a borrador para poder eliminarla definitivamente.');
  }

  const resultado = await dbRun(
    database,
    'DELETE FROM Facturacion WHERE id_facturacion = ? AND en_borrador = 1',
    [id]
  );
  if (!resultado.changes) {
    throw new Error('La factura no existe o ya no está en borrador.');
  }

  return { id_facturacion: id, changes: resultado.changes };
};

 
// ======================================
// ===  ITEMS DE FACTURA  ==============
// ======================================
 
// Trae los productos ya asignados al proyecto de la factura y los
// inserta como ítems, tomando el precio ACTUAL de cada producto como
// snapshot (si el precio cambia después en Inventario, esta factura
// no se altera). Se llama justo después de crearFactura.
export const crearItemsDesdeProyecto = (id_facturacion, id_proyecto) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
 
    database.all(
      `SELECT PP.id_producto, PP.cantidad, P.nombre, P.precio
       FROM Producto_Proyecto PP
       INNER JOIN Producto P ON PP.id_producto = P.id_producto
       WHERE PP.id_proyecto = ? AND P.activo = 1`,
      [id_proyecto],
      (err, productos) => {
        if (err) return reject(err);
        if (productos.length === 0) return resolve([]);
 
        const stmt = database.prepare(
          `INSERT INTO ItemFactura (id_facturacion, descripcion, id_producto, cantidad, precio_unitario)
           VALUES (?, ?, ?, ?, ?)`
        );
        let pendientes = productos.length;
        const itemsCreados = [];
        let huboError = false;
 
        productos.forEach((p) => {
          stmt.run(
            id_facturacion,
            p.nombre,
            p.id_producto,
            p.cantidad,
            p.precio,
            function (err) {
              if (err && !huboError) {
                huboError = true;
                return reject(err);
              }
              itemsCreados.push({ id_item: this.lastID, ...p });
              pendientes -= 1;
              if (pendientes === 0 && !huboError) resolve(itemsCreados);
            }
          );
        });
      }
    );
  });
};
 
// Ítem manual (sin producto): mano de obra, cableado, etc. Es parte del
// desglose informativo de la factura; no modifica el monto facturado ni el
// stock del proyecto.
export const agregarItemManual = async (id_facturacion, item) => {
  const database = getDbOrThrow();

  const descripcion = String(item?.descripcion ?? '').trim();
  if (!descripcion) throw new Error('Ingresá una descripción para el ítem.');
  if (descripcion.length > 200) throw new Error('La descripción no puede superar los 200 caracteres.');

  const cantidad = Number(item?.cantidad);
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new Error('La cantidad debe ser un número entero mayor a 0.');
  }

  const precioUnitario = Number(item?.precio_unitario);
  if (!Number.isFinite(precioUnitario) || precioUnitario < 0) {
    throw new Error('Ingresá un precio unitario válido (mayor o igual a 0).');
  }

  const factura = await dbGet(
    database,
    'SELECT id_facturacion FROM Facturacion WHERE id_facturacion = ?',
    [id_facturacion]
  );
  if (!factura) throw new Error('La factura no existe.');

  const precio = redondear2(precioUnitario);
  const resultado = await dbRun(
    database,
    `INSERT INTO ItemFactura (id_facturacion, descripcion, id_producto, cantidad, precio_unitario)
     VALUES (?, ?, NULL, ?, ?)`,
    [id_facturacion, descripcion, cantidad, precio]
  );

  return {
    id_item: resultado.lastID,
    id_facturacion,
    descripcion,
    id_producto: null,
    cantidad,
    precio_unitario: precio
  };
};
 
export const getItemsDeFactura = (id_facturacion) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      'SELECT * FROM ItemFactura WHERE id_facturacion = ? ORDER BY id_item',
      [id_facturacion],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};
 
export const eliminarItemFactura = (id_item) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run('DELETE FROM ItemFactura WHERE id_item = ?', id_item, function (err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
};
 
// ======================================
// ===  REGISTRO DE PAGOS  =============
// ======================================
 
export const agregarPago = async (id_facturacion, pago) => {
  const database = getDbOrThrow();

  const fecha = String(pago?.fecha ?? '').trim();
  if (!FECHA_ISO_REGEX.test(fecha)) {
    throw new Error('Seleccioná una fecha válida para el pago.');
  }

  const metodoIngresado = String(pago?.metodo_pago ?? '').trim();
  const metodoPago = METODOS_PAGO.find(
    (metodo) => metodo.toLowerCase() === metodoIngresado.toLowerCase()
  );
  if (!metodoPago) throw new Error('Seleccioná un método de pago válido.');

  const monto = redondear2(pago?.monto_pago);
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error('Ingresá un monto de pago mayor a 0.');
  }

  const totales = await obtenerTotalesFactura(database, id_facturacion);
  if (!totales) throw new Error('La factura no existe.');
  if (totales.saldo_pendiente <= 0) {
    throw new Error('La factura no tiene saldo pendiente.');
  }
  if (monto > totales.saldo_pendiente + 0.009) {
    throw new Error('El monto no puede superar el saldo pendiente de la factura.');
  }

  const estado = pago?.estado || 'confirmado';
  const resultado = await dbRun(
    database,
    `INSERT INTO RegistroPagos (fecha, metodo_pago, monto_pago, estado, id_facturacion)
     VALUES (?, ?, ?, ?, ?)`,
    [fecha, metodoPago, monto, estado, id_facturacion]
  );

  return {
    id_pago: resultado.lastID,
    id_facturacion,
    fecha,
    metodo_pago: metodoPago,
    monto_pago: monto,
    estado
  };
};
 
export const getPagosDeFactura = (id_facturacion) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      'SELECT * FROM RegistroPagos WHERE id_facturacion = ? ORDER BY fecha',
      [id_facturacion],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};
 
export const eliminarPago = (id_pago) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run('DELETE FROM RegistroPagos WHERE id_pago = ?', id_pago, function (err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
};
 
// ======================================
// ===  DETALLE COMPLETO DE FACTURA  ===
// ======================================
 
// Trae la factura + sus ítems + sus pagos + los totales calculados.
// El monto facturado es el costo del proyecto; total_items es el desglose
// y el saldo/estado se calculan contra los pagos registrados.
export const getFacturaDetalle = async (id_facturacion) => {
  const database = getDbOrThrow();

  const factura = await dbGet(
    database,
    `SELECT F.id_facturacion, F.fecha, F.id_proyecto, F.en_borrador,
            P.tipo AS tipo_proyecto, P.codigo AS codigo_proyecto,
            P.costo AS costo_presupuestado, P.direccion AS ubicacion_proyecto,
            C.nombre AS cliente_nombre, C.apellido AS cliente_apellido,
            C.telefono AS cliente_telefono
     FROM Facturacion F
     LEFT JOIN Proyecto P ON F.id_proyecto = P.id_proyecto
     LEFT JOIN Cliente C ON P.id_cliente = C.id_cliente
     WHERE F.id_facturacion = ?`,
    [id_facturacion]
  );
  if (!factura) return null;

  const items = await dbAll(
    database,
    'SELECT * FROM ItemFactura WHERE id_facturacion = ? ORDER BY id_item',
    [id_facturacion]
  );
  const pagos = await dbAll(
    database,
    'SELECT * FROM RegistroPagos WHERE id_facturacion = ? ORDER BY fecha, id_pago',
    [id_facturacion]
  );

  const totalItems = items.reduce(
    (acc, i) => acc + (Number(i.cantidad) || 0) * (Number(i.precio_unitario) || 0),
    0
  );
  const totalPagado = pagos.reduce(
    (acc, p) => acc + (Number(p.monto_pago) || 0),
    0
  );
  const totales = calcularTotalesFactura(
    factura.costo_presupuestado,
    totalItems,
    totalPagado
  );

  return {
    ...factura,
    en_borrador: factura.en_borrador ? 1 : 0,
    items,
    pagos,
    monto_facturado: totales.monto_facturado,
    total_facturado: totales.monto_facturado,
    total_items: totales.total_items,
    total_pagado: totales.total_pagado,
    saldo_pendiente: totales.saldo_pendiente,
    estado_cobro: totales.estado_cobro
  };
};
 
// ======================================
// ===  FUNCIONES DE AUDITORÍA  ========
// ======================================
 
// Registra un evento de auditoría. Nunca debe romper la operación principal:
// si falla el insert de auditoría, solo se loguea en consola y se sigue.
export const registrarAuditoria = ({ id_usuario = null, rol = null, tipo_evento, modulo, resultado }) => {
  return new Promise((resolve) => {
    try {
      const database = getDbOrThrow();
      database.run(
        `INSERT INTO Auditoria (id_usuario, rol, tipo_evento, modulo, resultado, fecha_hora, origen)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id_usuario, rol, tipo_evento, modulo, resultado, new Date().toISOString(), os.hostname()],
        (err) => {
          if (err) console.error('No se pudo registrar auditoría:', err.message);
          resolve();
        }
      );
    } catch (err) {
      console.error('No se pudo registrar auditoría:', err.message);
      resolve();
    }
  });
};
 
export const getAuditoria = (limite = 200) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      `SELECT A.*, U.email AS usuario_email
       FROM Auditoria A
       LEFT JOIN Usuarios U ON A.id_usuario = U.id_usuario
       ORDER BY A.fecha_hora DESC
       LIMIT ?`,
      [limite],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};

// ======================================
// ===  FUNCIONES DE SIMULACIÓN  =======
// ===  (RF11: rendimiento energético,  =
// ===   RF12: ahorro estimado)         =
// ======================================
 
export const crearSimulacion = (datos) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
 
    const {
      id_proyecto,
      cantidad_paneles,
      potencia_panel_w,
      horas_sol_dia,
      consumo_previo_kwh,
      tarifa_kwh
    } = datos;
 
    // RF11: producción mensual estimada (kWh)
    const produccion_mensual_kwh =
      (cantidad_paneles * potencia_panel_w * horas_sol_dia * 30) / 1000;
 
    // RF12: ahorro estimado. No se acredita excedente por encima del
    // consumo previo (no contempla inyección a red).
    const kwhAprovechados = Math.min(produccion_mensual_kwh, consumo_previo_kwh);
    const ahorro_estimado = kwhAprovechados * tarifa_kwh;
 
    const stmt = database.prepare(
      `INSERT INTO Simulacion
        (id_proyecto, cantidad_paneles, potencia_panel_w, horas_sol_dia,
         consumo_previo_kwh, tarifa_kwh, produccion_mensual_kwh, ahorro_estimado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
 
    stmt.run(
      id_proyecto,
      cantidad_paneles,
      potencia_panel_w,
      horas_sol_dia,
      consumo_previo_kwh,
      tarifa_kwh,
      produccion_mensual_kwh,
      ahorro_estimado,
      function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({
            id_simulacion: this.lastID,
            produccion_mensual_kwh,
            ahorro_estimado
          });
        }
      }
    );
  });
};
 
export const getSimulaciones = () => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.all(
      `SELECT S.*, P.tipo AS tipo_proyecto, P.codigo AS codigo_proyecto,
              C.nombre AS cliente_nombre, C.apellido AS cliente_apellido
       FROM Simulacion S
       INNER JOIN Proyecto P ON S.id_proyecto = P.id_proyecto
       LEFT JOIN Cliente C ON P.id_cliente = C.id_cliente
       ORDER BY S.id_simulacion DESC`,
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
};
 
export const getSimulacionById = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.get(
      `SELECT S.*, p.codigo AS codigo_proyecto, P.tipo AS tipo_proyecto, C.nombre AS cliente_nombre
       FROM Simulacion S
       INNER JOIN Proyecto P ON S.id_proyecto = P.id_proyecto
       LEFT JOIN Cliente C ON P.id_cliente = C.id_cliente
       WHERE S.id_simulacion = ?`,
      [id],
      (err, row) => {
        if (err) reject(err);
        else resolve(row);
      }
    );
  });
};
 
export const eliminarSimulacion = (id) => {
  return new Promise((resolve, reject) => {
    const database = getDbOrThrow();
    database.run('DELETE FROM Simulacion WHERE id_simulacion = ?', id, function (err) {
      if (err) reject(err);
      else resolve({ changes: this.changes });
    });
  });
};