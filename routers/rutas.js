const express = require('express');
const multiparty = require('connect-multiparty');

const decodeToken = require('../middleware/decodeToken');
const { registrarUsuario, iniciarSesion } = require('../control/usuarioControl');
const deporteService = require('../services/deporteService');
const {
  crearDeporte,
  obtenerUnDeporte,
  obtenerVariosDeportes,
  actualizarDeporte,
  eliminarDeporte
} = require('../control/deporteControl');
const {
  crearEquipo,
  obtenerUnEquipo,
  obtenerVariosEquipos,
  actualizarEquipo,
  eliminarEquipo,
  subirImagenEquipo,
  obtenerImagenEquipo
} = require('../control/equipoControl');
const {
  crearJugador,
  obtenerUnJugador,
  obtenerVariosJugadores,
  actualizarJugador,
  eliminarJugador,
  subirImagenJugador,
  obtenerImagenJugador
} = require('../control/jugadorControl');

const router = express.Router();

// Techo duro del middleware (evita archivos absurdos). La limita de 2 MB que
// se documenta la aplica el controlador, que devuelve el 413 con mensaje propio.
const multipart = multiparty({ maxFilesSize: 5 * 1024 * 1024 });

  // ---------------------------------------------------------------------------
  // Rutas publicas de autenticacion (unicas sin decodeToken)
  // ---------------------------------------------------------------------------
router.post('/usuarios/registro', registrarUsuario);
router.post('/login', iniciarSesion);

// ---------------------------------------------------------------------------
// Rutas de deportes (protegidas: decodeToken ejecuta next() solo con un
// token valido; encodeToken NO se usa aqui, el se genera en el login)
// ---------------------------------------------------------------------------
router.post('/deportes/alta', decodeToken, crearDeporte);
router.get('/deportes/obtenerVarios', decodeToken, obtenerVariosDeportes);
router.get('/deportes/obtenerUno/:id', decodeToken, obtenerUnDeporte);
router.put('/deportes/actualizar/:id', decodeToken, actualizarDeporte);
router.delete('/deportes/baja/:id', decodeToken, eliminarDeporte);

// ---------------------------------------------------------------------------
// Rutas de equipos (protegidas)
// ---------------------------------------------------------------------------
router.post('/equipos/alta', decodeToken, crearEquipo);
router.get('/equipos/obtenerVarios', decodeToken, obtenerVariosEquipos);
router.get('/equipos/obtenerUno/:id', decodeToken, obtenerUnEquipo);
router.put('/equipos/actualizar/:id', decodeToken, actualizarEquipo);
router.delete('/equipos/baja/:id', decodeToken, eliminarEquipo);
router.post('/equipos/subirImagen/:id', decodeToken, multipart, subirImagenEquipo);
router.get('/equipos/obtenerImagen/:id', decodeToken, obtenerImagenEquipo);

// ---------------------------------------------------------------------------
// Rutas de jugadores (protegidas)
// ---------------------------------------------------------------------------
router.post('/jugadores/alta', decodeToken, crearJugador);
router.get('/jugadores/obtenerVarios', decodeToken, obtenerVariosJugadores);
router.get('/jugadores/obtenerUno/:id', decodeToken, obtenerUnJugador);
router.put('/jugadores/actualizar/:id', decodeToken, actualizarJugador);
router.delete('/jugadores/baja/:id', decodeToken, eliminarJugador);
router.post('/jugadores/subirImagen/:id', decodeToken, multipart, subirImagenJugador);
router.get('/jugadores/obtenerImagen/:id', decodeToken, obtenerImagenJugador);

// ---------------------------------------------------------------------------
// Consultas a la API externa TheSportsDB (independientes de MongoDB)
// ---------------------------------------------------------------------------
const responderExterno = (operacion) => async (req, res) => {
  try {
    const datos = await operacion(req);
    return res.status(200).json({ mensaje: '200 OK: respuesta de TheSportsDB', ...datos });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({ mensaje: error.message || '500 Internal Server Error' });
  }
};

router.get('/externo/equipos', responderExterno(
  (req) => deporteService.buscarEquipoPorNombre(req.query.nombre)
));

router.get('/externo/equipos/:id/eventos', responderExterno(
  (req) => deporteService.obtenerEventosDeEquipo(req.params.id)
));

router.get('/externo/equipos/:id', responderExterno(
  (req) => deporteService.obtenerEquipoPorId(req.params.id)
));

router.get('/externo/jugadores', responderExterno(
  (req) => deporteService.buscarJugadorPorNombre(req.query.nombre)
));

router.get('/externo/ligas', responderExterno(
  () => deporteService.obtenerLigas()
));

// Ruta no encontrada dentro de /api
router.use((req, res) => {
  res.status(404).json({ mensaje: '404 Not Found: ruta no encontrada' });
});

module.exports = router;
