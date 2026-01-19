'use client';

import { useEffect } from 'react';
import styles from './ContactModal.module.css';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ContactModal({ isOpen, onClose }: ContactModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick}>
      <div className={styles.modal}>
        <button className={styles.closeButton} onClick={onClose}>
          ×
        </button>

        <div className={styles.content}>
          <div className={styles.header}>
            <h2 className={styles.title}>Contacto</h2>
            <div className={styles.divider}></div>
          </div>

          <div className={styles.body}>
            <div className={styles.infoSection}>
              <div className={styles.iconCircle}>
                <svg 
                  width="24" 
                  height="24" 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke="currentColor" 
                  strokeWidth="2"
                >
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                </svg>
              </div>
              <h3 className={styles.subtitle}>Sobre este proyecto</h3>
              <p className={styles.description}>
                Aplicación creada para el <strong>Hackaton Botbi</strong>
              </p>
              <p className={styles.description}>
                Perfil del desarrollador: <strong><a href="https://github.com/AlfredooP" target="_blank" rel="noopener noreferrer">Alfredo Puentes</a></strong>
              </p>
              <p className={styles.year}>
                © {new Date().getFullYear()}
              </p>
            </div>

            <div className={styles.featuresSection}>
              <h4 className={styles.featuresTitle}>Características</h4>
              <ul className={styles.featuresList}>
                <li>
                  <span>Noticias reescritas con IA</span>
                </li>
                <li>
                  <span>Actualización en tiempo real</span>
                </li>
                <li>
                  <span>Estadisticas de criptomonedas en tiempo real</span>
                </li>
                <li>
                  <span>Newsletter para recibir las noticias más importantes</span>
                </li>
              </ul>
            </div>

            <div className={styles.techSection}>
              <h4 className={styles.techTitle}>Stack Tecnológico</h4>
              <div className={styles.techBadges}>
                <span className={styles.techBadge}>Next.js</span>
                <span className={styles.techBadge}>React</span>
                <span className={styles.techBadge}>Node.js</span>
                <span className={styles.techBadge}>MongoDB</span>
                <span className={styles.techBadge}>Gemini AI</span>
                <span className={styles.techBadge}>TypeScript</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
