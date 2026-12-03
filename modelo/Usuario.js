const mongoose = require('mongoose');

// Formato basico de correo electronico (validacion a nivel de esquema).
const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const usuarioEsquema = new mongoose.Schema({
  usuario: {
    type: String,
    required: [true, 'El campo usuario (correo electronico) es obligatorio'],
    unique: true, // evita usuarios duplicados por correo
    trim: true,
    lowercase: true, // normaliza el correo antes de guardarlo
    match: [regexCorreo, 'El campo usuario debe tener formato de correo electronico']
  },
  contrasena: {
    // Se almacena SIEMPRE como hash de bcryptjs, nunca en texto plano.
    type: String,
    required: [true, 'El campo contrasena es obligatorio']
  },
  fecha_creacion: {
    type: Date,
    default: Date.now
  }
});

// Nunca se devuelve el hash de la contrasena en las respuestas HTTP.
usuarioEsquema.set('toJSON', {
  transform: (documento, resultado) => {
    delete resultado.contrasena;
    return resultado;
  }
});

module.exports = mongoose.model('Usuario', usuarioEsquema);
