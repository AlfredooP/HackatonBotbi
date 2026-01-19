'use client';

import Image from "next/image";
import styles from "./page.module.css";
import { useState } from "react";
import ArticleModal from "@/components/ArticleModal";
import NewsCarousel from "@/components/NewsCarousel";
import CryptoSection from "@/components/CryptoSection";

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

export default function Home() {
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.intro}>
          <h1>NEW's</h1>
          <p>
            Lo más nuevo en tecnología, negocios y mercados
          </p>
        </div>

        {/* Carrusel de Tecnología */}
        <NewsCarousel 
          category="technology"
          categoryLabel="Tecnología"
          onArticleClick={(article) => setSelectedArticle(article)}
        />

        {/* Carrusel de Negocios */}
        <NewsCarousel 
          category="business"
          categoryLabel="Negocios"
          onArticleClick={(article) => setSelectedArticle(article)}
        />

        {/* Sección de Mercados con Criptomonedas */}
        <section id="markets" className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2>Mercados</h2>
          </div>
          <CryptoSection />
        </section>
      </main>

      {/* Modal de lectura de artículo */}
      <ArticleModal 
        isOpen={selectedArticle !== null}
        article={selectedArticle}
        onClose={() => setSelectedArticle(null)}
      />
    </div>
  );
}