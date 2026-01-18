'use client';

import Image from "next/image";
import styles from "./page.module.css";
import { useEffect } from "react";

export default function Home() {
  // useEffect(() => {
  //   const fetchNews = async () => {
  //     try {
  //       const response = await fetch(
  //         'https://newsapi.org/v2/sources?category=technology&language=en&country=us&apiKey=XXXX'
  //       );
  //       const data = await response.json();
  //       console.log("hola", data);
  //     } catch (error) {
  //       console.error('Error fetching news:', error);
  //     }
  //   };

  //   fetchNews();
  // }, []);
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.intro}>
          <h1>NEW's</h1>
          <p>
            Lo mas nuevo en tecnologia, negocios y mercados
          </p>
        </div>
        
      </main>
    </div>
  );
}
