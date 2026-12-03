const mongoose = require('mongoose');
const Deporte = require('../modelo/deporte');

const esIdValido = (id) => mongoose.isValidObjectId(id);

const crearDeporte = async (req, res) => {
  try {
    const { nombre, categoria, descripcion } = req.body;

    if (!nombre || !categoria) {
      return res.status(400).json({ mensaje: '400 Bad Request: faltan campos requeridos (nombre, categoria)' });
    }

    const deporte = new Deporte({ nombre, categoria, descripcion });
    await deporte.save();

    return res.status(201).json({ mensaje: '201 Created: deporte registrado', deporte });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos', error: error.message });
    }
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerUnDeporte = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const deporte = await Deporte.findById(id);

    if (!deporte) {
      return res.status(404).json({ mensaje: '404 Not Found: deporte no encontrado' });
    }

    return res.status(200).json({ mensaje: '200 OK: deporte encontrado', deporte });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerVariosDeportes = async (req, res) => {
  try {
    const { categoria } = req.query;
    const filtro = categoria ? { categoria } : {};

    const deportes = await Deporte.find(filtro);

    return res.status(200).json({ mensaje: '200 OK: lista de deportes', deportes });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const actualizarDeporte = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, categoria, descripcion } = req.body;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    if (!nombre || !categoria) {
      return res.status(400).json({ mensaje: '400 Bad Request: faltan campos requeridos (nombre, categoria)' });
    }

    const deporte = await Deporte.findByIdAndUpdate(
      id,
      { nombre, categoria, descripcion },
      { returnDocument: 'after', runValidators: true }
    );

    if (!deporte) {
      return res.status(404).json({ mensaje: '404 Not Found: deporte no encontrado' });
    }

    return res.status(200).json({ mensaje: '200 OK: deporte actualizado', deporte });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos', error: error.message });
    }
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

// Regla documentada: eliminar un deporte NO elimina sus equipos.
const eliminarDeporte = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const deporte = await Deporte.findByIdAndDelete(id);

    if (!deporte) {
      return res.status(404).json({ mensaje: '404 Not Found: deporte no encontrado' });
    }

    return res.status(200).json({
      mensaje: '200 OK: deporte eliminado. Los equipos asociados no se modifican',
      deporte
    });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

module.exports = {
  crearDeporte,
  obtenerUnDeporte,
  obtenerVariosDeportes,
  actualizarDeporte,
  eliminarDeporte
};
