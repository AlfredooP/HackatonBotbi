import styles from './Navbar.module.css';
import Image from "next/image";

export default function Navbar() {
  return (
    <nav className={styles.navbar}>
      <div className={styles.container}>
        <Image
          className={styles.logo}
          src="/logo.svg"
          alt="Next.js logo"
          width={60}
          height={45}
          priority
        />

        {/* Links de navegacion */}
        <div className={styles.navLinks}>
          <a href="#home" className={styles.link}>
            Inicio
          </a>
          <a href="#tech" className={styles.link}>
            Tecnología
          </a>
          <a href="#business" className={styles.link}>
            Negocios
          </a>
          <a href="#markets" className={styles.link}>
            Mercados
          </a>
        </div>

        {/* Botones */}
        <div className={styles.buttons}>
          <button className={styles.contactBtn}>Contacto</button>
          <button className={styles.getStartedBtn}>Suscribirse</button>
        </div>
      </div>
    </nav>
  );
}
