  const express = require('express');
  require('dotenv').config();
  const path = require('path');

  const conectarDB = require('./config/db');
  const rutas = require('./routers/rutas');

  const app = express();

  app.use(express.json()); // recibe datos en formato JSON
  app.use(express.urlencoded({ extended: true })); // recibir datos de formularios

  // Carpeta de imagenes subidas, servida de forma estatica
  app.use('/imagenes', express.static(path.join(__dirname, 'imagenes')));

  // Rutas de la API bajo el prefijo /api
  app.use('/api', rutas);

  app.get('/', (req, res) => {
    res.status(200).json({
      mensaje: '200 OK: API de deportes. Rutas disponibles bajo /api (deportes, equipos, jugadores, externo)'
    });
  });

  // Ultimo middleware: convierte cualquier error (JSON invalido, multiparty, etc.)
  // en una respuesta JSON con su codigo HTTP.
  app.use((error, req, res, next) => {
    const status = error.status || 500;
    console.error('Error en la peticion:', error.message);
    res.status(status).json({ mensaje: `${status}: ${error.message}` });
  });

  const PORT = process.env.PORT || 8080;

  const iniciarServidor = async () => {
    try {
      // Se conecta a MongoDB antes de aceptar peticiones
      await conectarDB();

      app.listen(PORT, () => {
        console.log(`Servidor web corriendo en http://localhost:${PORT}`);
      });
    } catch (error) {
      console.error('No se pudo iniciar el servidor:', error.message);
      process.exit(1);
    }
  };

  iniciarServidor();
