const mongoose = require('mongoose');

const jugadorEsquema = new mongoose.Schema({
  nombre: { type: String, required: true },
  edad: { type: Number },
  nacionalidad: { type: String },
  posicion: { type: String },
  equipo: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipo' },
  imagen: { type: String },
  idExterno: { type: String },
  fechaCreacion: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Jugador', jugadorEsquema);
