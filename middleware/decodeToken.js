const jwt = require('jwt-simple');

// Respuesta 401 uniforme: no se expone el motivo interno exacto.
const noAutorizado = (res, detalle) =>
  res.status(401).json({ mensaje: `401 Unauthorized: ${detalle}` });

/**
 * Middleware de Express que protege las rutas CRUD.
 * Lee el token del encabezado `Authorization: Bearer <token>`, valida la
 * firma y la expiracion, y solo entonces ejecuta next() para dejar pasar
 * la peticion al controlador.
 */
const decodeToken = (req, res, next) => {
  const secreto = process.env.JWT_SECRET;
  if (!secreto) {
    // Es una falla de configuracion del servidor, no del cliente.
    return res.status(500).json({
      mensaje: '500 Internal Server Error: el servidor no tiene JWT_SECRET configurado'
    });
  }

  try {
    // 1) Encabezado Authorization con formato "Bearer TOKEN".
    const cabecera = req.headers.authorization || '';
    const coincide = /^Bearer\s+(\S+)$/i.exec(cabecera);
    if (!coincide) {
      return noAutorizado(
        res,
        'falta el token o el encabezado no tiene el formato "Authorization: Bearer <token>"'
      );
    }
    const token = coincide[1];

    // 2) Decodifica y verifica la firma con la clave secreta (algoritmo
    //    fijado a HS256; jwt-simple lanza si la firma no coincide).
    let payload;
    try {
      payload = jwt.decode(token, secreto, false, 'HS256');
    } catch (error) {
      return noAutorizado(res, 'token invalido, manipulado o expirado');
    }

    // 3) Validacion explicita del payload. jwt-simple no sustituye esta
    //    comprobacion: se verifican sub, iat y exp a mano.
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return noAutorizado(res, 'payload invalido');
    }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      return noAutorizado(res, 'token sin el identificador sub');
    }
    if (!Number.isInteger(payload.iat)) {
      return noAutorizado(res, 'token sin la fecha iat valida');
    }
    if (!Number.isInteger(payload.exp)) {
      return noAutorizado(res, 'token sin la fecha exp valida');
    }

    const ahora = Math.floor(Date.now() / 1000); // segundos Unix
    if (payload.exp <= ahora) {
      return noAutorizado(res, 'token expirado');
    }
    if (payload.iat > ahora + 60) {
      // Margen de 60 s por desfases de reloj; mas alla, se rechaza.
      return noAutorizado(res, 'fecha de emision del token invalida');
    }

    // 4) Payload validado disponible para el controlador.
    req.usuario = payload;
    req.auth = payload;

    return next();
  } catch (error) {
    // Cualquier error de validacion termina en 401 sin ejecutar el controlador.
    return noAutorizado(res, 'token invalido');
  }
};

// Se exporta el middleware (tambien con nombre) para poder requerirlo como
// `require('./decodeToken')` o como `const { decodeToken } = require(...)`.
module.exports = decodeToken;
module.exports.decodeToken = decodeToken;
