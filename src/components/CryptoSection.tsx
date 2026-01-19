'use client';

import { useEffect, useState } from 'react';
import styles from './CryptoSection.module.css';

interface Cryptocurrency {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  volume_24h: number;
  price_change_percentage_24h: number;
  price_change_percentage_7d: number;
  price_change_percentage_30d: number;
  sparkline_7d: number[];
}

export default function CryptoSection() {
  const [cryptos, setCryptos] = useState<Cryptocurrency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCryptos();
  }, []);

  const loadCryptos = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('http://localhost:5000/api/crypto/top10');
      const data = await response.json();

      if (data.status === 'success') {
        setCryptos(data.data);
      } else {
        setError('No se pudieron cargar las criptomonedas');
      }
    } catch (err) {
      setError('Error de conexión al servidor');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price: number) => {
    if (!price) return '$0.00';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  };

  const formatMarketCap = (cap: number | null) => {
    if (!cap) return 'N/A';
    if (cap >= 1e12) return `$${(cap / 1e12).toFixed(2)}T`;
    if (cap >= 1e9) return `$${(cap / 1e9).toFixed(2)}B`;
    if (cap >= 1e6) return `$${(cap / 1e6).toFixed(2)}M`;
    return `$${cap.toFixed(0)}`;
  };

  const getPriceChangeColor = (change: number | null) => {
    if (!change) return '#999';
    return change >= 0 ? '#27ae60' : '#e74c3c';
  };

  const getPriceChangeSymbol = (change: number | null) => {
    if (!change) return '';
    return change >= 0 ? '▲' : '▼';
  };

  if (loading) {
    return (
      <section className={styles.section}>
        <div className={styles.header}>
          <h2>Top 10 Criptomonedas</h2>
        </div>
        <div className={styles.loading}>Cargando datos...</div>
      </section>
    );
  }

  if (error) {
    return (
      <section className={styles.section}>
        <div className={styles.header}>
          <h2>Top 10 Criptomonedas</h2>
        </div>
        <div className={styles.error}>{error}</div>
      </section>
    );
  }

  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <h2>Top 10 Criptomonedas</h2>
        <p className={styles.subtitle}>Capitalización de mercado en tiempo real</p>
      </div>

      <div className={styles.table}>
        <div className={styles.tableHeader}>
          <div className={styles.rank}>#</div>
          <div className={styles.name}>Nombre</div>
          <div className={styles.price}>Precio</div>
          <div className={styles.change24h}>24h</div>
          <div className={styles.change7d}>7d</div>
          <div className={styles.marketCap}>Cap. Mercado</div>
          <div className={styles.volume}>Volumen 24h</div>
        </div>

        <div className={styles.tableBody}>
          {cryptos.map((crypto) => (
            <div key={crypto.id} className={styles.row}>
              <div className={styles.rank}>{crypto.market_cap_rank}</div>
              
              <div className={styles.name}>
                <img 
                  src={crypto.image} 
                  alt={crypto.name}
                  className={styles.icon}
                />
                <div className={styles.nameInfo}>
                  <div className={styles.cryptoName}>{crypto.name}</div>
                  <div className={styles.symbol}>{crypto.symbol}</div>
                </div>
              </div>

              <div className={styles.price}>
                {formatPrice(crypto.current_price)}
              </div>

              <div 
                className={styles.change24h}
                style={{ color: getPriceChangeColor(crypto.price_change_percentage_24h) }}
              >
                <span className={styles.arrow}>
                  {getPriceChangeSymbol(crypto.price_change_percentage_24h)}
                </span>
                {Math.abs(crypto.price_change_percentage_24h || 0).toFixed(2)}%
              </div>

              <div 
                className={styles.change7d}
                style={{ color: getPriceChangeColor(crypto.price_change_percentage_7d) }}
              >
                <span className={styles.arrow}>
                  {getPriceChangeSymbol(crypto.price_change_percentage_7d)}
                </span>
                {Math.abs(crypto.price_change_percentage_7d || 0).toFixed(2)}%
              </div>

              <div className={styles.marketCap}>
                {formatMarketCap(crypto.market_cap)}
              </div>

              <div className={styles.volume}>
                {formatMarketCap(crypto.volume_24h)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.footer}>
        <p>Datos en tiempo real de CoinGecko API</p>
        <button onClick={loadCryptos} className={styles.refreshBtn}>
          Actualizar
        </button>
      </div>
    </section>
  );
}
