const jwt = require('jwt-simple');

// Duracion exacta del token: 5 dias.
// 5 * 24 horas * 60 minutos * 60 segundos = 432000 segundos.
const DURACION_SEGUNDOS = 432000;

/**
 * Genera el token JWT del usuario autenticado (se usa al iniciar sesion).
 * El payload contiene unicamente sub, iat y exp (sin contrasenas ni
 * otros datos sensibles), con fechas expresadas en segundos Unix.
 *
 * @param {{ _id: any }} usuario usuario ya guardado en MongoDB
 * @returns {String} token firmado con HS256 y valido durante 5 dias
 */
const encodeToken = (usuario) => {
  const secreto = process.env.JWT_SECRET;
  if (!secreto) {
    throw new Error('JWT_SECRET no esta definido en el archivo .env');
  }
  if (!usuario || !usuario._id) {
    throw new Error('encodeToken requiere un usuario autenticado con _id');
  }

  const iat = Math.floor(Date.now() / 1000); // momento de emision en segundos Unix
  const payload = {
    sub: String(usuario._id), // identificador del usuario
    iat, // fecha de emision
    exp: iat + DURACION_SEGUNDOS // expira exactamente 5 dias despues de iat
  };

  return jwt.encode(payload, secreto, 'HS256');
};

// Se exporta la funcion (tambien con nombre) para poder requerirla como
// `require('./encodeToken')` o como `const { encodeToken } = require(...)`.
module.exports = encodeToken;
module.exports.encodeToken = encodeToken;
module.exports.DURACION_SEGUNDOS = DURACION_SEGUNDOS;
