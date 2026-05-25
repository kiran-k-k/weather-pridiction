# AetherCast 🔮

AetherCast is a modern, responsive **Weather Prediction Web Application** that forecasts future weather patterns (temperature, humidity, wind speed, pressure, and rain) using customized **Machine Learning models** (Random Forest) instead of AI chat features. 

The application utilizes the keyless **Open-Meteo API** to fetch current local conditions and past weather lag stats, passes them to a localized **Flask ML microservice**, and renders the results on a futuristic, glassmorphic **React dashboard** complete with interactive trend charts.

---

## 🚀 Key Features

- **City-Based Autocomplete**: Quickly search for any global city using integrated geocoding.
- **Autoregressive ML Forecast**: Predicts weather values dynamically for 7 days ahead using five independent Random Forest models.
- **Model Analytics Panel**: Displays real-time validation metrics (MAE & $R^2$ scores) representing model performance.
- **SQLite Favorites & History**: Save favorite locations and review search logs locally (powered by Express + SQLite).
- **Interactive Multi-Axis Graphs**: Compare forecast trends dynamically with Chart.js.
- **Glassmorphism UI**: Beautiful theme support (Dark/Light modes) with smooth animations and layout states.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React (Vite), Tailwind CSS, Chart.js (`react-chartjs-2`), Lucide Icons |
| **Backend** | Node.js, Express, SQLite (`sqlite3`) |
| **Machine Learning** | Python, Flask, scikit-learn, Pandas, NumPy, Joblib |

---

## 📁 Repository Structure

```
├── backend/                  # Node.js/Express API server
│   ├── config/               # SQLite database client initialization
│   ├── database.db           # SQLite local storage file (auto-generated)
│   └── server.js             # API routes (Search, Forecast, Favorites, History)
├── frontend/                 # Vite/React UI SPA
│   ├── src/
│   │   ├── components/       # WeatherChart, GlassCard wrappers
│   │   ├── App.jsx           # Dashboard container and state
│   │   └── index.css         # Tailwind directives & glow effects
│   └── tailwind.config.js    # Custom visual design theme
├── ml/                       # Python ML Service
│   ├── models/               # Serialized Random Forest regressors/classifiers
│   ├── app.py                # Flask prediction and model metrics endpoints
│   ├── train.py              # Weather generator & model training runner
│   └── requirements.txt      # Python dependencies
├── package.json              # Root npm script runner
└── README.md
```

---

## 📦 Installation & Setup

### Prerequisites
- **Node.js** (v18+)
- **Python** (v3.9+)

### Step-by-Step Run Instructions

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/kiran-k-k/weather-pridiction.git
   cd weather-pridiction
   ```

2. **Install NPM dependencies** (root, frontend, and backend):
   ```bash
   npm run install:all
   ```

3. **Configure Python Virtual Environment & Install requirements**:
   ```bash
   npm run ml:setup
   ```

4. **Train the ML Models**:
   ```bash
   npm run ml:train
   ```

5. **Start Dev Servers Concurrently**:
   ```bash
   npm run dev
   ```

Once started:
- Open your browser to **http://localhost:3000** to view the frontend dashboard.
- Backend runs on **http://localhost:5005**
- ML service runs on **http://localhost:5001**
