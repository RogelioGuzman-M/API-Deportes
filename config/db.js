const mongoose = require('mongoose');
require('dotenv').config();

// Intenta primero Atlas (si esta configurado) y usa la URI de MONGODB_URI
// solo cuando se haya configurado expresamente.
const conectarDB = async () => {
  const uriAtlas = (process.env.MONGODB_ATLAS_URI || '').trim();
  const uriLocal = (process.env.MONGODB_URI || '').trim();

  if (!uriAtlas && !uriLocal) {
    console.error('No hay ninguna URI de MongoDB configurada.');
    console.error('Defina MONGODB_ATLAS_URI o MONGODB_URI en el archivo .env');
    process.exit(1);
  }

  if (uriAtlas) {
    try {
      console.log('Intentando conectar con MongoDB Atlas...');
      await mongoose.connect(uriAtlas, { serverSelectionTimeoutMS: 5000 });
      console.log(`MongoDB conectado a Atlas. Base de datos: ${mongoose.connection.name}`);
      return;
    } catch (errorAtlas) {
      console.error(`No fue posible conectar con Atlas: ${errorAtlas.message}`);

      if (!uriLocal) {
        console.error('No hay una URI local configurada en MONGODB_URI.');
        process.exit(1);
      }

      console.log('Intentando la alternativa configurada en MONGODB_URI...');
    }
  } else {
    console.log('Atlas no esta configurado. Usando la URI declarada en MONGODB_URI...');
  }

  try {
    await mongoose.connect(uriLocal, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB conectado. Base de datos: ${mongoose.connection.name}`);
  } catch (errorLocal) {
    console.error(`No fue posible conectar con MongoDB: ${errorLocal.message}`);
    process.exit(1);
  }
};

module.exports = conectarDB;
