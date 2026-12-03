const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const Jugador = require('../modelo/jugador');
const Equipo = require('../modelo/equipo');

const CARPETA_IMAGENES = path.join(__dirname, '..', 'imagenes');
const EXTENSIONES_PERMITIDAS = ['.jpg', '.jpeg', '.png', '.webp'];
const TAMANO_MAXIMO_BYTES = 2 * 1024 * 1024; // 2 MB

const esIdValido = (id) => mongoose.isValidObjectId(id);

// ---------------------------------------------------------------------------
// Imagenes
// ---------------------------------------------------------------------------

// Ejemplo de CALLBACK: fs.copyFile recibe una funcion de callback.
const copiarImagen = (origen, destino, callback) => {
  fs.copyFile(origen, destino, (error) => callback(error));
};

const leerCabecera = async (ruta) => {
  const manejador = await fs.promises.open(ruta, 'r');
  try {
    const buffer = Buffer.alloc(12);
    await manejador.read(buffer, 0, 12, 0);
    return buffer;
  } finally {
    await manejador.close();
  }
};

// Comprueba el CONTENIDO REAL del archivo (magic bytes), no el nombre ni el MIME.
const detectarTipoReal = (buffer) => {
  const esJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (esJpeg) return 'jpeg';

  const cabeceraPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.subarray(0, 8).equals(cabeceraPng)) return 'png';

  const esWebp = buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (esWebp) return 'webp';

  return null;
};

const extensionCompatible = (extension, tipoReal) => {
  if (tipoReal === 'jpeg') return extension === '.jpg' || extension === '.jpeg';
  if (tipoReal === 'png') return extension === '.png';
  if (tipoReal === 'webp') return extension === '.webp';
  return false;
};

const rechazar = (status, mensaje) => ({ status, mensaje });

const validarImagen = async (archivo) => {
  if (Array.isArray(archivo)) {
    return rechazar(400, '400 Bad Request: envie un unico archivo en el campo "imagen"');
  }
  if (!archivo || !archivo.path) {
    return rechazar(400, '400 Bad Request: no se envio ningun archivo, use el campo "imagen"');
  }
  const tamano = archivo.size || 0;
  if (tamano === 0) {
    return rechazar(400, '400 Bad Request: el archivo esta vacio');
  }
  if (tamano > TAMANO_MAXIMO_BYTES) {
    return rechazar(413, '413 Payload Too Large: la imagen supera el maximo de 2 MB');
  }

  const extension = path.extname(archivo.name || '').toLowerCase();

  if (!EXTENSIONES_PERMITIDAS.includes(extension)) {
    return rechazar(400, `400 Bad Request: extension no permitida, use ${EXTENSIONES_PERMITIDAS.join(', ')}`);
  }

  let cabecera;
  try {
    cabecera = await leerCabecera(archivo.path);
  } catch (error) {
    return rechazar(500, '500 Internal Server Error: no se pudo leer el archivo subido');
  }

  const tipoReal = detectarTipoReal(cabecera);

  if (!tipoReal) {
    return rechazar(400, '400 Bad Request: el contenido del archivo no es una imagen JPEG, PNG o WebP');
  }

  if (!extensionCompatible(extension, tipoReal)) {
    return rechazar(400, `400 Bad Request: la extension ${extension} no corresponde al contenido real (${tipoReal})`);
  }

  return null;
};

const eliminarTemporal = async (ruta) => {
  try {
    await fs.promises.unlink(ruta);
  } catch (error) {
    // El archivo temporal ya no existe o no se pudo borrar: no es un error critico.
  }
};

// ---------------------------------------------------------------------------
// Jugador
// ---------------------------------------------------------------------------

const crearJugador = async (req, res) => {
  try {
    const { nombre, edad, nacionalidad, posicion, equipo, idExterno } = req.body;

    if (!nombre) {
      return res.status(400).json({ mensaje: '400 Bad Request: falta el campo requerido (nombre)' });
    }

    if (equipo) {
      if (!esIdValido(equipo)) {
        return res.status(400).json({ mensaje: '400 Bad Request: id de equipo invalido' });
      }
      const existeEquipo = await Equipo.findById(equipo);
      if (!existeEquipo) {
        return res.status(400).json({ mensaje: '400 Bad Request: el equipo indicado no existe' });
      }
    }

    const jugador = new Jugador({ nombre, edad, nacionalidad, posicion, equipo, idExterno });
    await jugador.save();
    await jugador.populate('equipo');

    return res.status(201).json({ mensaje: '201 Created: jugador registrado', jugador });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos', error: error.message });
    }
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerUnJugador = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const jugador = await Jugador.findById(id).populate('equipo');

    if (!jugador) {
      return res.status(404).json({ mensaje: '404 Not Found: jugador no encontrado' });
    }

    return res.status(200).json({ mensaje: '200 OK: jugador encontrado', jugador });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerVariosJugadores = async (req, res) => {
  try {
    const { equipo, posicion, nacionalidad } = req.query;
    const filtro = {};

    if (equipo) {
      if (!esIdValido(equipo)) {
        return res.status(400).json({ mensaje: '400 Bad Request: id de equipo invalido' });
      }
      filtro.equipo = equipo;
    }
    if (posicion) filtro.posicion = posicion;
    if (nacionalidad) filtro.nacionalidad = nacionalidad;

    const jugadores = await Jugador.find(filtro).populate('equipo');

    return res.status(200).json({ mensaje: '200 OK: lista de jugadores', jugadores });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const actualizarJugador = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, edad, nacionalidad, posicion, equipo, idExterno } = req.body;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    if (!nombre) {
      return res.status(400).json({ mensaje: '400 Bad Request: falta el campo requerido (nombre)' });
    }

    if (equipo) {
      if (!esIdValido(equipo)) {
        return res.status(400).json({ mensaje: '400 Bad Request: id de equipo invalido' });
      }
      const existeEquipo = await Equipo.findById(equipo);
      if (!existeEquipo) {
        return res.status(400).json({ mensaje: '400 Bad Request: el equipo indicado no existe' });
      }
    }

    const jugador = await Jugador.findByIdAndUpdate(
      id,
      { nombre, edad, nacionalidad, posicion, equipo, idExterno },
      { returnDocument: 'after', runValidators: true }
    ).populate('equipo');

    if (!jugador) {
      return res.status(404).json({ mensaje: '404 Not Found: jugador no encontrado' });
    }

    return res.status(200).json({ mensaje: '200 OK: jugador actualizado', jugador });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos', error: error.message });
    }
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

// Regla documentada: eliminar un jugador NO elimina su imagen en disco.
const eliminarJugador = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const jugador = await Jugador.findByIdAndDelete(id);

    if (!jugador) {
      return res.status(404).json({ mensaje: '404 Not Found: jugador no encontrado' });
    }

    return res.status(200).json({
      mensaje: '200 OK: jugador eliminado. Su imagen no se borra de imagenes/',
      jugador
    });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const subirImagenJugador = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const jugador = await Jugador.findById(id);

    if (!jugador) {
      return res.status(404).json({ mensaje: '404 Not Found: jugador no encontrado' });
    }

    const archivo = req.files && req.files.imagen;

    const rechazo = await validarImagen(archivo);
    if (rechazo) {
      return res.status(rechazo.status).json({ mensaje: rechazo.mensaje });
    }

    // Nombre de destino controlado: solo el archivo, dentro de imagenes/.
    const extension = path.extname(archivo.name).toLowerCase();
    const nombreUnico = `${id}_${Date.now()}${extension}`;
    const rutaDestino = path.join(CARPETA_IMAGENES, nombreUnico);

    try {
      // CALLBACK + PROMESA: el callback de fs.copyFile se envuelve para usar await.
      await new Promise((resolve, reject) => {
        copiarImagen(archivo.path, rutaDestino, (error) => (error ? reject(error) : resolve()));
      });
    } catch (error) {
      return res.status(500).json({ mensaje: '500 Internal Server Error: no se pudo copiar la imagen', error: error.message });
    } finally {
      await eliminarTemporal(archivo.path);
    }

    jugador.imagen = `imagenes/${nombreUnico}`;
    await jugador.save();

    return res.status(200).json({
      mensaje: '200 OK: imagen guardada',
      imagen: jugador.imagen,
      rutaCompleta: `${req.protocol}://${req.get('host')}/${jugador.imagen}`,
      jugador
    });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerImagenJugador = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const jugador = await Jugador.findById(id);

    if (!jugador) {
      return res.status(404).json({ mensaje: '404 Not Found: jugador no encontrado' });
    }

    if (!jugador.imagen) {
      return res.status(404).json({ mensaje: '404 Not Found: el jugador no tiene imagen registrada' });
    }

    // path.basename evita que una ruta manipulada salga de imagenes/.
    const nombreArchivo = path.basename(jugador.imagen);
    const rutaAbsoluta = path.join(CARPETA_IMAGENES, nombreArchivo);

    // Mismo ejemplo que en equipoControl, aqui escrito con async/await.
    try {
      await fs.promises.access(rutaAbsoluta);
    } catch (error) {
      return res.status(404).json({
        mensaje: '404 Not Found: el archivo de imagen no existe en el servidor',
        imagen: jugador.imagen
      });
    }

    return res.status(200).json({
      mensaje: '200 OK: imagen encontrada',
      imagen: `imagenes/${nombreArchivo}`,
      rutaCompleta: `${req.protocol}://${req.get('host')}/imagenes/${nombreArchivo}`
    });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

module.exports = {
  crearJugador,
  obtenerUnJugador,
  obtenerVariosJugadores,
  actualizarJugador,
  eliminarJugador,
  subirImagenJugador,
  obtenerImagenJugador
};
