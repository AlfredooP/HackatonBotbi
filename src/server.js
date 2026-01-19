const express = require('express');
const axios = require('axios');
const cors = require('cors');
const cron = require('node-cron');
const { v4: uuidv4 } = require('uuid');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { sendDailyNewsletter } = require('./newsletter');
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
    
    // Crear índices para colecciones de newsletter
    const subscribersCollection = db.collection("newsletter_subscribers");
    const recordsCollection = db.collection("newsletter_records");
    
    await subscribersCollection.createIndex({ email: 1 }, { unique: true }).catch(() => {});
    await recordsCollection.createIndex({ sentAt: -1 }).catch(() => {});
    
    // Crear índice único para UUID en noticias
    await newsCollection.createIndex({ uuid: 1 }, { unique: true, sparse: true }).catch(() => {});
    
    console.log('Conectado a MongoDB');
    
    // Iniciar scheduler para envío diario del newsletter a las 8 AM
    // Cron format: minuto hora día mes día-de-semana
    cron.schedule('0 8 * * *', async () => {
      console.log('Enviando newsletter diario...');
      await sendDailyNewsletter(db);
    });
    
    console.log('Scheduler de newsletter configurado: Se enviará a las 8:00 AM todos los días');
  } catch (err) {
    console.error('Error conectando a MongoDB:', err.message);
    process.exit(1);
  }
}

connectMongoDB();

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
              uuid: uuidv4(),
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

// Endpoint para pre-cargar noticias en background (sin bloquear)
app.post('/api/preload-news', async (req, res) => {
  try {
    const { categories = ['technology', 'business', 'markets'], pageSize = 5 } = req.body;

    // Responder inmediatamente al cliente
    res.json({
      status: 'success',
      message: 'Precarga iniciada en background'
    });

    // Procesar noticias en background (sin bloquear respuesta)
    setImmediate(async () => {
      for (const category of categories) {
        try {
          console.log(`Precargando noticias de ${category}...`);
          
          const newsResponse = await axios.get(`${NEWSAPI_BASE}/everything`, {
            headers: { 'X-Api-Key': NEWSAPI_KEY },
            params: { q: category, language: 'en', pageSize, sortBy: 'publishedAt' }
          });

          if (newsResponse.data.status !== 'ok') continue;

          const articles = newsResponse.data.articles || [];

          // Reescribir cada noticia
          const rewrittenArticles = await Promise.all(
            articles.map(async (article) => {
              const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });
              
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
${article.title}: ${article.content || article.description}`;

              try {
                const result = await model.generateContent(prompt);
                const response = await result.response;
                return response.text();
              } catch (err) {
                console.error('Error reescribiendo:', err.message);
                return null;
              }
            })
          );

          // Guardar en BD
          for (let i = 0; i < articles.length; i++) {
            try {
              await newsCollection.updateOne(
                { url: articles[i].url },
                {
                  $set: {
                    title: articles[i].title,
                    description: articles[i].description,
                    content: articles[i].content,
                    url: articles[i].url,
                    source: articles[i].source.name,
                    publishedAt: articles[i].publishedAt,
                    urlToImage: articles[i].urlToImage,
                    rewritten: rewrittenArticles[i],
                    query: category,
                    updatedAt: new Date()
                  },
                  $setOnInsert: { 
                    uuid: uuidv4(),
                    createdAt: new Date() 
                  }
                },
                { upsert: true }
              );
            } catch (err) {
              console.error('Error guardando:', err.message);
            }
          }

          console.log(`✅ Precarga completada para ${category}`);
        } catch (err) {
          console.error(`Error precargando ${category}:`, err.message);
        }
      }
    });
  } catch (err) {
    console.error('Error en preload:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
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

// Endpoint para obtener una noticia por ID o UUID
app.get('/api/saved-news/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let article;
    
    // Intentar buscar por UUID primero, luego por ObjectId
    if (id.includes('-')) {
      // Parece un UUID
      article = await newsCollection.findOne({ uuid: id });
    } else {
      // Intentar como ObjectId
      try {
        article = await newsCollection.findOne({ _id: new ObjectId(id) });
      } catch (e) {
        // Si falla, buscar por UUID de todos modos
        article = await newsCollection.findOne({ uuid: id });
      }
    }
    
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

// Endpoint para eliminar una noticia por ID o UUID
app.delete('/api/saved-news/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let result;
    
    // Intentar eliminar por UUID primero, luego por ObjectId
    if (id.includes('-')) {
      // Parece un UUID
      result = await newsCollection.deleteOne({ uuid: id });
    } else {
      // Intentar como ObjectId
      try {
        result = await newsCollection.deleteOne({ _id: new ObjectId(id) });
      } catch (e) {
        // Si falla, buscar por UUID de todos modos
        result = await newsCollection.deleteOne({ uuid: id });
      }
    }
    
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

// Endpoint para buscar noticia por UUID específicamente
app.get('/api/saved-news/uuid/:uuid', async (req, res) => {
  try {
    const article = await newsCollection.findOne({ uuid: req.params.uuid });
    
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
    console.error('Error fetching news by UUID:', err.message);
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

// Endpoint para suscribirse
app.post('/api/newsletter/subscribe', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'Email inválido'
      });
    }

    const subscribersCollection = db.collection('newsletter_subscribers');
    const result = await subscribersCollection.updateOne(
      { email },
      {
        $set: {
          email,
          active: true,
          subscribedAt: new Date(),
          lastUpdated: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true }
    );

    res.json({
      status: 'success',
      message: result.upsertedId 
        ? '¡Suscripción exitosa! Recibirás el newsletter diariamente.' 
        : 'Correo ya estaba suscrito',
      email
    });
  } catch (err) {
    console.error('Error subscribing to newsletter:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error al suscribirse: ' + err.message
    });
  }
});

// Endpoint para desuscribirse
app.post('/api/newsletter/unsubscribe', async (req, res) => {
  try {
    const { email } = req.body;

    const subscribersCollection = db.collection('newsletter_subscribers');
    const result = await subscribersCollection.updateOne(
      { email },
      { $set: { active: false, unsubscribedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Correo no encontrado'
      });
    }

    res.json({
      status: 'success',
      message: 'Te has desuscrito del newsletter',
      email
    });
  } catch (err) {
    console.error('Error unsubscribing from newsletter:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error al desuscribirse: ' + err.message
    });
  }
});

// Endpoint para obtener suscriptores (admin)
app.get('/api/newsletter/subscribers', async (req, res) => {
  try {
    const subscribersCollection = db.collection('newsletter_subscribers');
    const subscribers = await subscribersCollection
      .find()
      .sort({ createdAt: -1 })
      .toArray();

    const activeCount = subscribers.filter(s => s.active).length;

    res.json({
      status: 'success',
      total: subscribers.length,
      active: activeCount,
      inactive: subscribers.length - activeCount,
      subscribers
    });
  } catch (err) {
    console.error('Error fetching subscribers:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
    });
  }
});

// Endpoint para enviar newsletter manualmente
app.post('/api/newsletter/send-now', async (req, res) => {
  try {
    const result = await sendDailyNewsletter(db);
    
    res.json({
      status: result.success ? 'success' : 'error',
      message: result.message,
      data: result.statistics || null
    });
  } catch (err) {
    console.error('Error sending newsletter:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error al enviar newsletter: ' + err.message
    });
  }
});

// Endpoint para obtener historial de newsletters enviados
app.get('/api/newsletter/records', async (req, res) => {
  try {
    const { limit = 20, page = 1 } = req.query;
    const skip = (page - 1) * limit;

    const recordsCollection = db.collection('newsletter_records');
    const records = await recordsCollection
      .find()
      .sort({ sentAt: -1 })
      .limit(parseInt(limit))
      .skip(skip)
      .toArray();

    const total = await recordsCollection.countDocuments();

    res.json({
      status: 'success',
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      records
    });
  } catch (err) {
    console.error('Error fetching newsletter records:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
    });
  }
});

// Endpoint para obtener estadísticas del newsletter
app.get('/api/newsletter/stats', async (req, res) => {
  try {
    const subscribersCollection = db.collection('newsletter_subscribers');
    const recordsCollection = db.collection('newsletter_records');

    const totalSubscribers = await subscribersCollection.countDocuments();
    const activeSubscribers = await subscribersCollection.countDocuments({ active: true });
    const totalNewsletterssent = await recordsCollection.countDocuments();

    const lastNewsletter = await recordsCollection
      .findOne({}, { sort: { sentAt: -1 } });

    res.json({
      status: 'success',
      subscribers: {
        total: totalSubscribers,
        active: activeSubscribers,
        inactive: totalSubscribers - activeSubscribers
      },
      newsletters: {
        totalSent: totalNewslettersent,
        lastSent: lastNewsletter ? lastNewsletter.sentAt : null,
        lastSentArticles: lastNewsletter ? lastNewsletter.articleCount : 0
      }
    });
  } catch (err) {
    console.error('Error fetching newsletter stats:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error: ' + err.message
    });
  }
});


// ======================== ENDPOINTS CRIPTOMONEDAS ========================

// Endpoint para obtener top 10 criptomonedas por capitalización de mercado
app.get('/api/crypto/top10', async (req, res) => {
  try {
    const response = await axios.get('https://api.coingecko.com/api/v3/global', {
      params: {
        _vs_currency: 'usd'
      }
    });

    // Obtener top 10 por market cap
    const topResponse = await axios.get('https://api.coingecko.com/api/v3/coins/markets', {
      params: {
        vs_currency: 'usd',
        order: 'market_cap_desc',
        per_page: 10,
        page: 1,
        sparkline: true,
        price_change_percentage: '24h,7d,30d'
      }
    });

    const cryptocurrencies = topResponse.data.map(coin => ({
      id: coin.id,
      symbol: coin.symbol.toUpperCase(),
      name: coin.name,
      image: coin.image,
      current_price: coin.current_price,
      market_cap: coin.market_cap,
      market_cap_rank: coin.market_cap_rank,
      volume_24h: coin.total_volume,
      price_change_percentage_24h: coin.price_change_percentage_24h,
      price_change_percentage_7d: coin.price_change_percentage_7d,
      price_change_percentage_30d: coin.price_change_percentage_30d,
      sparkline_7d: coin.sparkline_in_7d?.price || [],
      ath: coin.ath,
      atl: coin.atl,
      circulating_supply: coin.circulating_supply,
      total_supply: coin.total_supply
    }));

    res.json({
      status: 'success',
      data: cryptocurrencies,
      timestamp: new Date()
    });
  } catch (err) {
    console.error('Error fetching crypto data:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error al obtener datos de criptomonedas: ' + err.message
    });
  }
});

// Endpoint para obtener datos de una criptomoneda específica
app.get('/api/crypto/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const response = await axios.get(`https://api.coingecko.com/api/v3/coins/${id}`, {
      params: {
        localization: false,
        tickers: false,
        market_data: true,
        community_data: true,
        developer_data: true
      }
    });

    const coin = response.data;

    res.json({
      status: 'success',
      data: {
        id: coin.id,
        symbol: coin.symbol.toUpperCase(),
        name: coin.name,
        image: coin.image?.large,
        description: coin.description?.en,
        current_price: coin.market_data?.current_price?.usd,
        market_cap: coin.market_data?.market_cap?.usd,
        market_cap_rank: coin.market_cap_rank,
        volume_24h: coin.market_data?.total_volume?.usd,
        price_change_24h: coin.market_data?.price_change_24h,
        price_change_percentage_24h: coin.market_data?.price_change_percentage_24h,
        circulating_supply: coin.market_data?.circulating_supply,
        total_supply: coin.market_data?.total_supply,
        max_supply: coin.market_data?.max_supply,
        ath: coin.market_data?.ath?.usd,
        atl: coin.market_data?.atl?.usd,
        website: coin.links?.homepage?.[0],
        links: coin.links
      },
      timestamp: new Date()
    });
  } catch (err) {
    console.error('Error fetching crypto details:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Error al obtener datos: ' + err.message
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