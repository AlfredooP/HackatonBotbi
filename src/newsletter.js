const sgMail = require('@sendgrid/mail');
const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

sgMail.setApiKey(process.env.SENDGRID_API_KEY);
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const NEWSAPI_KEY = process.env.NEWSAPI_KEY;
const NEWSAPI_BASE = 'https://newsapi.org/v2';

//  Obtiene las noticias del día anterior desde la base de datos MongoDB
async function getTodayNews(newsCollection) {
  try {
    const today = new Date();
    // Obtener el día anterior
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const dayBefore = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const articles = await newsCollection
      .find({
        createdAt: {
          $gte: yesterday,
          $lt: dayBefore
        }
      })
      .sort({ createdAt: -1 })
      .toArray();

    console.log(`Encontradas ${articles.length} noticias en la base de datos del día anterior`);
    return articles;
  } catch (error) {
    console.error('Error fetching yesterday news from database:', error.message);
    return [];
  }
}

//  Calcula el score de relevancia de un artículo usando Gemini
async function calculateRelevanceScore(article) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

    const prompt = `
    Analiza la relevancia de este artículo de noticias en una escala de 0 a 10, considerando:
    1. Importancia del tema
    2. Potencial impacto
    3. Actualidad
    4. Claridad y completitud

    Título: ${article.title}
    Descripción: ${article.description}
    Contenido: ${article.content}

    Responde SOLO con un número entre 0 y 10.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const score = parseInt(response.text().trim());

    return isNaN(score) ? 5 : Math.min(10, Math.max(0, score));
  } catch (error) {
    console.error('Error calculating relevance score:', error.message);
    return 5; // Score por defecto
  }
}

// Obtiene las 10 noticias más relevantes del día
async function getTop10RelevantNews(newsCollection) {
  try {
    const articles = await getTodayNews(newsCollection);

    if (articles.length === 0) {
      console.log('No hay artículos disponibles para hoy');
      return [];
    }

    // Calcula score para cada artículo
    const articlesWithScores = await Promise.all(
      articles.map(async (article) => ({
        ...article,
        relevanceScore: await calculateRelevanceScore(article)
      }))
    );

    // Ordena por score descendente y toma los top 10
    const top10 = articlesWithScores
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, 10);

    return top10;
  } catch (error) {
    console.error('Error getting top 10 news:', error.message);
    return [];
  }
}

// Genera HTML responsivo para el email del newsletter
function generateNewsletterHTML(articles) {
  const articlesHTML = articles
    .map(
      (article, index) => `
    <div style="margin-bottom: 30px; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background: #f9f9f9;">
      <div style="display: flex; justify-content: space-between; align-items: start; gap: 15px;">
        <div style="flex: 1;">
          <h3 style="margin: 0 0 10px 0; color: #1a73e8; font-size: 18px; line-height: 1.3;">
            ${index + 1}. ${article.title}
          </h3>
          <p style="margin: 0 0 10px 0; color: #666; font-size: 14px;">
            ${article.description || 'Sin descripción disponible'}
          </p>
          <div style="margin: 10px 0; font-size: 12px; color: #999;">
            <strong>Fuente:</strong> ${article.source.name} | <strong>Fecha:</strong> ${new Date(article.publishedAt).toLocaleDateString('es-ES')}
          </div>
          <div style="margin: 15px 0; padding: 8px 16px; background: #1a73e8; border-radius: 4px; display: inline-block;">
            <a href="${article.url}" style="color: white; text-decoration: none; font-weight: bold; font-size: 14px;">Leer más →</a>
          </div>
        </div>
        ${article.urlToImage ? `
        <div style="flex-shrink: 0; width: 150px;">
          <img src="${article.urlToImage}" alt="${article.title}" style="width: 100%; height: 120px; object-fit: cover; border-radius: 4px;">
        </div>
        ` : ''}
      </div>
    </div>
  `
    )
    .join('');

  return `
  <!DOCTYPE html>
  <html lang="es">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Newsletter Diario - BotBI</title>
    <style>
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
        line-height: 1.6;
        color: #333;
        background: #f5f5f5;
      }
      .container {
        max-width: 600px;
        margin: 0 auto;
        background: white;
        padding: 20px;
        border-radius: 8px;
      }
      .header {
        background: linear-gradient(135deg, #1a73e8 0%, #1765cc 100%);
        color: white;
        padding: 30px;
        border-radius: 8px;
        text-align: center;
        margin-bottom: 30px;
      }
      .header h1 {
        margin: 0;
        font-size: 28px;
      }
      .header p {
        margin: 10px 0 0 0;
        font-size: 14px;
        opacity: 0.9;
      }
      .content {
        padding: 0 20px;
      }
      .footer {
        margin-top: 40px;
        padding-top: 20px;
        border-top: 1px solid #e0e0e0;
        text-align: center;
        font-size: 12px;
        color: #999;
      }
      @media (max-width: 600px) {
        .container {
          padding: 15px;
        }
        .header {
          padding: 20px;
        }
        .header h1 {
          font-size: 24px;
        }
      }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1>Newsletter Diario</h1>
        <p>Las 10 noticias más relevantes de hoy</p>
        <p>${new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      <div class="content">
        ${articlesHTML}
      </div>

      <div class="footer">
        <p>Este newsletter se envía automáticamente con las noticias más relevantes del día.</p>
        <p><strong>BotBI Newsletter</strong> - Mantente informado</p>
      </div>
    </div>
  </body>
  </html>
  `;
}

// Obtiene todos los suscriptores de la base de datos
async function getSubscribers(db) {
  try {
    const subscribersCollection = db.collection('newsletter_subscribers');
    const subscribers = await subscribersCollection.find({ active: true }).toArray();
    return subscribers;
  } catch (error) {
    console.error('Error getting subscribers:', error.message);
    return [];
  }
}

// Guarda un registro del newsletter enviado en la base de datos
async function saveNewsletterRecord(db, articles, sentTo, status) {
  try {
    const recordsCollection = db.collection('newsletter_records');
    const record = {
      sentAt: new Date(),
      articles: articles.map(a => ({
        title: a.title,
        url: a.url,
        relevanceScore: a.relevanceScore
      })),
      sentTo: sentTo,
      status: status,
      articleCount: articles.length
    };
    const result = await recordsCollection.insertOne(record);
    console.log('Newsletter record saved:', result.insertedId);
    return result.insertedId;
  } catch (error) {
    console.error('Error saving newsletter record:', error.message);
    return null;
  }
}

// Envía el newsletter a un suscriptor
async function sendNewsletterToSubscriber(subscriber, articles) {
  try {
    const htmlContent = generateNewsletterHTML(articles);

    const msg = {
      to: subscriber.email,
      from: process.env.SENDGRID_FROM_EMAIL || 'noreply@botbi.com',
      subject: `Newsletter BotBI - ${new Date().toLocaleDateString('es-ES')}`,
      html: htmlContent,
      trackingSettings: {
        clickTracking: {
          enable: true,
          enableText: false
        },
        openTracking: {
          enable: true
        }
      }
    };

    await sgMail.send(msg);
    console.log(`Newsletter enviado a: ${subscriber.email}`);
    return { success: true, email: subscriber.email };
  } catch (error) {
    console.error(`Error enviando a ${subscriber.email}:`, error.message);
    console.error('Detalles:', error.response?.body || error);
    return { success: false, email: subscriber.email, error: error.message };
  }
}

// Función principal para enviar el newsletter diario
async function sendDailyNewsletter(db) {
  try {
    console.log('Iniciando envío de newsletter diario...');

    // Obtiene la colección de noticias
    const newsCollection = db.collection('news');

    // Obtiene las 10 noticias más relevantes
    const topArticles = await getTop10RelevantNews(newsCollection);

    if (topArticles.length === 0) {
      console.log('No hay artículos para enviar en el newsletter');
      return { success: false, message: 'No hay artículos disponibles' };
    }

    console.log(`Encontradas ${topArticles.length} noticias relevantes`);

    // Obtiene los suscriptores
    const subscribers = await getSubscribers(db);

    if (subscribers.length === 0) {
      console.log('No hay suscriptores activos');
      return { success: false, message: 'No hay suscriptores' };
    }

    console.log(`Enviando newsletter a ${subscribers.length} suscriptores...`);

    // Envía el newsletter a cada suscriptor
    const results = await Promise.allSettled(
      subscribers.map(subscriber => sendNewsletterToSubscriber(subscriber, topArticles))
    );

    // Filtra los resultados exitosos
    const sentResults = results
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value);

    const successCount = sentResults.filter(r => r.success).length;
    const failureCount = sentResults.filter(r => !r.success).length;

    // Guarda el registro del envío
    await saveNewsletterRecord(db, topArticles, sentResults, 'completed');

    console.log(`Newsletter enviado: ${successCount} exitosos, ${failureCount} fallidos`);

    return {
      success: true,
      message: 'Newsletter enviado exitosamente',
      statistics: {
        articlesSelected: topArticles.length,
        subscribersSent: successCount,
        subscribersFailed: failureCount,
        sentAt: new Date()
      }
    };
  } catch (error) {
    console.error('Error in sendDailyNewsletter:', error.message);
    return { success: false, message: error.message };
  }
}

module.exports = {
  getTodayNews,
  getTop10RelevantNews,
  generateNewsletterHTML,
  getSubscribers,
  saveNewsletterRecord,
  sendNewsletterToSubscriber,
  sendDailyNewsletter
};
