'use client';

import { useEffect, useState, useRef } from 'react';
import styles from './NewsCarousel.module.css';

interface Article {
  _id: string;
  uuid?: string;
  title: string;
  description: string;
  rewritten: string;
  url: string;
  source: string;
  urlToImage?: string;
  publishedAt: string;
  query: string;
}

interface NewsCarouselProps {
  category: string;
  categoryLabel: string;
  onArticleClick: (article: Article) => void;
}

export default function NewsCarousel({ category, categoryLabel, onArticleClick }: NewsCarouselProps) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [showNavButtons, setShowNavButtons] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);

  // Cargar primeras 3 noticias de la BD
  useEffect(() => {
    loadInitialNews();
  }, [category]);

  // Detectar si hay scroll disponible
  useEffect(() => {
    checkScrollability();
    window.addEventListener('resize', checkScrollability);
    return () => window.removeEventListener('resize', checkScrollability);
  }, [articles]);

  const checkScrollability = () => {
    if (!carouselRef.current) return;

    const { scrollWidth, clientWidth, scrollLeft } = carouselRef.current;
    const isScrollable = scrollWidth > clientWidth;
    
    setShowNavButtons(isScrollable);
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const loadInitialNews = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `http://localhost:5000/api/saved-news?query=${category}&limit=3&page=1`
      );
      const data = await response.json();

      if (data.status === 'success' && data.articles) {
        setArticles(data.articles);
        setPage(1);
        setHasMore(data.articles.length >= 3);
        // Verificar scrollability después de cargar
        setTimeout(() => checkScrollability(), 100);
      }
    } catch (err) {
      console.error(`Error cargando ${category}:`, err);
    } finally {
      setLoading(false);
    }
  };

  // Cargar más noticias desde API
  const loadMoreNews = async () => {
    if (loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);
      
      // Primero intentar cargar más de la BD
      const nextPage = page + 1;
      const dbResponse = await fetch(
        `http://localhost:5000/api/saved-news?query=${category}&limit=3&page=${nextPage}`
      );
      const dbData = await dbResponse.json();

      if (dbData.status === 'success' && dbData.articles && dbData.articles.length > 0) {
        // Hay más noticias en la BD
        setArticles(prev => [...prev, ...dbData.articles]);
        setPage(nextPage);
        setHasMore(dbData.articles.length >= 3);
        setTimeout(() => checkScrollability(), 100);
      } else {
        // Si no hay más en BD, cargar y procesar desde API en background
        console.log(`Cargando noticias nuevas desde API para ${category}...`);
        
        // Llamar al endpoint que maneja todo el proceso (API + reescritura + guardado)
        const autoRewriteResponse = await fetch(
          `http://localhost:5000/api/auto-rewrite?q=${category}&pageSize=3`,
          { method: 'POST' }
        );
        const autoRewriteData = await autoRewriteResponse.json();

        if (autoRewriteData.status === 'success' && autoRewriteData.articles && autoRewriteData.articles.length > 0) {
          // Agregar las noticias recién procesadas
          setArticles(prev => [...prev, ...autoRewriteData.articles]);
          setPage(nextPage);
          setHasMore(autoRewriteData.articles.length >= 3);
          setTimeout(() => checkScrollability(), 100);
        } else {
          setHasMore(false);
        }
      }
    } catch (err) {
      console.error('Error cargando más noticias:', err);
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  // Detectar cuando el usuario está cerca del final del carrusel
  const handleScroll = () => {
    if (!carouselRef.current) return;

    const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
    
    // Actualizar estados de los botones
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);

    // Cargar más cuando esté al 80% del scroll
    if (!loadingMore && hasMore) {
      const scrollPercentage = (scrollLeft + clientWidth) / scrollWidth;
      if (scrollPercentage > 0.8) {
        loadMoreNews();
      }
    }
  };

  const scrollCarousel = (direction: 'left' | 'right') => {
    if (!carouselRef.current) return;
    
    const scrollAmount = 400; // Ancho de tarjeta (380px) + gap (20px)
    const currentScroll = carouselRef.current.scrollLeft;
    const targetScroll = direction === 'left' 
      ? Math.max(0, currentScroll - scrollAmount)
      : currentScroll + scrollAmount;

    carouselRef.current.scrollTo({
      left: targetScroll,
      behavior: 'smooth'
    });

    // Actualizar estados después de un pequeño delay para el smooth scroll
    setTimeout(() => {
      checkScrollability();
    }, 350);
  };

  if (loading) {
    return (
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>{categoryLabel}</h2>
        </div>
        <div className={styles.loading}>Cargando noticias...</div>
      </section>
    );
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2>{categoryLabel}</h2>
        <span className={styles.badge}>{articles.length} noticias</span>
      </div>

      <div className={styles.carouselContainer}>
        {showNavButtons && canScrollLeft && (
          <button 
            className={`${styles.navButton} ${styles.navButtonLeft}`}
            onClick={() => scrollCarousel('left')}
            aria-label="Anterior"
          >
            ‹
          </button>
        )}

        <div 
          ref={carouselRef}
          className={styles.carousel}
          onScroll={handleScroll}
        >
          {articles.length === 0 ? (
            <p className={styles.empty}>No hay noticias disponibles</p>
          ) : (
            articles.map((article) => (
              <article key={article._id || article.url} className={styles.article}>
                
                <div className={styles.content}>
                  <h3>{article.title}</h3>
                  <p className={styles.source}>
                    {article.source} • {new Date(article.publishedAt).toLocaleDateString()}
                  </p>
                  <div className={styles.rewritten}>
                    <p>{article.rewritten}</p>
                  </div>
                  <div className={styles.footer}>
                    <button 
                      className={styles.readMoreBtn}
                      onClick={() => onArticleClick(article)}
                    >
                      Leer más
                    </button>
                    <a 
                      href={article.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className={styles.link}
                    >
                      Ver original
                    </a>
                  </div>
                </div>
              </article>
            ))
          )}

          {loadingMore && (
            <div className={styles.loadingCard}>
              <div className={styles.spinner}></div>
              <p>Cargando más noticias...</p>
            </div>
          )}
        </div>

        {showNavButtons && canScrollRight && (
          <button 
            className={`${styles.navButton} ${styles.navButtonRight}`}
            onClick={() => scrollCarousel('right')}
            aria-label="Siguiente"
          >
            ›
          </button>
        )}
      </div>
    </section>
  );
}
