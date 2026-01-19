# 📰 NEW's - Plataforma de Noticias con IA

> **Aplicación creada para el Hackaton Botbi**

Plataforma web que agrega, reescribe y presenta noticias utilizando Inteligencia Artificial (Google Gemini). Incluye carruseles horizontales con carga infinita, newsletter automatizado y seguimiento de criptomonedas en tiempo real.


**Desarrollador:** [Alfredo Puentes](https://github.com/AlfredooP)

---

## ✨ Características

- **Reescritura con IA**: Noticias 100% originales usando Google Gemini AI
- **Agregación de Noticias**: Obtención desde NewsAPI en categorías (Tecnología, Negocios, Mercados)
- **Carruseles Horizontales**: Carga infinita inteligente (BD primero, luego API)
- **Newsletter Automatizado**: Envío diario programado con SendGrid
- **Criptomonedas**: Top 10 en tiempo real desde CoinGecko
- **Sistema UUID**: Identificadores únicos para cada noticia
- **Responsive**: Diseño adaptable a todos los dispositivos

---

## 🛠 Stack Tecnológico

### Frontend
- Next.js 16.1.3 (React 19.2.3)
- TypeScript 5
- CSS Modules

### Backend
- Node.js + Express 5.2.1
- MongoDB 7.0
- Google Gemini AI (modelo: gemini-2.0-flash-lite)

### APIs Externas
- **NewsAPI** - Agregador de noticias
- **CoinGecko** - Datos de criptomonedas
- **SendGrid** - Envío de emails
- **Google Gemini** - Reescritura con IA

---

## 🚀 Inicio Rápido

### 1. Instalación

```bash
# Clonar repositorio
git clone https://github.com/AlfredooP/HackatonBotbi.git
cd HackatonBotbi

# Instalar dependencias
npm install
```

### 2. Configurar Variables de Entorno

Crea un archivo `.env` en la raíz:

```env
# Puerto
PORT=5000

# MongoDB (local o Atlas)
MONGODB_URI=mongodb://localhost:27017/hackaton-botbi
# O MongoDB Atlas:
# MONGODB_URI=mongodb+srv://usuario:password@cluster.mongodb.net/hackaton-botbi

# NewsAPI (obligatorio) - https://newsapi.org/
NEWSAPI_KEY=tu_newsapi_key

# Google Gemini AI (obligatorio) - https://makersuite.google.com/app/apikey
GEMINI_API_KEY=tu_gemini_key

# SendGrid (opcional) - https://sendgrid.com/
SENDGRID_API_KEY=tu_sendgrid_key
SENDGRID_FROM_EMAIL=tu_email@dominio.com
SENDGRID_FROM_NAME=NEW's Newsletter
```

### 3. Ejecutar

```bash
# Desarrollo (Frontend + Backend)
npm run dev

# Solo Frontend
npm run dev:next

# Solo Backend
npm run server:dev
```

Abre http://localhost:3000 en tu navegador.


---

## ⚙️ Configuración

### Obtener API Keys

#### NewsAPI
1. Ve a [newsapi.org](https://newsapi.org/)
2. Regístrate gratis (100 requests/día)
3. Copia tu API key

#### Google Gemini AI
1. Ve a [makersuite.google.com](https://makersuite.google.com/app/apikey)
2. Inicia sesión con Google
3. Crea una API Key
4. Cópiala

#### MongoDB Atlas
1. Ve a [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
2. Crea cuenta y cluster M0 (gratis)
3. Obtén la connection string
4. Agrega tu IP a la whitelist

#### SendGrid
1. Ve a [sendgrid.com](https://sendgrid.com/)
2. Regístrate (100 emails/día gratis)
3. Verifica tu email/dominio
4. Crea una API Key


---

## 📁 Estructura del Proyecto

```
HackatonBotbi/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── page.tsx            # Página principal
│   │   ├── layout.tsx          # Layout global
│   │   └── globals.css         # Estilos globales
│   │
│   ├── components/             # Componentes React
│   │   ├── Navbar.tsx          # Barra de navegación
│   │   ├── NewsCarousel.tsx    # Carrusel de noticias
│   │   ├── ArticleModal.tsx    # Modal de lectura
│   │   ├── CryptoSection.tsx   # Sección de criptos
│   │   ├── SubscribeModal.tsx  # Modal de suscripción
│   │   └── ContactModal.tsx    # Modal de contacto
│   │
│   ├── server.js               # API Express + cron jobs
│   └── newsletter.js           # Lógica del newsletter
│
├── public/                     # Archivos estáticos
├── .env                        # Variables de entorno (crear)
├── package.json
└── README.md
```

---


## 🎯 Funcionalidades Principales

### 1. Carrusel de Noticias con Carga Infinita

**Flujo:**
1. Carga inicial: 3 noticias desde MongoDB
2. Scroll al 80%: Carga más de la BD si hay disponibles
3. Si no hay más en BD: Obtiene desde NewsAPI, reescribe con IA y guarda
4. Botones de navegación dinámicos (aparecen solo si hay scroll)

### 2. Reescritura con IA

**Proceso:**
- Obtiene noticia de NewsAPI
- Traduce título al español (si es necesario)
- Reescribe contenido completamente con Gemini AI
- Mantiene solo hechos relevantes
- Genera texto 100% original (250-400 palabras)
- Guarda en MongoDB con UUID único

### 3. Newsletter Automatizado

**Características:**
- Envío diario automático a las 8:00 AM (configurable con cron)
- Selecciona las noticias más recientes
- Diseño responsive del email
- Gestión de suscriptores activos/inactivos
- Historial de envíos con estadísticas

### 4. Sistema de Caché

**Optimización:**
- Noticias se guardan en MongoDB tras reescritura
- Consultas posteriores usan datos cacheados
- Reduce llamadas a APIs externas
- Mejora performance y ahorra cuota


---

## 👨‍💻 Autor

**Alfredo Puentes**
- GitHub: [@AlfredooP](https://github.com/AlfredooP)
- Proyecto: [HackatonBotbi](https://github.com/AlfredooP/HackatonBotbi)

---

<div align="center">

**Desarrollado con ❤️ para el Hackaton Botbi © 2026**


</div>
