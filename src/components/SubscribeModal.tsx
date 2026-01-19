'use client';

import { useState } from 'react';
import styles from './SubscribeModal.module.css';

interface SubscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SubscribeModal({ isOpen, onClose }: SubscribeModalProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('http://localhost:5000/api/newsletter/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessageType('success');
        setMessage(data.message);
        setEmail('');
        
        // Cerrar modal después de 2 segundos
        setTimeout(() => {
          onClose();
          setMessage('');
        }, 2000);
      } else {
        setMessageType('error');
        setMessage(data.message || 'Error al suscribirse');
      }
    } catch (error) {
      setMessageType('error');
      setMessage('Error de conexión. Intenta de nuevo.');
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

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

          {/* Título */}
          <h2 className={styles.title}>Suscríbete al Newsletter</h2>
          <p className={styles.subtitle}>
            Recibe las noticias más relevantes directamente en tu correo
          </p>

          {/* Formulario */}
          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.inputGroup}>
              <input
                type="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={styles.input}
              />
            </div>

            {/* Mensaje */}
            {message && (
              <div className={`${styles.message} ${styles[messageType]}`}>
                {messageType === 'success' && '✅ '}{message}
              </div>
            )}

            {/* Botón enviar */}
            <button
              type="submit"
              disabled={loading}
              className={styles.submitBtn}
            >
              {loading ? 'Procesando...' : 'Suscribirse'}
            </button>
          </form>

          {/* Información */}
          <div className={styles.info}>
            <p>
              <strong>Diario:</strong> Recibe un email cada mañana con las noticias más importantes
            </p>
            <p>
              <strong>Sin spam:</strong> Solo noticias relevantes, puedes desuscribirte en cualquier momento
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
