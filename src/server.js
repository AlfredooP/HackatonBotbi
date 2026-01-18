const express = require('express');
const axios = require('axios');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const NEWSAPI_KEY = process.env.NEWSAPI_KEY;
const NEWSAPI_BASE = 'https://newsapi.org/v2';

app.use(express.json());
app.use(cors());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;

    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

    // Generar contenido
    const result = await model.generateContent(message);
    const response = await result.response;
    const text = response.text();

    res.json({ reply: text });

  } catch (error) {
    console.error("Error con Gemini:", error);
    res.status(500).json({ error: "Error procesando la solicitud" });
  }
});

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

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});