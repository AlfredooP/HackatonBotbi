'use client';

import Image from "next/image";
import styles from "./page.module.css";
import { useEffect, useState } from "react";

interface Article {
  _id: string;
  title: string;
  description: string;
  rewritten: string;
  url: string;
  source: string;
  urlToImage?: string;
  publishedAt: string;
  query: string;
}

interface CategoryNews {
  technology: Article[];
  business: Article[];
  markets: Article[];
}

export default function Home() {
  const [news, setNews] = useState<CategoryNews>({
    technology: [],
    business: [],
    markets: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAllNews();
  }, []);

  const loadAllNews = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Cargar noticias de cada categoría
      const categories = ['technology', 'business', 'markets'];
      const updatedNews: CategoryNews = {
        technology: [],
        business: [],
        markets: []
      };

      for (const category of categories) {
        try {
          // Obtener y reescribir noticias
          const response = await fetch(
            `http://localhost:5000/api/auto-rewrite?q=${category}&pageSize=3&language=en`,
            { method: 'POST' }
          );
          const data = await response.json();

          if (data.status === 'success') {
            updatedNews[category as keyof CategoryNews] = data.articles.slice(0, 3);
          }
        } catch (err) {
          console.error(`Error cargando ${category}:`, err);
        }
      }

      setNews(updatedNews);
    } catch (err) {
      setError('No se pudo conectar al servidor');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, category: keyof CategoryNews) => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/saved-news/${id}`,
        { method: 'DELETE' }
      );
      const data = await response.json();

      if (data.status === 'success') {
        setNews({
          ...news,
          [category]: news[category].filter(article => article._id !== id)
        });
      }
    } catch (err) {
      console.error('Error al eliminar:', err);
    }
  };

  const renderArticleCard = (article: Article, category: keyof CategoryNews) => (
    <article key={article._id} className={styles.article}>
      {article.urlToImage && (
        <div className={styles.imageContainer}>
          <img 
            src={article.urlToImage} 
            alt={article.title}
            className={styles.articleImage}
          />
        </div>
      )}
      <div className={styles.content}>
        <h3>{article.title}</h3>
        <p className={styles.source}>
          {new Date(article.publishedAt).toLocaleDateString()}
        </p>
        <div className={styles.rewritten}>
          <p>{article.rewritten}</p>
        </div>
        <div className={styles.footer}>
          <a 
            href={article.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className={styles.link}
          >
            Leer artículo
          </a>
          {/* <button
            className={styles.deleteBtn}
            onClick={() => handleDelete(article._id, category)}
          >
            Eliminar
          </button> */}
        </div>
      </div>
    </article>
  );

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.intro}>
          <h1>NEW's</h1>
          <p>
            Lo mas nuevo en tecnologia, negocios y mercados
          </p>
        </div>

        {error && (
          <div className={styles.error}>
            {error}
          </div>
        )}

        {loading ? (
          <div className={styles.loading}>Cargando noticias...</div>
        ) : (
          <>
            {/* Sección de Tecnología */}
            <section id="tech" className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2>Tecnología</h2>
                <span className={styles.badge}>{news.technology.length} noticias</span>
              </div>
              <div className={styles.articlesGrid}>
                {news.technology.length === 0 ? (
                  <p className={styles.empty}>No hay noticias disponibles</p>
                ) : (
                  news.technology.map(article => renderArticleCard(article, 'technology'))
                )}
              </div>
            </section>

            {/* Sección de Negocios */}
            <section id="business" className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2>Negocios</h2>
                <span className={styles.badge}>{news.business.length} noticias</span>
              </div>
              <div className={styles.articlesGrid}>
                {news.business.length === 0 ? (
                  <p className={styles.empty}>No hay noticias disponibles</p>
                ) : (
                  news.business.map(article => renderArticleCard(article, 'business'))
                )}
              </div>
            </section>

            {/* Sección de Mercados */}
            <section id="markets" className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2>Mercados</h2>
                <span className={styles.badge}>{news.markets.length} noticias</span>
              </div>
              <div className={styles.articlesGrid}>
                {news.markets.length === 0 ? (
                  <p className={styles.empty}>No hay noticias disponibles</p>
                ) : (
                  news.markets.map(article => renderArticleCard(article, 'markets'))
                )}
              </div>
            </section>

            {/* Botón para recargar */}
            <div className={styles.reloadContainer}>
              <button 
                className={styles.reloadBtn}
                onClick={loadAllNews}
              >
                Recargar noticias
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}