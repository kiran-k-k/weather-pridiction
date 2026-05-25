import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { dbQuery, dbRun } from './config/db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5005;
const ML_API_URL = process.env.ML_API_URL || 'http://localhost:5001';

app.use(cors());
app.use(express.json());

// Root status endpoint to confirm server health and list endpoints
app.get('/', (req, res) => {
  res.json({ 
    status: 'AetherCast Express API is running successfully', 
    endpoints: [
      '/api/weather/search', 
      '/api/weather/forecast', 
      '/api/history', 
      '/api/favorites', 
      '/api/ml-metrics'
    ] 
  });
});

// Helper function to get day of year
function getDayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
}

// 1. Geocoding search route (Open-Meteo Geocoding is free, keyless)
app.get('/api/weather/search', async (req, res) => {
  const { city } = req.query;
  if (!city) {
    return res.status(400).json({ error: 'City name parameter is required' });
  }

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5&language=en&format=json`;
    const response = await fetch(geoUrl);
    if (!response.ok) {
      throw new Error('Geocoding service unavailable');
    }
    const data = await response.json();
    res.json(data.results || []);
  } catch (error) {
    console.error('Search Geocoding Error:', error.message);
    res.status(500).json({ error: 'Failed to search for city coordinates' });
  }
});

// 2. Main forecast endpoint (combines Open-Meteo real-time data & Python ML prediction)
app.get('/api/weather/forecast', async (req, res) => {
  const { lat, lon, city } = req.query;
  if (!lat || !lon || !city) {
    return res.status(400).json({ error: 'Latitude, longitude, and city name are required' });
  }

  try {
    // Save to search history (SQLite)
    await dbRun(
      'INSERT INTO search_history (city_name, lat, lon) VALUES (?, ?, ?)',
      [city, parseFloat(lat), parseFloat(lon)]
    ).catch(err => console.error('Failed to save to search history:', err.message));

    // Fetch current weather + 2 past days (for ML lag features) from Open-Meteo
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,precipitation,weather_code&past_days=2&timezone=auto`;
    const weatherRes = await fetch(weatherUrl);
    
    if (!weatherRes.ok) {
      throw new Error(`Open-Meteo weather API returned status ${weatherRes.status}`);
    }
    
    const weatherData = await weatherRes.json();
    const current = weatherData.current;
    
    // Extract lag temperatures
    // past_days=2 gives us 48 hours of past hourly temperatures before today
    // We want temperature lag 1 (yesterday average) and lag 2 (2 days ago average)
    // Or we can just grab temperatures from 24 and 48 hours ago
    const hourlyHistory = weatherData.hourly || {};
    const hourlyTemps = hourlyHistory.temperature_2m || [];
    
    let tempLag1 = current.temperature_2m; // Default to current if not enough history
    let tempLag2 = current.temperature_2m;
    
    if (hourlyTemps.length >= 48) {
      // average of 0-24 hrs ago (2 days ago)
      const day2AgoTemps = hourlyTemps.slice(0, 24);
      tempLag2 = day2AgoTemps.reduce((sum, t) => sum + t, 0) / 24;
      
      // average of 24-48 hrs ago (yesterday)
      const day1AgoTemps = hourlyTemps.slice(24, 48);
      tempLag1 = day1AgoTemps.reduce((sum, t) => sum + t, 0) / 24;
    }

    const now = new Date();
    const dayOfYear = getDayOfYear(now);
    const month = now.getMonth() + 1; // 1-indexed

    // Format ML request payload
    const mlPayload = {
      city: city,
      lat: parseFloat(lat),
      lon: parseFloat(lon),
      current: {
        temp: current.temperature_2m,
        humidity: current.relative_humidity_2m,
        pressure: current.surface_pressure,
        wind_speed: current.wind_speed_10m,
        rain: current.precipitation > 0 ? 1 : 0,
        day_of_year: dayOfYear,
        month: month
      },
      temp_lag2: tempLag1 // Let's pass yesterday's average temp to serve as lag2 for the first prediction step
    };

    // Call ML Flask API
    let mlData = null;
    try {
      const mlRes = await fetch(`${ML_API_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mlPayload)
      });
      
      if (mlRes.ok) {
        mlData = await mlRes.json();
      } else {
        console.warn(`ML service returned status ${mlRes.status}`);
      }
    } catch (mlErr) {
      console.error('Failed to communicate with ML Flask API:', mlErr.message);
    }

    // Merge and return
    res.json({
      city: city,
      coordinates: { lat: parseFloat(lat), lon: parseFloat(lon) },
      current: {
        temp: current.temperature_2m,
        humidity: current.relative_humidity_2m,
        pressure: current.surface_pressure,
        wind_speed: current.wind_speed_10m,
        rain: current.precipitation > 0,
        weather_code: current.weather_code,
        time: current.time
      },
      ml_predictions: mlData ? mlData.predictions : null,
      ml_climate_template: mlData ? mlData.climate_template : 'Default',
      ml_metrics: mlData ? mlData.metrics : null
    });

  } catch (error) {
    console.error('Forecast Integration Error:', error.message);
    res.status(500).json({ error: 'Failed to retrieve combined weather forecast' });
  }
});

// 3. Search History endpoints
app.get('/api/history', async (req, res) => {
  try {
    const history = await dbQuery('SELECT * FROM search_history ORDER BY searched_at DESC LIMIT 10');
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Favorites endpoints
app.get('/api/favorites', async (req, res) => {
  try {
    const favorites = await dbQuery('SELECT * FROM favorites ORDER BY added_at DESC');
    res.json(favorites);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/favorites', async (req, res) => {
  const { city_name, lat, lon } = req.body;
  if (!city_name || !lat || !lon) {
    return res.status(400).json({ error: 'Missing required parameters (city_name, lat, lon)' });
  }

  try {
    const result = await dbRun(
      'INSERT INTO favorites (city_name, lat, lon) VALUES (?, ?, ?)',
      [city_name, parseFloat(lat), parseFloat(lon)]
    );
    res.status(201).json({ id: result.id, city_name, lat, lon });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'City is already in favorites' });
    }
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/favorites/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await dbRun('DELETE FROM favorites WHERE id = ?', [id]);
    res.json({ message: 'Removed from favorites' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Global ML metrics endpoint
app.get('/api/ml-metrics', async (req, res) => {
  try {
    const response = await fetch(`${ML_API_URL}/metrics`);
    if (!response.ok) {
      throw new Error(`ML microservice metrics status ${response.status}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error('Failed to fetch ML metrics:', error.message);
    res.status(502).json({ error: 'ML service unavailable' });
  }
});

app.listen(PORT, () => {
  console.log(`Express server running on http://localhost:${PORT}`);
});
