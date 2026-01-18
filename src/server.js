const express = require('express');
const axios = require('axios');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const NEWSAPI_KEY = process.env.NEWSAPI_KEY;
const NEWSAPI_BASE = 'https://newsapi.org/v2';
const MONGODB_URI = process.env.MONGODB_URI;

app.use(express.json());
app.use(cors());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Crear cliente de MongoDB
const client = new MongoClient(MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

let db = null;
let newsCollection = null;

// Conectar a MongoDB
async function connectMongoDB() {
  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    db = client.db("hackaton-botbi");
    newsCollection = db.collection("news");
    console.log('Conectado a MongoDB');
  } catch (err) {
    console.error('Error conectando a MongoDB:', err.message);
    process.exit(1);
  }
}

connectMongoDB();

// app.post('/api/chat', async (req, res) => {
//   try {
//     const { message } = req.body;

//     const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

//     // Generar contenido
//     const result = await model.generateContent(message);
//     const response = await result.response;
//     const text = response.text();

//     res.json({ reply: text });

//   } catch (error) {
//     console.error("Error con Gemini:", error);
//     res.status(500).json({ error: "Error procesando la solicitud" });
//   }
// });

// Proxy everything
app.get('/api/everything', async (req, res) => {
  try {
    const { q, sources, domains, from, to, language, sortBy, page = 1, pageSize = 20 } = req.query;
    const response = await axios.get(`${NEWSAPI_BASE}/everything`, {
      headers: { 'X-Api-Key': NEWSAPI_KEY },
      params: { q, sources, domains, from, to, language, sortBy, page, pageSize }
    });
    res.json({
      status: response.data.status,
      totalResults: response.data.totalResults,
      articles: response.data.articles
    });
  } catch (err) {
    console.error('NewsAPI error:', err?.response?.data || err.message);
    const status = err?.response?.status || 500;
    res.status(status).json({
      status: 'error',
      message: err?.response?.data?.message || 'Error contacting NewsAPI'
    });
  }
});

// Endpoint para reescribir noticias usando Gemini
app.post('/api/rewrite-news', async (req, res) => {
  try {
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        status: 'error',
        message: 'El campo "text" es requerido'
      });
    }

    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });
    
    const prompt = `Eres un redactor profesional de noticias.
    Tu tarea es reescribir la siguiente información de forma completamente original.
    No copies frases, estructura ni estilo del texto original.
    No incluyas citas textuales ni menciones a la fuente. Usa un lenguaje claro, informativo y neutral.

    Reglas:
    - Cambia completamente la estructura del texto.
    - Traduce la noticia si está en otro idioma.
    - Usa un enfoque editorial diferente.
    - Mantén solo los hechos relevantes.
    - Longitud aproximada: 250–400 palabras.
    - Devuelve SOLO texto plano.

    NOTICIA ORIGINAL:
    ${text}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const rewrittenText = response.text();

    res.json({
      status: 'success',
      original: text,
      rewritten: rewrittenText
    });
  } catch (err) {
    console.error('Gemini error:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error al reescribir la noticia: ' + err.message
    });
  }
});

// Función auxiliar para traducir un título
async function translateTitle(title) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });
    
    const prompt = `Traduce el siguiente título de noticia al español. 
Mantén el significado exacto y hazlo conciso.
Devuelve SOLO el título traducido sin explicaciones.

TÍTULO ORIGINAL:
${title}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
  } catch (err) {
    console.error('Error traduciendo título:', err.message);
    return title; // Retorna el título original si hay error
  }
}

// Función auxiliar para reescribir una noticia
async function rewriteSingleNews(title, content) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });
    
    const inputText = `Título: ${title}\nContenido: ${content || ''}`;
    
    const prompt = `Eres un redactor profesional de noticias.
Tu tarea es reescribir la siguiente información de forma completamente original.
No copies frases, estructura ni estilo del texto original.
No incluyas citas textuales ni menciones a la fuente. Usa un lenguaje claro, informativo y neutral.

Reglas:
- Cambia completamente la estructura del texto.
- Usa un enfoque editorial diferente.
- Mantén solo los hechos relevantes.
- Longitud aproximada: 250–400 palabras.
- Devuelve SOLO texto plano.

NOTICIA ORIGINAL:
${inputText}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
  } catch (err) {
    console.error('Error reescribiendo noticia:', err.message);
    return null;
  }
}

// Endpoint para automatizar reescritura de noticias y guardar en BD
app.post('/api/auto-rewrite', async (req, res) => {
  try {
    const { q = 'tech', pageSize = 5, language = 'en' } = req.query;

    // Obtener noticias de NewsAPI
    const newsResponse = await axios.get(`${NEWSAPI_BASE}/everything`, {
      headers: { 'X-Api-Key': NEWSAPI_KEY },
      params: { q, language, pageSize, sortBy: 'publishedAt' }
    });

    if (newsResponse.data.status !== 'ok') {
      return res.status(400).json({
        status: 'error',
        message: 'Error al obtener noticias'
      });
    }

    const articles = newsResponse.data.articles || [];

    // Reescribir cada noticia automáticamente
    const rewrittenArticles = await Promise.all(
      articles.map(async (article) => {
        const rewrittenText = await rewriteSingleNews(article.title, article.content);
        const translatedTitle = await translateTitle(article.title);
        
        return {
          original: {
            title: article.title,
            description: article.description,
            content: article.content
          },
          title: translatedTitle,
          description: article.description,
          content: article.content,
          url: article.url,
          source: article.source.name,
          publishedAt: article.publishedAt,
          urlToImage: article.urlToImage,
          rewritten: rewrittenText,
          query: q,
          status: rewrittenText ? 'success' : 'failed'
        };
      })
    );

    // Guardar en MongoDB
    console.log('Intentando guardar', rewrittenArticles.length, 'noticias en BD...');
    const savedArticles = [];
    
    for (const article of rewrittenArticles) {
      try {
        const result = await newsCollection.updateOne(
          { url: article.url },
          {
            $set: {
              title: article.title,
              description: article.description,
              content: article.content,
              url: article.url,
              source: article.source,
              publishedAt: article.publishedAt,
              urlToImage: article.urlToImage,
              original: article.original,
              rewritten: article.rewritten,
              query: article.query,
              status: article.status,
              updatedAt: new Date()
            },
            $setOnInsert: {
              createdAt: new Date()
            }
          },
          { upsert: true }
        );
        
        console.log('Guardada:', article.title.substring(0, 50));
        savedArticles.push(article);
      } catch (error) {
        console.error('Error guardando noticia:', error.message);
      }
    }

    res.json({
      status: 'success',
      query: q,
      totalArticles: savedArticles.length,
      message: 'Noticias guardadas en la base de datos',
      articles: savedArticles
    });
  } catch (err) {
    console.error('Auto-rewrite error:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error en la reescritura automatizada: ' + err.message
    });
  }
});

// Endpoint para obtener todas las noticias guardadas
app.get('/api/saved-news', async (req, res) => {
  try {
    const { query, limit = 20, page = 1 } = req.query;
    
    const filter = query ? { query: query } : {};
    const skip = (page - 1) * limit;

    const articles = await newsCollection
      .find(filter)
      .limit(parseInt(limit))
      .skip(skip)
      .sort({ createdAt: -1 })
      .toArray();

    const total = await newsCollection.countDocuments(filter);

    res.json({
      status: 'success',
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      articles
    });
  } catch (err) {
    console.error('Error fetching news:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error obteniendo noticias: ' + err.message
    });
  }
});

// Endpoint para obtener una noticia por ID
app.get('/api/saved-news/:id', async (req, res) => {
  try {
    const article = await newsCollection.findOne({ _id: new ObjectId(req.params.id) });
    
    if (!article) {
      return res.status(404).json({
        status: 'error',
        message: 'Noticia no encontrada'
      });
    }

    res.json({
      status: 'success',
      article
    });
  } catch (err) {
    console.error('Error fetching news:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
    });
  }
});

// Endpoint para eliminar una noticia
app.delete('/api/saved-news/:id', async (req, res) => {
  try {
    const result = await newsCollection.deleteOne({ _id: new ObjectId(req.params.id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Noticia no encontrada'
      });
    }

    res.json({
      status: 'success',
      message: 'Noticia eliminada'
    });
  } catch (err) {
    console.error('Error deleting news:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
    });
  }
});

// Endpoint para obtener estadísticas
app.get('/api/stats', async (req, res) => {
  try {
    const total = await newsCollection.countDocuments();
    const byQuery = await newsCollection
      .aggregate([
        { $group: { _id: '$query', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ])
      .toArray();

    res.json({
      status: 'success',
      totalNews: total,
      byQuery
    });
  } catch (err) {
    console.error('Error fetching stats:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server escuchando en puerto ${PORT}`);
});

// Cerrar conexión gracefully
process.on('SIGINT', async () => {
  console.log('\nCerrando servidor...');
  await client.close();
  process.exit(0);
});