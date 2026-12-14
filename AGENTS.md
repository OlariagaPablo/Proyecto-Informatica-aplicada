# AGENTS.md

Guía de trabajo para agentes (OpenCode) en este repositorio.

## Contexto del proyecto

- Aplicación de escritorio **Electron + Node.js (ESM)** con **SQLite**.
- Proceso principal: `src/main.js`. API al render: `src/preload.js` (`contextBridge`).
- Consultas y acceso a la base: `backend/Querys/consulta.js`.
- Esquema: `backend/db/DB_Paneles.sql`; la base real vive en `backend/db/Paneles.db`.
- Pantallas por módulo en `src/pages/<modulo>/` (`html`, `style.css`, `script.js`).
- Idioma de la interfaz, los mensajes y los commits: **español**.

## Flujo de trabajo obligatorio

### 1. Atomizar cada pedido

Antes de escribir código, dividir el pedido en unidades independientes y verificables.

- Si hay **una sola** unidad, se procede directamente.
- Si hay **varias**, mostrar la división en un mensaje antes de empezar (una línea por unidad) y luego avanzar.
- Si dos cambios dependen técnicamente entre sí (backend + pantalla que lo consume, migración + lectura de la columna nueva, etc.), van en **la misma rama** y se aclara al dividir.

Ejemplo: “arreglá el email del cliente y rediseñá el listado”
→ `fix/validacion-email-cliente` y `ui/listado-clientes`.

### 2. Una rama por cambio

- Base **siempre** `final`, actualizada primero:

  ```bash
  git fetch origin
  git checkout final
  git pull --ff-only
  git checkout -b <prefijo>/<slug-corto>
  ```

- Nunca trabajar ni commitear directamente sobre `final` ni sobre `main`.
- Una rama = un cambio. No mezclar mejoras no relacionadas en la misma rama.

Prefijos:

| Prefijo     | Uso                                      |
| ----------- | ---------------------------------------- |
| `feat/`     | funcionalidad nueva                      |
| `fix/`      | corrección de un error                   |
| `ui/`       | solo apariencia o rediseño visual        |
| `refactor/` | reorganización sin cambio de comportamiento |
| `docs/`     | documentación                            |

El slug va en minúsculas, sin acentos y con guiones: `feat/validacion-email-cliente`.

### 3. Commits

- Mensajes en español, con el área adelante: `Clientes: …`, `Producto: …`, `Facturacion: …`.
- Un commit por paso lógico; varios commits chicos son preferibles a uno enorme.
- Verificar antes de commitear:
  - `node --check` en los `.js` modificados.
  - `git diff --check` (sin espacios sobrantes).
  - Que no se cuele la base binaria (`backend/db/Paneles.db`), `node_modules/` ni `out/`.

### 4. Entrega: push + PR

Al terminar un cambio (implementado y probado):

1. Commit en la rama.
2. `git push -u origin <rama>`.
3. Abrir **PR contra `final`** con:
   - Título corto en español.
   - Resumen de qué cambia y por qué.
   - Pruebas realizadas.
   - Notas de migración o riesgos, si aplica.
4. **No mergear** el PR: la decisión es del usuario.

### 5. Pruebas mínimas

- `node --check` en todo `.js` tocado.
- Si se toca UI: probar en Electron con `node_modules\.bin\electron.cmd` y verificar que no haya desbordes horizontales en 1400, 900, 720, 480 y 360 px.
- Si se toca la base: probar sobre una **copia** de `backend/db/Paneles.db`, nunca sobre la real.
- Si se tocan formularios compartidos, revisar que las demás pantallas que usan el mismo `style.css` no se rompan.

## Convenciones de código

- Mantener el estilo del archivo que se edita (nombres, indentación, estructura).
- La lógica de listados vive en `script.js` de cada módulo y se dispara según `pathname`.
- `contextIsolation` está activo: el render solo accede a lo expuesto en `preload.js`. No exponer Node directamente.
- Las rutas de archivos y los mensajes al usuario van en español; los identificadores, en el idioma que ya use el archivo.
- Para estilos que solo afectan a una pantalla, acotar por clase en el `body` (por ejemplo `body.body-listado`) y no tocar reglas globales de formularios compartidos.
- Escapar datos antes de inyectarlos con `innerHTML`.

## Base de datos

- El esquema está en `backend/db/DB_Paneles.sql`; las migraciones se aplican al iniciar en `initDatabase()`.
- Las migraciones deben ser idempotentes (`IF NOT EXISTS`, chequeo de columnas) y no destructivas.
- Las bajas de clientes, proyectos y productos son lógicas (`activo = 0`), nunca borrado físico.
