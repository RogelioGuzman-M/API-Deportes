// Cliente de la API externa TheSportsDB 
// Documentacion: https://www.thesportsdb.com/documentation
// La URL base y la clave NUNCA se escriben aqui: se leen de .env.

const TIEMPO_ESPERA_MS = 5000;

const crearError = (status, mensaje) => {
  const error = new Error(mensaje);
  error.status = status;
  return error;
};

const consultar = async (ruta, parametros = {}) => {
  const base = (process.env.SPORTS_API_BASE || '').trim();
  const clave = (process.env.SPORTS_API_KEY || '').trim();

  if (!base) {
    throw crearError(500, '500 Internal Server Error: SPORTS_API_BASE no esta configurada');
  }
  if (!clave) {
    throw crearError(500, '500 Internal Server Error: SPORTS_API_KEY no esta configurada');
  }

  const url = new URL(`${base}/${clave}/${ruta}`);
  Object.entries(parametros).forEach(([nombre, valor]) => {
    url.searchParams.set(nombre, valor);
  });

  let respuesta;
  try {
    // async/await: fetch nativo de Node con tiempo maximo de espera
    respuesta = await fetch(url, { signal: AbortSignal.timeout(TIEMPO_ESPERA_MS) });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw crearError(504, '504 Gateway Timeout: TheSportsDB no responde a tiempo');
    }
    throw crearError(502, '502 Bad Gateway: no se pudo contactar con TheSportsDB');
  }

  if (!respuesta.ok) {
    throw crearError(502, `502 Bad Gateway: TheSportsDB respondio con estado ${respuesta.status}`);
  }

  let datos;
  try {
    datos = await respuesta.json();
  } catch (error) {
    throw crearError(502, '502 Bad Gateway: la respuesta de TheSportsDB no es JSON valido');
  }

  return datos;
};

// No afirma que hay resultados si el servicio no los devuelve.
const comprobarResultados = (datos, campo) => {
  const lista = datos && datos[campo];

  if (!Array.isArray(lista) || lista.length === 0) {
    throw crearError(404, '404 Not Found: TheSportsDB no devolvio resultados');
  }

  return datos;
};

const parametroTexto = (valor, nombre) => {
  const texto = (valor || '').trim();

  if (!texto) {
    throw crearError(400, `400 Bad Request: falta el parametro ${nombre}`);
  }

  return texto;
};

const parametroId = (valor, nombre) => {
  const texto = parametroTexto(valor, nombre);

  if (!/^\d+$/.test(texto)) {
    throw crearError(400, `400 Bad Request: el parametro ${nombre} debe ser un identificador numerico`);
  }

  return texto;
};

// 1. Buscar un equipo por nombre
const buscarEquipoPorNombre = async (nombre) => {
  const t = parametroTexto(nombre, 'nombre');
  const datos = await consultar('searchteams.php', { t });
  return comprobarResultados(datos, 'teams');
};

// 2. Datos de un equipo por su identificador externo
const obtenerEquipoPorId = async (id) => {
  const idEquipo = parametroId(id, 'id');
  const datos = await consultar('lookupteam.php', { id: idEquipo });
  return comprobarResultados(datos, 'teams');
};

// 3. Buscar un jugador por nombre
const buscarJugadorPorNombre = async (nombre) => {
  const p = parametroTexto(nombre, 'nombre');
  const datos = await consultar('searchplayers.php', { p });
  return comprobarResultados(datos, 'player');
};

// 4. Proximos eventos de un equipo (nivel gratuito)
const obtenerEventosDeEquipo = async (id) => {
  const idEquipo = parametroId(id, 'id');
  const datos = await consultar('eventsnext.php', { id: idEquipo });
  return comprobarResultados(datos, 'events');
};

// 5. Ligas disponibles (nivel gratuito)
const obtenerLigas = async () => {
  const datos = await consultar('all_leagues.php');
  return comprobarResultados(datos, 'leagues');
};

module.exports = {
  buscarEquipoPorNombre,
  obtenerEquipoPorId,
  buscarJugadorPorNombre,
  obtenerEventosDeEquipo,
  obtenerLigas
};
