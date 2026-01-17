const express = require('express');
const axios = require('axios');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const NEWSAPI_KEY = process.env.NEWSAPI_KEY;
const NEWSAPI_BASE = 'https://newsapi.org/v2';

app.use(express.json());
app.use(cors());

// Proxy a top-headlines
app.get('/api/top-headlines', async (req, res) => {
  try {
    const { country, category, q, page = 1, pageSize = 20 } = req.query;
    const response = await axios.get(`${NEWSAPI_BASE}/top-headlines`, {
      headers: { 'X-Api-Key': NEWSAPI_KEY },
      params: { country, category, q, page, pageSize }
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

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});