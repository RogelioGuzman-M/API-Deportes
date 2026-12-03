const mongoose = require('mongoose');

const equipoEsquema = new mongoose.Schema({
  nombre: { type: String, required: true },
  pais: { type: String, required: true },
  liga: { type: String },
  deporte: { type: mongoose.Schema.Types.ObjectId, ref: 'Deporte' },
  descripcion: { type: String },
  imagen: { type: String },
  idExterno: { type: String },
  fechaCreacion: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Equipo', equipoEsquema);
