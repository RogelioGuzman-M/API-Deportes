const bcrypt = require('bcryptjs');
const jwt = require('jwt-simple');
const Usuario = require('../modelo/Usuario');
const { encodeToken, DURACION_SEGUNDOS } = require('../middleware/encodeToken');

// Formato basico de correo electronico (validacion en el controlador).
const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizarCorreo = (valor) => String(valor).trim().toLowerCase();

/**
 * POST /usuarios/registro
 * Crea un usuario con la contrasena hasheada con bcryptjs.
 * Es la unica forma de crear una cuenta: no requiere token previo.
 */
const registrarUsuario = async (req, res) => {
  try {
    const { usuario, contrasena } = req.body || {};

    if (!usuario || typeof usuario !== 'string' || !usuario.trim()) {
      return res.status(400).json({
        mensaje: '400 Bad Request: falta el campo usuario (correo electronico)'
      });
    }
    if (!contrasena || typeof contrasena !== 'string') {
      return res.status(400).json({ mensaje: '400 Bad Request: falta el campo contrasena' });
    }

    const correo = normalizarCorreo(usuario);
    if (!regexCorreo.test(correo)) {
      return res.status(400).json({
        mensaje: '400 Bad Request: el campo usuario debe ser un correo electronico valido'
      });
    }

    // Evita duplicados por correo electronico (409 Conflict).
    const yaRegistrado = await Usuario.findOne({ usuario: correo });
    if (yaRegistrado) {
      return res.status(409).json({
        mensaje: '409 Conflict: el correo electronico ya esta registrado'
      });
    }

    // Hash de la contrasena: nunca se guarda ni se devuelve en texto plano.
    const hash = await bcrypt.hash(contrasena, 10);
    const nuevoUsuario = new Usuario({ usuario: correo, contrasena: hash });
    await nuevoUsuario.save();

    // Respuesta sin exponer la contrasena ni su hash.
    return res.status(201).json({
      mensaje: '201 Created: usuario registrado',
      usuario: {
        _id: nuevoUsuario._id,
        usuario: nuevoUsuario.usuario,
        fecha_creacion: nuevoUsuario.fecha_creacion
      }
    });
  } catch (error) {
    if (error && error.code === 11000) {
      // Indice unico violado (carrera entre dos registros simultaneos).
      return res.status(409).json({
        mensaje: '409 Conflict: el correo electronico ya esta registrado'
      });
    }
    if (error && error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos' });
    }
    return res.status(500).json({
      mensaje: '500 Internal Server Error: no se pudo registrar el usuario'
    });
  }
};

/**
 * POST /login
 * Valida credenciales y devuelve un token JWT valido por 5 dias.
 * Tener la sesion iniciada no basta: cada peticion protegida debe
 * enviar el token en el encabezado Authorization.
 */
const iniciarSesion = async (req, res) => {
  try {
    const { usuario, contrasena } = req.body || {};

    if (!usuario || typeof usuario !== 'string' || !usuario.trim() ||
        !contrasena || typeof contrasena !== 'string') {
      return res.status(400).json({
        mensaje: '400 Bad Request: faltan campos requeridos (usuario, contrasena)'
      });
    }

    const correo = normalizarCorreo(usuario);
    const registrado = await Usuario.findOne({ usuario: correo });

    // Compara contra el hash almacenado. El mensaje es el mismo exista o
    // no el usuario, para no revelar correos registrados.
    let coincide = false;
    if (registrado) {
      try {
        coincide = await bcrypt.compare(contrasena, registrado.contrasena);
      } catch (error) {
        coincide = false; // hash no valido o corrupto
      }
    }
    if (!coincide) {
      return res.status(401).json({ mensaje: '401 Unauthorized: credenciales incorrectas' });
    }

    const token = encodeToken(registrado);

    // Se decodifica el propio token para leer su exp exacto.
    const payload = jwt.decode(token, process.env.JWT_SECRET);
    const fechaExpiracion = new Date(payload.exp * 1000).toISOString();

    return res.status(200).json({
      mensaje: '200 OK: inicio de sesion exitoso',
      usuario: { _id: registrado._id, usuario: registrado.usuario },
      tipo: 'Bearer',
      token,
      expira_en_segundos: DURACION_SEGUNDOS,
      fecha_expiracion: fechaExpiracion
    });
  } catch (error) {
    return res.status(500).json({
      mensaje: '500 Internal Server Error: no se pudo iniciar sesion'
    });
  }
};

module.exports = { registrarUsuario, iniciarSesion };
