# API REST de Deportes

API REST para la administración de **deportes, equipos y jugadores**, con subida/consulta de imágenes y consultas a la API externa **TheSportsDB**. Construida con **Express**, **MongoDB Atlas/Local (Mongoose)** y **Node.js**. Incluye **autenticación con JWT** (`jwt-simple`): registro e inicio de sesión con tokens de 5 días y todas las operaciones CRUD protegidas con `decodeToken`.

---

## 1. Descripción del proyecto

Esta API permite dar de alta deportes, equipos y jugadores, consultarlos, actualizarlos y eliminarlos, asociar imágenes a equipos y jugadores, y consultar información deportiva externa (equipos, jugadores, eventos y ligas) a través de TheSportsDB.

Es una adaptación del repositorio de referencia de productos y almacenes: se conserva la misma arquitectura (controladores, modelos, rutas, servicios externos, variables de entorno y carga de imágenes) cambiando el tema a deportes y sustituyendo la API de ubicación por TheSportsDB.

## 2. Objetivo general

Exponer una API REST funcional y sencilla de administración deportiva, probable desde Postman, con conexión a MongoDB, validación de datos, carga segura de imágenes e integración con una API externa.

## 3. Tecnologías utilizadas

| Tecnología | Uso |
|---|---|
| Node.js | Runtime (v18+, usa `fetch` nativo y `AbortSignal.timeout`) |
| Express | Servidor web y rutas |
| MongoDB | Base de datos |
| Mongoose | Modelos y consultas |
| dotenv | Variables de entorno (`.env`) |
| connect-multiparty | Recepción de imágenes (multipart/form-data) |
| jwt-simple | Generación y validación de tokens JWT (HS256) |
| bcryptjs | Hash y comparación de contraseñas |
| módulo nativo `fs` | Copia y comprobación de archivos |
| TheSportsDB | API externa de información deportiva |
| Postman | Prueba de las rutas HTTP |

JavaScript con módulos CommonJS (`require` / `module.exports`). Sin frameworks de frontend.

## 4. Estructura de carpetas

```text
Deportes/
├── config/
│   └── db.js                 # Conexión a MongoDB (Atlas con alternativa local)
├── routers/
│   └── rutas.js              # Todas las rutas de la API (prefijo /api)
├── middleware/
│   ├── encodeToken.js        # Genera el token JWT (5 días) al iniciar sesión
│   └── decodeToken.js        # Middleware que protege las rutas CRUD (401 si no hay token)
├── control/
│   ├── usuarioControl.js     # Registro e inicio de sesión
│   ├── deporteControl.js     # CRUD de deportes
│   ├── equipoControl.js      # CRUD de equipos + imágenes
│   └── jugadorControl.js     # CRUD de jugadores + imágenes
├── modelo/
│   ├── Usuario.js            # Esquema Usuario (correo único, contraseña hasheada)
│   ├── deporte.js            # Esquema Deporte
│   ├── equipo.js             # Esquema Equipo (ref Deporte)
│   └── jugador.js            # Esquema Jugador (ref Equipo)
├── services/
│   └── deporteService.js     # Cliente de TheSportsDB
├── imagenes/                 # Imágenes subidas (estáticas en /imagenes)
├── app.js                    # Punto de entrada
├── package.json
├── package-lock.json
├── .env
└── README.md
```

## 5. Requisitos previos

- Node.js 18 o superior (probado con Node 24).
- npm.
- MongoDB local **o** una URI de MongoDB Atlas.
- Postman (o cualquier cliente HTTP).

## 6. Instalación de dependencias

```bash
cd C:\Users\dey_v\Deportes
npm install
```

Instala `express`, `mongoose`, `dotenv`, `connect-multiparty`, `jwt-simple` y `bcryptjs`, y genera `package-lock.json`.

## 7. Configuración de variables de entorno

Cree un archivo `.env` en la raíz:

```env
PORT=8080
MONGODB_URI=mongodb://127.0.0.1:27017/Deportes
MONGODB_ATLAS_URI=
SPORTS_API_KEY=123
SPORTS_API_BASE=https://www.thesportsdb.com/api/v1/json
JWT_SECRET=valor_de_ejemplo_reemplace_esto_por_una_clave_propia
```

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor (8080) |
| `MONGODB_URI` | URI de MongoDB local o alternativa configurada |
| `MONGODB_ATLAS_URI` | URI de MongoDB Atlas (vacía si no se usa) |
| `SPORTS_API_KEY` | Clave de TheSportsDB (`123` es la clave pública de demostración) |
| `SPORTS_API_BASE` | URL base de la versión 1 de TheSportsDB |
| `JWT_SECRET` | Clave secreta con la que se firman los tokens JWT |

Genere una `JWT_SECRET` aleatoria y suficientemente segura antes de arrancar:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Sin `JWT_SECRET`, los endpoints de login y las rutas protegidas responden con error. No escriba la clave en el código fuente ni la publique en este README; cada desarrollador usa la suya en su `.env` local.

No incluya credenciales reales en el README ni en el código.

## 8. Conexión a MongoDB local o Atlas

`config/db.js` lee las URIs desde `.env` (nunca hay contraseñas en el código):

1. Si `MONGODB_ATLAS_URI` tiene valor, intenta conectar con Atlas.
2. Si Atlas falla o no está configurado, usa `MONGODB_URI` **solo si está configurada**.
3. Si no hay ninguna URI, o ninguna conexión funciona, termina con un mensaje que indica la causa y no arranca el servidor.

La base de datos se llama `Deportes`. La conexión se realiza **antes** de iniciar el servidor, con `async/await`, `try/catch` y un tiempo de espera de 5 s.

> **Nota:** la presencia de una URI no garantiza que MongoDB esté instalado o en ejecución.

## 9. Inicio del servidor

```bash
npm start
```

Salida esperada cuando la conexión funciona:

```
MongoDB conectado. Base de datos: Deportes
Servidor web corriendo en http://localhost:8080
```

Comprobación rápida: `GET http://localhost:8080/`

## 10. Modelos y relaciones

| Modelo | Campos |
|---|---|
| **Usuario** | `usuario`* (correo, único), `contrasena`* (hash bcrypt, nunca se devuelve), `fecha_creacion` (default `Date.now`) |
| **Deporte** | `nombre`* , `categoria`*, `descripcion`, `fechaCreacion` (default `Date.now`) |
| **Equipo** | `nombre`*, `pais`*, `liga`, `deporte` → ObjectId ref *Deporte*, `descripcion`, `imagen`, `idExterno`, `fechaCreacion` |
| **Jugador** | `nombre`*, `edad`, `nacionalidad`, `posicion`, `equipo` → ObjectId ref *Equipo*, `imagen`, `idExterno`, `fechaCreacion` |

`*` obligatorio.

- Un **deporte** tiene muchos **equipos**; un **equipo** pertenece a un **deporte**.
- Un **equipo** tiene muchos **jugadores**; un **jugador** pertenece a un **equipo**.
- Las consultas usan `populate('deporte')` y `populate('equipo')` para devolver los datos relacionados.

**Regla de eliminación (documentada, sin borrado en cascada):** eliminar un deporte no borra sus equipos; eliminar un equipo no borra sus jugadores; eliminar un registro no borra archivos de `imagenes/`.

## 11. Rutas disponibles

Todas se sirven bajo el prefijo `/api`.

### Autenticación (rutas públicas)

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/usuarios/registro` | Registrar un usuario (pública) |
| POST | `/api/login` | Iniciar sesión y obtener el token (pública) |

### Rutas protegidas

Todas las operaciones CRUD de la API (deportes, equipos, jugadores e imágenes) exigen el encabezado `Authorization: Bearer <token>`: sin un token válido la respuesta es **401** y el controlador no se ejecuta. Únicas rutas públicas además del registro/login: las de `/api/externo/*`.

### Deportes

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/deportes/alta` | Registrar un deporte 🔒 |
| GET | `/api/deportes/obtenerVarios` | Consultar todos (`?categoria=` opcional) 🔒 |
| GET | `/api/deportes/obtenerUno/:id` | Consultar un deporte 🔒 |
| PUT | `/api/deportes/actualizar/:id` | Actualizar un deporte 🔒 |
| DELETE | `/api/deportes/baja/:id` | Eliminar un deporte 🔒 |

### Equipos

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/equipos/alta` | Registrar un equipo 🔒 |
| GET | `/api/equipos/obtenerVarios` | Consultar equipos (`?deporte=`, `?liga=`, `?pais=`) 🔒 |
| GET | `/api/equipos/obtenerUno/:id` | Consultar un equipo (con populate) 🔒 |
| PUT | `/api/equipos/actualizar/:id` | Actualizar un equipo 🔒 |
| DELETE | `/api/equipos/baja/:id` | Eliminar un equipo 🔒 |
| POST | `/api/equipos/subirImagen/:id` | Subir imagen (multipart, campo `imagen`) 🔒 |
| GET | `/api/equipos/obtenerImagen/:id` | Consultar la imagen 🔒 |

### Jugadores

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/jugadores/alta` | Registrar un jugador 🔒 |
| GET | `/api/jugadores/obtenerVarios` | Consultar jugadores (`?equipo=`, `?posicion=`, `?nacionalidad=`) 🔒 |
| GET | `/api/jugadores/obtenerUno/:id` | Consultar un jugador (con populate) 🔒 |
| PUT | `/api/jugadores/actualizar/:id` | Actualizar un jugador 🔒 |
| DELETE | `/api/jugadores/baja/:id` | Eliminar un jugador 🔒 |
| POST | `/api/jugadores/subirImagen/:id` | Subir imagen (multipart, campo `imagen`) 🔒 |
| GET | `/api/jugadores/obtenerImagen/:id` | Consultar la imagen 🔒 |

`🔒` = protegida con el middleware `decodeToken` (token en el encabezado `Authorization`).

### API externa (TheSportsDB)

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/externo/equipos?nombre=Arsenal` | Buscar un equipo por nombre |
| GET | `/api/externo/equipos/:id` | Datos de un equipo por id externo |
| GET | `/api/externo/equipos/:id/eventos` | Próximos eventos de un equipo |
| GET | `/api/externo/jugadores?nombre=Danny_Welbeck` | Buscar un jugador por nombre |
| GET | `/api/externo/ligas` | Listar ligas |

Estas consultas son **independientes** de MongoDB: no guardan nada automáticamente. Para registrar un equipo externo, use `/api/equipos/alta` e incluya `idExterno`.

## 12. Autenticación JWT: registro, login y rutas protegidas

Flujo completo: **registrar usuario → iniciar sesión → recibir un token válido durante 5 días → enviarlo en cada petición protegida**.

| Archivo | Responsabilidad |
|---|---|
| `modelo/Usuario.js` | Esquema de usuario: `usuario` (correo, obligatorio y único), `contrasena` (hash de bcryptjs), `fecha_creacion`. El `toJSON` nunca devuelve la contraseña. |
| `control/usuarioControl.js` | `registrarUsuario` (`POST /api/usuarios/registro`) e `iniciarSesion` (`POST /api/login`) |
| `middleware/encodeToken.js` | Genera el token con `jwt-simple`: payload con `sub`, `iat` y `exp` en segundos Unix; `exp = iat + 432000` (5 días exactos); firma HS256 con `JWT_SECRET` |
| `middleware/decodeToken.js` | Middleware de protección: lee `Authorization: Bearer <token>`, valida firma y algoritmo, exige `sub`/`iat`/`exp`, comprueba la expiración y solo entonces llama a `next()` |

El payload contiene **únicamente** `sub`, `iat` y `exp`: nunca contraseñas, hashes ni otros datos sensibles. `encodeToken` solo se usa en el login; las rutas CRUD se protegen con `decodeToken` (nunca al revés).

### 12.1 Registro de un usuario

`POST http://localhost:8080/api/usuarios/registro` (Body → raw → JSON):

```json
{ "usuario": "correo@ejemplo.com", "contrasena": "secreta123" }
```

| Código | Significado |
|---|---|
| `201 Created` | Usuario registrado; la respuesta nunca incluye la contraseña ni su hash |
| `400 Bad Request` | Falta `usuario` o `contrasena`, o el correo no tiene formato válido |
| `409 Conflict` | Ese correo ya está registrado |

> **No existen credenciales predeterminadas.** Registre un usuario propio con el endpoint y use esas mismas credenciales en el login.

### 12.2 Inicio de sesión y recepción del token

`POST http://localhost:8080/api/login`:

```json
{ "usuario": "correo@ejemplo.com", "contrasena": "secreta123" }
```

Respuesta `200 OK`:

```json
{
  "mensaje": "200 OK: inicio de sesion exitoso",
  "usuario": { "_id": "652f...", "usuario": "correo@ejemplo.com" },
  "tipo": "Bearer",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expira_en_segundos": 432000,
  "fecha_expiracion": "2026-11-01T12:00:00.000Z"
}
```

- `400 Bad Request`: faltan campos.
- `401 Unauthorized`: credenciales incorrectas (el mensaje es idéntico exista o no el correo, para no revelar correos registrados).

Haber iniciado sesión **no** da acceso al CRUD: cada petición posterior debe enviar el token.

### 12.3 Cómo enviar el token en Postman

1. Obtenga el token de la respuesta de `/api/login`.
2. En la pestaña **Headers** de la petición protegida añada:
   - Key: `Authorization`
   - Value: `Bearer eyJhbGciOi...` (con el espacio entre `Bearer` y el token y sin comillas)
3. Alternativa: pestaña **Authorization** → tipo `Bearer Token` → pegar el token (no use ambas formas a la vez).

Solo se acepta el formato `Bearer TOKEN`; cualquier otra estructura responde `401`.

### 12.4 Pruebas de rutas protegidas

| # | Prueba | Petición | Esperado |
|---|---|---|---|
| 1 | CRUD sin token | `GET /api/deportes/obtenerVarios` sin `Authorization` | `401` |
| 2 | CRUD con token | Igual, con `Authorization: Bearer <token>` | `200` |
| 3 | Alta protegida | `POST /api/deportes/alta` con token y JSON válido | `201` |
| 4 | Token sin prefijo Bearer | `Authorization: <token>` | `401` |

El mismo comportamiento aplica a equipos, jugadores y subida/consulta de imágenes.

### 12.5 Pruebas de tokens inválidos y expirados

| # | Prueba | Cómo hacerla | Esperado |
|---|---|---|---|
| 1 | Token basura | `Authorization: Bearer noEsUnToken` | `401` |
| 2 | Token manipulado | Cambiar un carácter del payload conservando el resto | `401` |
| 3 | Token de otra clave | Firmado con un `JWT_SECRET` distinto | `401` |
| 4 | Token expirado | Generar uno con `exp` en el pasado (comando abajo) | `401` |
| 5 | Payload incompleto | Token sin `sub`, sin `iat` o sin `exp` | `401` |

Generar un token ya expirado sin esperar 5 días (desde la carpeta del proyecto):

```bash
node -e "require('dotenv').config(); const jwt=require('jwt-simple'); console.log(jwt.encode({sub:'prueba',iat:1000,exp:2000},process.env.JWT_SECRET,'HS256'))"
```

En todos los casos la respuesta es `401 Unauthorized` y **el controlador no se ejecuta**.

### 12.6 Códigos HTTP de la autenticación

| Código | Cuándo |
|---|---|
| `200` | Inicio de sesión o consulta exitosa |
| `201` | Usuario registrado |
| `400` | Datos faltantes o inválidos (campos de registro/login) |
| `401` | Credenciales incorrectas, o token ausente, mal formado, manipulado o expirado |
| `409` | Correo electrónico duplicado |
| `500` | Error inesperado del servidor (sin exponer claves ni hashes) |

`403 Forbidden` queda reservado para usuarios autenticados sin permisos cuando exista un sistema de roles: este proyecto no implementa roles, por lo que no se emite.

## 13. Integración con TheSportsDB

`services/deporteService.js` construye cada URL con `SPORTS_API_BASE` y `SPORTS_API_KEY` del `.env`:

```
{SPORTS_API_BASE}/{SPORTS_API_KEY}/searchteams.php?t=<nombre>
{SPORTS_API_BASE}/{SPORTS_API_KEY}/lookupteam.php?id=<id>
{SPORTS_API_BASE}/{SPORTS_API_KEY}/searchplayers.php?p=<nombre>
{SPORTS_API_BASE}/{SPORTS_API_KEY}/eventsnext.php?id=<id>
{SPORTS_API_BASE}/{SPORTS_API_KEY}/all_leagues.php
```

Manejo de errores: parámetros faltantes (400), estado HTTP distinto de 200 (502), fallo de conexión (502), tiempo de espera de 5 s (504), respuesta que no es JSON (502) y ausencia de resultados (404). La clave nunca se devuelve en las respuestas.

## 14. Ejemplos de solicitudes para Postman

> Todas las rutas CRUD de este bloque requieren el encabezado `Authorization: Bearer <token>` obtenido en `/api/login` (ver sección 12). Sin él responden `401`.

**Alta de deporte** — `POST http://localhost:8080/api/deportes/alta` (Body → raw → JSON):

```json
{ "nombre": "Futbol", "categoria": "Colectivo", "descripcion": "Deporte de equipo" }
```

**Alta de equipo** — `POST http://localhost:8080/api/equipos/alta`:

```json
{ "nombre": "Arsenal", "pais": "Inglaterra", "liga": "Premier League", "deporte": "<id del deporte>" }
```

**Alta de jugador** — `POST http://localhost:8080/api/jugadores/alta`:

```json
{ "nombre": "Danny Welbeck", "edad": 34, "nacionalidad": "Inglaterra", "posicion": "Delantero", "equipo": "<id del equipo>" }
```

**Consultas** — `GET http://localhost:8080/api/equipos/obtenerVarios?deporte=<id>`

**API externa** — `GET http://localhost:8080/api/externo/equipos?nombre=Arsenal`

## 15. Carga y consulta de imágenes

1. **Subida:** `POST /api/equipos/subirImagen/:id` con `Content-Type: multipart/form-data` y el archivo en el campo **`imagen`** (pestaña Body → form-data → File).
2. La imagen se copia a `imagenes/` con nombre `${id}_${fecha}${ext}` y su ruta se guarda en MongoDB.
3. **Consulta:** `GET /api/equipos/obtenerImagen/:id` devuelve la ruta y la URL completa; los bytes se sirven con `express.static` en `/imagenes/<archivo>`.

Validaciones: existencia del archivo, tamaño máximo de 2 MB, extensión permitida (`.jpg`, `.jpeg`, `.png`, `.webp`), **contenido real** comprobado por magic bytes (no se confía en el nombre ni en el MIME) y coincidencia entre extensión y contenido. El archivo temporal se elimina tras copiarlo y las rutas se sanean con `path.basename()` para evitar path traversal.

## 16. Códigos HTTP más importantes

| Código | Cuándo |
|---|---|
| 200 | Operación correcta |
| 201 | Registro creado (deporte/equipo/jugador o usuario) |
| 400 | Faltan campos, id inválido, archivo no válido, correo mal formado |
| 401 | Credenciales incorrectas; token ausente, inválido o expirado en rutas protegidas |
| 404 | Registro, ruta, imagen o resultado externo no encontrado |
| 409 | Correo electrónico ya registrado |
| 413 | Imagen supera los 2 MB |
| 500 | Error interno (con mensaje, sin datos sensibles) |
| 502 | TheSportsDB devolvió un error o una respuesta inválida |
| 504 | TheSportsDB no respondió en 5 s |

## 17. Errores comunes y su diagnóstico

| Síntoma | Causa probable |
|---|---|
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB local no está en ejecución |
| `Could not connect to any servers ... IP not whitelisted` | La IP pública no está permitida en Atlas → *Network Access* → *Add IP Address* |
| El servidor no arranca y menciona Atlas | `MONGODB_ATLAS_URI` inválida o sin red hasta Atlas |
| `No hay ninguna URI de MongoDB configurada` | Falta `MONGODB_URI`/`MONGODB_ATLAS_URI` en `.env` |
| `401 Unauthorized` en cualquier ruta CRUD | Falta o no coincide `Authorization: Bearer <token>`; token expirado o manipulado (ver sección 12) |
| `401 ... credenciales incorrectas` en `/api/login` | Contraseña o correo erróneos (el mensaje es el mismo si el usuario no existe) |
| `409 ... el correo electronico ya esta registrado` | Ese correo tiene una cuenta; use otro o inicie sesión |
| `500 ... el servidor no tiene JWT_SECRET configurado` | Falta `JWT_SECRET` en `.env` |
| `400 Bad Request: falta el campo requerido` | Revisar el body JSON (nombre/categoria/nombre-pais) |
| `400 ... el deporte/equipo indicado no existe` | El id referenciado no está en la base |
| `404 Not Found: deporte/equipo/jugador no encontrado` | Id correcto pero registro inexistente |
| `413 Payload Too Large` | Imagen mayor de 2 MB |
| `400 ... el contenido ... no es una imagen` | El archivo no tiene cabecera JPEG/PNG/WebP |
| `502 Bad Gateway` desde `/api/externo` | TheSportsDB caída, mal estado HTTP o respuesta no JSON |
| `404 ... no devolvio resultados` | Nombre/id sin coincidencias en TheSportsDB |
| Body JSON rechazado | JSON mal formado (el error se responde como JSON con su código) |

## 18. Limitaciones de la API externa gratuita

- La clave `123` es la clave **pública de demostración** de TheSportsDB; puede sustituirse en `.env` sin tocar el código.
- Solo se usan endpoints disponibles en el nivel gratuito (`searchteams`, `lookupteam`, `searchplayers`, `eventsnext`, `all_leagues`); no se usan endpoints exclusivos de pago.
- Hay límites de solicitudes: se recomienda no abusar de la API en las pruebas.
- No se garantiza que existan resultados: si no los hay, la API responde `404` en lugar de inventar datos.

---

## Seguridad y vulnerabilidades conocidas (`connect-multiparty`)

`npm audit` reporta 3 vulnerabilidades **heredadas** de `connect-multiparty` (paquete archivado y sin mantenimiento, exigido por el enunciado de la práctica):

| Paquete | Severidad | Problema |
|---|---|---|
| `multiparty` | high | ReDoS en el análisis del nombre de archivo y DoS por *prototype pollution* / excepción no capturada en `filename*` |
| `qs` | moderate | DoS por memoria al manipular arrays en notación corchete |
| `connect-multiparty` | high | Permite subida de archivos sin restricciones por defecto |

**Alcance real en esta API:** son ataques de denegación de servicio que requieren enviar peticiones *multipart* maliciosas. No exponen datos ni permiten ejecutar código, y la API no está pensada para exposición pública sin un reverse proxy.

**Mitigaciones aplicadas en este proyecto:**

1. `maxFilesSize: 5 MB` en el middleware (techo duro) y controlador propio de **2 MB** que devuelve `413`.
2. Validación del **contenido real** por magic bytes (JPEG/PNG/WebP): no se confía en el nombre ni en el MIME declarado.
3. Extensiones permitidas en lista blanca (`.jpg`, `.jpeg`, `.png`, `.webp`).
4. Nombre de destino generado por el servidor (`${id}_${Date.now()}${ext}`) y `path.basename()` al consultar, para evitar path traversal.
5. Limpieza del archivo temporal tras cada copia y borrado de imágenes huérfanas solo cuando ningún registro las referencia.
6. No se ejecuta `npm audit fix` ni se sustituye la dependencia porque el enunciado la exige; cualquier cambio de dependencia requiere autorización.

---

## Manejo de lo asíncrono (para la revisión)

- **Callback:** `fs.copyFile(origen, destino, callback)` en `copiarImagen()` de los controladores de imágenes.
- **Promesa:** `fs.promises.access(...).then(...).catch(...)` en `obtenerImagenEquipo`.
- **Async/await:** todas las consultas de Mongoose y las llamadas a TheSportsDB con `fetch`.
