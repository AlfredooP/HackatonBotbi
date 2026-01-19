'use client';

import styles from './ArticleModal.module.css';

interface ArticleModalProps {
  isOpen: boolean;
  article: {
    _id: string;
    title: string;
    description: string;
    rewritten: string;
    url: string;
    source: string;
    urlToImage?: string;
    publishedAt: string;
  } | null;
  onClose: () => void;
}

export default function ArticleModal({ isOpen, article, onClose }: ArticleModalProps) {
  if (!isOpen || !article) return null;

  return (
    <>
      {/* Backdrop */}
      <div className={styles.backdrop} onClick={onClose} />

      {/* Modal */}
      <div className={styles.modal}>
        <div className={styles.content}>
          {/* Botón cerrar */}
          <button className={styles.closeBtn} onClick={onClose}>
            ✕
          </button>

          {/* Imagen */}
          {article.urlToImage && (
            <div className={styles.imageContainer}>
              <img 
                src={article.urlToImage} 
                alt={article.title}
                className={styles.image}
              />
            </div>
          )}

          {/* Información */}
          <div className={styles.info}>
            <div className={styles.metadata}>
              <span className={styles.source}>{article.source}</span>
              <span className={styles.date}>
                {new Date(article.publishedAt).toLocaleDateString('es-ES', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>

            {/* Título */}
            <h2 className={styles.title}>{article.title}</h2>

            {/* Descripción
            {article.description && (
              <p className={styles.description}>{article.description}</p>
            )} */}

            {/* Contenido reescrito */}
            <div className={styles.body}>
              {article.rewritten}
            </div>

            {/* Botones de acción */}
            <div className={styles.actions}>
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.readOriginalBtn}
              >
                Leer artículo original →
              </a>
              <button
                onClick={onClose}
                className={styles.closeModalBtn}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
