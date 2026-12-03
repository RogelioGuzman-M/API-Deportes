const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const Equipo = require('../modelo/equipo');
const Deporte = require('../modelo/deporte');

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
// Deporte
// ---------------------------------------------------------------------------

const crearEquipo = async (req, res) => {
  try {
    const { nombre, pais, liga, deporte, descripcion, idExterno } = req.body;

    if (!nombre || !pais) {
      return res.status(400).json({ mensaje: '400 Bad Request: faltan campos requeridos (nombre, pais)' });
    }

    if (deporte) {
      if (!esIdValido(deporte)) {
        return res.status(400).json({ mensaje: '400 Bad Request: id de deporte invalido' });
      }
      const existeDeporte = await Deporte.findById(deporte);
      if (!existeDeporte) {
        return res.status(400).json({ mensaje: '400 Bad Request: el deporte indicado no existe' });
      }
    }

    const equipo = new Equipo({ nombre, pais, liga, deporte, descripcion, idExterno });
    await equipo.save();
    await equipo.populate('deporte');

    return res.status(201).json({ mensaje: '201 Created: equipo registrado', equipo });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos', error: error.message });
    }
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerUnEquipo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const equipo = await Equipo.findById(id).populate('deporte');

    if (!equipo) {
      return res.status(404).json({ mensaje: '404 Not Found: equipo no encontrado' });
    }

    return res.status(200).json({ mensaje: '200 OK: equipo encontrado', equipo });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerVariosEquipos = async (req, res) => {
  try {
    const { deporte, liga, pais } = req.query;
    const filtro = {};

    if (deporte) {
      if (!esIdValido(deporte)) {
        return res.status(400).json({ mensaje: '400 Bad Request: id de deporte invalido' });
      }
      filtro.deporte = deporte;
    }
    if (liga) filtro.liga = liga;
    if (pais) filtro.pais = pais;

    const equipos = await Equipo.find(filtro).populate('deporte');

    return res.status(200).json({ mensaje: '200 OK: lista de equipos', equipos });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const actualizarEquipo = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, pais, liga, deporte, descripcion, idExterno } = req.body;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    if (!nombre || !pais) {
      return res.status(400).json({ mensaje: '400 Bad Request: faltan campos requeridos (nombre, pais)' });
    }

    if (deporte) {
      if (!esIdValido(deporte)) {
        return res.status(400).json({ mensaje: '400 Bad Request: id de deporte invalido' });
      }
      const existeDeporte = await Deporte.findById(deporte);
      if (!existeDeporte) {
        return res.status(400).json({ mensaje: '400 Bad Request: el deporte indicado no existe' });
      }
    }

    const equipo = await Equipo.findByIdAndUpdate(
      id,
      { nombre, pais, liga, deporte, descripcion, idExterno },
      { returnDocument: 'after', runValidators: true }
    ).populate('deporte');

    if (!equipo) {
      return res.status(404).json({ mensaje: '404 Not Found: equipo no encontrado' });
    }

    return res.status(200).json({ mensaje: '200 OK: equipo actualizado', equipo });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: '400 Bad Request: datos invalidos', error: error.message });
    }
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

// Regla documentada: eliminar un equipo NO elimina sus jugadores ni su imagen.
const eliminarEquipo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const equipo = await Equipo.findByIdAndDelete(id);

    if (!equipo) {
      return res.status(404).json({ mensaje: '404 Not Found: equipo no encontrado' });
    }

    return res.status(200).json({
      mensaje: '200 OK: equipo eliminado. Sus jugadores y su imagen no se modifican',
      equipo
    });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const subirImagenEquipo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const equipo = await Equipo.findById(id);

    if (!equipo) {
      return res.status(404).json({ mensaje: '404 Not Found: equipo no encontrado' });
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

    equipo.imagen = `imagenes/${nombreUnico}`;
    await equipo.save();

    return res.status(200).json({
      mensaje: '200 OK: imagen guardada',
      imagen: equipo.imagen,
      rutaCompleta: `${req.protocol}://${req.get('host')}/${equipo.imagen}`,
      equipo
    });
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

const obtenerImagenEquipo = async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({ mensaje: '400 Bad Request: id invalido' });
    }

    const equipo = await Equipo.findById(id);

    if (!equipo) {
      return res.status(404).json({ mensaje: '404 Not Found: equipo no encontrado' });
    }

    if (!equipo.imagen) {
      return res.status(404).json({ mensaje: '404 Not Found: el equipo no tiene imagen registrada' });
    }

    // path.basename evita que una ruta manipulada salga de imagenes/.
    const nombreArchivo = path.basename(equipo.imagen);
    const rutaAbsoluta = path.join(CARPETA_IMAGENES, nombreArchivo);

    // Ejemplo de PROMESA: comprobacion del archivo con .then() y .catch().
    fs.promises.access(rutaAbsoluta)
      .then(() => res.status(200).json({
        mensaje: '200 OK: imagen encontrada',
        imagen: `imagenes/${nombreArchivo}`,
        rutaCompleta: `${req.protocol}://${req.get('host')}/imagenes/${nombreArchivo}`
      }))
      .catch(() => res.status(404).json({
        mensaje: '404 Not Found: el archivo de imagen no existe en el servidor',
        imagen: equipo.imagen
      }));
  } catch (error) {
    return res.status(500).json({ mensaje: '500 Internal Server Error', error: error.message });
  }
};

module.exports = {
  crearEquipo,
  obtenerUnEquipo,
  obtenerVariosEquipos,
  actualizarEquipo,
  eliminarEquipo,
  subirImagenEquipo,
  obtenerImagenEquipo
};
