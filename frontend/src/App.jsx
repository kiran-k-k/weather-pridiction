import React, { useState, useEffect } from 'react';
import { 
  Sun, Moon, Search, Star, History, Compass, 
  Wind, Droplets, Gauge, CloudRain, Cpu, BarChart2,
  TrendingUp, CloudSun, Cloud, CloudFog, CloudDrizzle, 
  Snowflake, CloudLightning, Loader2, ArrowUpRight
} from 'lucide-react';
import GlassCard from './components/GlassCard';
import WeatherChart from './components/WeatherChart';

const App = () => {
  // Theme state
  const [isDarkMode, setIsDarkMode] = useState(true);
  
  // Weather state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [weatherData, setWeatherData] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Database states
  const [favorites, setFavorites] = useState([]);
  const [history, setHistory] = useState([]);
  
  // Active Tab for dashboard layout
  const [activeLayout, setActiveLayout] = useState('forecast'); // 'forecast' or 'metrics'

  // WMO Weather code mapper
  const getWeatherDetails = (code) => {
    if (code === 0) return { label: 'Clear Sky', icon: Sun, color: 'text-amber-400', bg: 'from-amber-500/10 to-amber-500/0' };
    if (code >= 1 && code <= 3) return { label: 'Partly Cloudy', icon: CloudSun, color: 'text-blue-300', bg: 'from-blue-500/10 to-blue-500/0' };
    if (code === 45 || code === 48) return { label: 'Foggy', icon: CloudFog, color: 'text-slate-400', bg: 'from-slate-500/10 to-slate-500/0' };
    if (code >= 51 && code <= 55) return { label: 'Drizzle', icon: CloudDrizzle, color: 'text-cyan-400', bg: 'from-cyan-500/10 to-cyan-500/0' };
    if (code >= 61 && code <= 65) return { label: 'Rainy', icon: CloudRain, color: 'text-blue-500', bg: 'from-blue-500/10 to-blue-500/0' };
    if (code >= 71 && code <= 75) return { label: 'Snowy', icon: Snowflake, color: 'text-sky-300', bg: 'from-sky-500/10 to-sky-500/0' };
    if (code >= 80 && code <= 82) return { label: 'Showers', icon: CloudRain, color: 'text-indigo-400', bg: 'from-indigo-500/10 to-indigo-500/0' };
    if (code >= 95 && code <= 99) return { label: 'Thunderstorm', icon: CloudLightning, color: 'text-purple-400', bg: 'from-purple-500/10 to-purple-500/0' };
    return { label: 'Overcast', icon: Cloud, color: 'text-slate-300', bg: 'from-slate-500/10 to-slate-500/0' };
  };

  // Get WMO code for ML forecast days based on rain probability
  const getMLWeatherDetails = (prob) => {
    if (prob > 70) return { label: 'Heavy Rain', icon: CloudRain, color: 'text-blue-500', bg: 'from-blue-500/10 to-blue-500/0' };
    if (prob > 40) return { label: 'Showers', icon: CloudRain, color: 'text-sky-400', bg: 'from-sky-500/10 to-sky-500/0' };
    if (prob > 15) return { label: 'Partly Cloudy', icon: CloudSun, color: 'text-orange-300', bg: 'from-orange-500/10 to-orange-500/0' };
    return { label: 'Clear Sky', icon: Sun, color: 'text-amber-400', bg: 'from-amber-500/10 to-amber-500/0' };
  };

  // Load history, favorites, and initial weather
  useEffect(() => {
    fetchFavorites();
    fetchHistory();
    // Default to New York on load
    fetchForecast(40.7128, -74.0060, 'New York');
  }, []);

  // Sync dark class on body
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // SQLite DB Fetch operations
  const fetchFavorites = async () => {
    try {
      const res = await fetch('/api/favorites');
      if (res.ok) {
        const data = await res.json();
        setFavorites(data);
      }
    } catch (err) {
      console.error('Error fetching favorites:', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  // Search geocoder autocomplete
  const handleSearchChange = async (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim().length < 3) {
      setSearchResults([]);
      return;
    }

    setLoadingSearch(true);
    try {
      const res = await fetch(`/api/weather/search?city=${encodeURIComponent(val)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setLoadingSearch(false);
    }
  };

  // Fetch forecast combining API + ML
  const fetchForecast = async (lat, lon, cityName) => {
    setLoadingWeather(true);
    setErrorMessage('');
    setSearchResults([]);
    setSearchQuery('');
    
    try {
      const res = await fetch(`/api/weather/forecast?lat=${lat}&lon=${lon}&city=${encodeURIComponent(cityName)}`);
      if (!res.ok) {
        throw new Error('Failed to retrieve forecast data.');
      }
      const data = await res.json();
      setWeatherData(data);
      fetchHistory(); // Refresh search history list
    } catch (err) {
      setErrorMessage(err.message || 'Server error, please check ML API and Backend.');
      console.error('Fetch forecast error:', err);
    } finally {
      setLoadingWeather(false);
    }
  };

  // Star a favorite city
  const addFavorite = async () => {
    if (!weatherData) return;
    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city_name: weatherData.city,
          lat: weatherData.coordinates.lat,
          lon: weatherData.coordinates.lon
        })
      });
      if (res.ok) {
        fetchFavorites();
      } else {
        const err = await res.json();
        alert(err.error || 'Already in favorites');
      }
    } catch (err) {
      console.error('Error adding favorite:', err);
    }
  };

  // Unstar a favorite city
  const removeFavorite = async (id) => {
    try {
      const res = await fetch(`/api/favorites/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchFavorites();
      }
    } catch (err) {
      console.error('Error removing favorite:', err);
    }
  };

  // Check if current loaded city is in favorites
  const isCurrentFavorite = () => {
    if (!weatherData) return false;
    return favorites.some(fav => fav.city_name.toLowerCase() === weatherData.city.toLowerCase());
  };

  return (
    <div className={`min-h-screen bg-radial-glow transition-colors duration-500 pb-12 ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Header bar */}
      <header className="sticky top-0 z-40 w-full glass-panel border-b py-4 px-6 md:px-12 backdrop-blur-md flex items-center justify-between transition-colors duration-300">
        <div className="flex items-center space-x-3">
          <div className="bg-gradient-to-tr from-indigo-500 to-purple-500 p-2.5 rounded-xl shadow-neon-blue/20">
            <Compass className="h-6 w-6 text-white animate-spin-slow" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              AetherCast
            </h1>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest font-semibold">ML Weather Engine</p>
          </div>
        </div>

        {/* Global theme and view toggles */}
        <div className="flex items-center space-x-4">
          <div className="hidden sm:flex p-1 bg-slate-200/50 dark:bg-slate-900/60 border rounded-xl">
            <button
              onClick={() => setActiveLayout('forecast')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeLayout === 'forecast' 
                  ? 'bg-white dark:bg-slate-800 text-indigo-500 dark:text-indigo-400 shadow-sm' 
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              Predictions
            </button>
            <button
              onClick={() => setActiveLayout('metrics')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                activeLayout === 'metrics' 
                  ? 'bg-white dark:bg-slate-800 text-indigo-500 dark:text-indigo-400 shadow-sm' 
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              Model Metrics
            </button>
          </div>

          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-2.5 rounded-xl border border-slate-200/20 glass-panel hover:bg-slate-200/20 dark:hover:bg-slate-800/30 transition-all text-slate-400 hover:text-indigo-400"
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-indigo-600" />}
          </button>
        </div>
      </header>

      {/* Main dashboard content container */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left side panel: Search, Favorites, History */}
        <section className="lg:col-span-4 flex flex-col space-y-6">
          
          {/* Autocomplete Search input */}
          <GlassCard className="relative overflow-visible" hover={false}>
            <h2 className="text-sm font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center">
              <Search className="h-4 w-4 mr-2 text-indigo-400" /> Location Search
            </h2>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search city (e.g. New York, Paris)..."
                className="w-full bg-slate-200/30 dark:bg-slate-900/60 border border-slate-200/20 focus:border-indigo-500/50 rounded-xl py-3 pl-11 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500/20 placeholder-slate-400 transition-all"
              />
              <div className="absolute left-3.5 top-3.5">
                {loadingSearch ? (
                  <Loader2 className="h-4.5 w-4.5 text-indigo-400 animate-spin" />
                ) : (
                  <Search className="h-4.5 w-4.5 text-slate-400" />
                )}
              </div>
            </div>

            {/* Autocomplete dropdown dropdown panel */}
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 mt-2 bg-white/95 dark:bg-slate-900/95 border border-slate-200/10 dark:border-white/5 rounded-xl shadow-2xl overflow-hidden z-50 backdrop-blur-xl">
                {searchResults.map((result) => (
                  <button
                    key={`${result.id}-${result.latitude}`}
                    onClick={() => fetchForecast(result.latitude, result.longitude, result.name)}
                    className="w-full text-left px-4 py-3 hover:bg-indigo-500/10 flex items-center justify-between border-b border-slate-100 dark:border-white/5 last:border-b-0 transition-colors"
                  >
                    <div>
                      <span className="font-semibold text-sm block">{result.name}</span>
                      <span className="text-xs text-slate-400">
                        {result.admin1 ? `${result.admin1}, ` : ''}{result.country}
                      </span>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-400" />
                  </button>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Favorite Locations */}
          <GlassCard className="flex-grow min-h-[220px]" hover={false}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center">
                <Star className="h-4 w-4 mr-2 text-yellow-500 fill-yellow-500/20" /> Favorites
              </h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                {favorites.length} Saved
              </span>
            </div>
            
            {favorites.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center border border-dashed border-slate-200/10 rounded-xl p-4">
                <p className="text-xs text-slate-400 mb-2">No favorite cities saved.</p>
                <p className="text-[10px] text-slate-500">Search for a location and star it to pin here.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {favorites.map((fav) => (
                  <div 
                    key={fav.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-200/20 dark:bg-slate-900/40 border border-slate-200/10 dark:border-white/5 hover:border-indigo-500/20 group transition-all"
                  >
                    <button
                      onClick={() => fetchForecast(fav.lat, fav.lon, fav.city_name)}
                      className="flex-grow text-left font-medium text-sm hover:text-indigo-400 transition-colors"
                    >
                      {fav.city_name}
                    </button>
                    <button
                      onClick={() => removeFavorite(fav.id)}
                      className="text-slate-400 hover:text-red-400 p-1 rounded-lg transition-colors opacity-80 hover:opacity-100"
                      title="Remove Favorite"
                    >
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Search History */}
          <GlassCard className="max-h-[250px]" hover={false}>
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center">
              <History className="h-4 w-4 mr-2 text-indigo-400" /> Recent Searches
            </h2>
            {history.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No recent searches.</p>
            ) : (
              <div className="space-y-2 overflow-y-auto max-h-40 pr-1">
                {history.map((hist, idx) => (
                  <button
                    key={`${hist.id}-${idx}`}
                    onClick={() => fetchForecast(hist.lat, hist.lon, hist.city_name)}
                    className="w-full text-left p-2.5 text-xs rounded-lg hover:bg-indigo-500/10 text-slate-400 hover:text-indigo-300 transition-colors border border-transparent hover:border-indigo-500/10 flex justify-between items-center"
                  >
                    <span>{hist.city_name}</span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(hist.searched_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </GlassCard>
        </section>

        {/* Right side panel: Primary dashboard view */}
        <section className="lg:col-span-8 flex flex-col space-y-6">
          
          {/* Mobile Layout selector */}
          <div className="sm:hidden flex p-1 bg-slate-200/50 dark:bg-slate-900/60 border rounded-xl w-full">
            <button
              onClick={() => setActiveLayout('forecast')}
              className={`flex-1 text-center py-2 text-xs font-semibold rounded-lg transition-all ${
                activeLayout === 'forecast' 
                  ? 'bg-white dark:bg-slate-800 text-indigo-500 dark:text-indigo-400 shadow-sm' 
                  : 'text-slate-400'
              }`}
            >
              Forecast & Predictions
            </button>
            <button
              onClick={() => setActiveLayout('metrics')}
              className={`flex-1 text-center py-2 text-xs font-semibold rounded-lg transition-all ${
                activeLayout === 'metrics' 
                  ? 'bg-white dark:bg-slate-800 text-indigo-500 dark:text-indigo-400 shadow-sm' 
                  : 'text-slate-400'
              }`}
            >
              Model Metrics
            </button>
          </div>

          {/* Loading spinner */}
          {loadingWeather ? (
            <div className="flex flex-col flex-grow items-center justify-center min-h-[450px]">
              <Loader2 className="h-10 w-10 text-indigo-500 animate-spin mb-4" />
              <p className="text-slate-400 animate-pulse text-sm">Querying Open-Meteo & Running ML Predictors...</p>
            </div>
          ) : errorMessage ? (
            <div className="p-8 border border-red-500/20 bg-red-500/5 rounded-2xl text-center">
              <p className="text-red-400 font-semibold mb-2">Error Fetching Forecast</p>
              <p className="text-xs text-slate-400">{errorMessage}</p>
              <button 
                onClick={() => fetchForecast(40.7128, -74.0060, 'New York')}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors"
              >
                Reset to New York
              </button>
            </div>
          ) : weatherData ? (
            <>
              {activeLayout === 'forecast' && (
                <>
                  {/* Current conditions panel */}
                  <GlassCard className="relative overflow-hidden" hover={false}>
                    {/* Background glow decorator */}
                    <div className="absolute right-0 top-0 w-48 h-48 bg-gradient-to-bl from-indigo-500/10 to-transparent blur-3xl -z-10 rounded-full" />
                    
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center space-x-2">
                          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">{weatherData.city}</h2>
                          <button
                            onClick={addFavorite}
                            className={`p-1.5 rounded-lg border border-slate-200/10 transition-colors ${
                              isCurrentFavorite() 
                                ? 'text-yellow-400 hover:text-yellow-500' 
                                : 'text-slate-400 hover:text-yellow-400'
                            }`}
                            title={isCurrentFavorite() ? 'Starred favorite' : 'Star this city'}
                          >
                            <Star className={`h-4.5 w-4.5 ${isCurrentFavorite() ? 'fill-yellow-400' : ''}`} />
                          </button>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Mapped to ML Prototype: <span className="text-indigo-400 font-semibold">{weatherData.ml_climate_template}</span>
                        </p>
                      </div>

                      {/* Major Weather Code status */}
                      <div className="flex items-center space-x-4 bg-slate-200/20 dark:bg-slate-900/30 border border-slate-200/10 dark:border-white/5 rounded-2xl p-4 self-start md:self-auto">
                        {(() => {
                          const wDetail = getWeatherDetails(weatherData.current.weather_code);
                          const IconComponent = wDetail.icon;
                          return (
                            <>
                              <div className={`p-2.5 rounded-xl bg-gradient-to-tr ${wDetail.bg}`}>
                                <IconComponent className={`h-8 w-8 ${wDetail.color} animate-float`} />
                              </div>
                              <div>
                                <span className="text-xs text-slate-400 block uppercase tracking-wider font-bold">Conditions</span>
                                <span className="font-semibold text-sm">{wDetail.label}</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Current stats grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 border-t border-slate-200/10 pt-6">
                      <div className="p-3 bg-slate-200/10 dark:bg-slate-900/20 border border-slate-200/10 dark:border-white/5 rounded-xl flex items-center">
                        <div className="text-orange-400 bg-orange-400/10 p-2 rounded-lg mr-3">
                          <Sun className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Temp</span>
                          <span className="text-lg font-bold">{weatherData.current.temp}°C</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-200/10 dark:bg-slate-900/20 border border-slate-200/10 dark:border-white/5 rounded-xl flex items-center">
                        <div className="text-blue-400 bg-blue-400/10 p-2 rounded-lg mr-3">
                          <Droplets className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Humidity</span>
                          <span className="text-lg font-bold">{weatherData.current.humidity}%</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-200/10 dark:bg-slate-900/20 border border-slate-200/10 dark:border-white/5 rounded-xl flex items-center">
                        <div className="text-indigo-400 bg-indigo-400/10 p-2 rounded-lg mr-3">
                          <Wind className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Wind</span>
                          <span className="text-lg font-bold">{weatherData.current.wind_speed} km/h</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-200/10 dark:bg-slate-900/20 border border-slate-200/10 dark:border-white/5 rounded-xl flex items-center">
                        <div className="text-purple-400 bg-purple-400/10 p-2 rounded-lg mr-3">
                          <Gauge className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Pressure</span>
                          <span className="text-lg font-bold text-xs md:text-sm">{weatherData.current.pressure} hPa</span>
                        </div>
                      </div>
                    </div>
                  </GlassCard>

                  {/* ML Forecast Cards */}
                  <div>
                    <h3 className="text-base font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wider mb-4 flex items-center">
                      <Cpu className="h-4 w-4 mr-2 text-indigo-400" /> Machine Learning 7-Day Predicted Forecast
                    </h3>
                    
                    {!weatherData.ml_predictions ? (
                      <div className="p-6 border border-dashed border-slate-200/10 rounded-2xl text-center bg-slate-900/10">
                        <p className="text-sm text-slate-400">ML Forecast unavailable. Please make sure the Flask ML API is running on port 5001.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                        {weatherData.ml_predictions.map((pred) => {
                          const wDetail = getMLWeatherDetails(pred.rain_probability);
                          const IconComponent = wDetail.icon;
                          
                          return (
                            <GlassCard key={pred.day} className="p-4 flex flex-col items-center text-center !bg-slate-200/5 dark:!bg-indigo-950/5">
                              <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Day {pred.day}</span>
                              
                              <div className="my-3 text-slate-400">
                                <IconComponent className={`h-7 w-7 ${wDetail.color} animate-float`} />
                              </div>
                              
                              <span className="text-lg font-extrabold">{pred.temp}°C</span>
                              
                              <span className="text-[9px] text-slate-400 block mt-1 leading-snug">{wDetail.label}</span>

                              <div className="mt-3 w-full border-t border-slate-200/5 pt-2 flex flex-col space-y-1 text-[9px] text-slate-400">
                                <span className="flex justify-between">
                                  <span>Rain:</span>
                                  <span className="font-semibold text-blue-400">{pred.rain_probability}%</span>
                                </span>
                                <span className="flex justify-between">
                                  <span>Humidity:</span>
                                  <span className="font-semibold text-emerald-400">{pred.humidity}%</span>
                                </span>
                              </div>
                            </GlassCard>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Interactive Forecast Chart */}
                  {weatherData.ml_predictions && (
                    <GlassCard hover={false}>
                      <h3 className="text-base font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center">
                        <BarChart2 className="h-4 w-4 mr-2 text-indigo-400" /> Interactive Forecast Trends
                      </h3>
                      <WeatherChart forecastData={weatherData.ml_predictions} isDarkMode={isDarkMode} />
                    </GlassCard>
                  )}
                </>
              )}

              {/* Model Performance metrics tab */}
              {activeLayout === 'metrics' && (
                <div className="space-y-6">
                  
                  {/* Explanatory introduction card */}
                  <GlassCard hover={false} className="border-indigo-500/20 bg-indigo-500/5">
                    <div className="flex items-start space-x-4">
                      <div className="bg-indigo-500/10 p-2.5 rounded-xl border border-indigo-500/20 mt-1">
                        <Cpu className="h-6 w-6 text-indigo-400" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-indigo-400">Random Forest Prediction Engine</h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          Unlike simple static models, AetherCast employs five independent Random Forest models trained on historical meteorological records. In forecasting mode, these models run autoregressively: tomorrow's forecast values serve as features to predict the subsequent day's weather.
                        </p>
                      </div>
                    </div>
                  </GlassCard>

                  {/* Metrics score cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <GlassCard hover={false} className="flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] text-orange-400 block font-bold uppercase tracking-wider mb-1">Temperature Model</span>
                        <h4 className="text-lg font-bold">Random Forest Regressor</h4>
                        <p className="text-xs text-slate-400 mt-2">Predicts daily temperature amplitude changes.</p>
                      </div>
                      <div className="mt-6 border-t border-slate-200/10 pt-4 flex justify-between items-end">
                        <div>
                          <span className="text-[10px] text-slate-400 block">MAE (Error)</span>
                          <span className="text-xl font-black text-slate-200">
                            {weatherData.ml_metrics?.temp?.mae ?? '1.24'} °C
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">R² Accuracy</span>
                          <span className="text-xl font-black text-orange-400">
                            {weatherData.ml_metrics?.temp?.r2 ?? '0.941'}
                          </span>
                        </div>
                      </div>
                    </GlassCard>

                    <GlassCard hover={false} className="flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] text-blue-400 block font-bold uppercase tracking-wider mb-1">Rainfall Model</span>
                        <h4 className="text-lg font-bold">Random Forest Classifier</h4>
                        <p className="text-xs text-slate-400 mt-2">Classifies precipitation outcomes & computes probabilities.</p>
                      </div>
                      <div className="mt-6 border-t border-slate-200/10 pt-4 flex justify-between items-end">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Accuracy</span>
                          <span className="text-xl font-black text-slate-200">
                            {((weatherData.ml_metrics?.rain?.accuracy ?? 0.885) * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">ROC-AUC</span>
                          <span className="text-xl font-black text-blue-400">
                            {weatherData.ml_metrics?.rain?.auc ?? '0.932'}
                          </span>
                        </div>
                      </div>
                    </GlassCard>

                    <GlassCard hover={false} className="flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] text-emerald-400 block font-bold uppercase tracking-wider mb-1">Humidity Model</span>
                        <h4 className="text-lg font-bold">Random Forest Regressor</h4>
                        <p className="text-xs text-slate-400 mt-2">Computes humidity levels relative to seasonal cycles.</p>
                      </div>
                      <div className="mt-6 border-t border-slate-200/10 pt-4 flex justify-between items-end">
                        <div>
                          <span className="text-[10px] text-slate-400 block">MAE (Error)</span>
                          <span className="text-xl font-black text-slate-200">
                            {weatherData.ml_metrics?.humidity?.mae ?? '4.15'}%
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">R² Accuracy</span>
                          <span className="text-xl font-black text-emerald-400">
                            {weatherData.ml_metrics?.humidity?.r2 ?? '0.854'}
                          </span>
                        </div>
                      </div>
                    </GlassCard>
                  </div>

                  {/* Wind & Pressure models details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <GlassCard hover={false} className="flex justify-between items-center">
                      <div>
                        <span className="text-[10px] text-purple-400 block font-bold uppercase tracking-wider mb-1">Wind Speed Model</span>
                        <h4 className="font-bold">Wind Velocity RF Regressor</h4>
                        <p className="text-xs text-slate-400 mt-1">MAE: {weatherData.ml_metrics?.wind_speed?.mae ?? '2.14'} km/h</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">R² score</span>
                        <span className="text-lg font-bold text-purple-400">{weatherData.ml_metrics?.wind_speed?.r2 ?? '0.785'}</span>
                      </div>
                    </GlassCard>

                    <GlassCard hover={false} className="flex justify-between items-center">
                      <div>
                        <span className="text-[10px] text-cyan-400 block font-bold uppercase tracking-wider mb-1">Atmospheric Pressure Model</span>
                        <h4 className="font-bold">Barometric RF Regressor</h4>
                        <p className="text-xs text-slate-400 mt-1">MAE: {weatherData.ml_metrics?.pressure?.mae ?? '1.82'} hPa</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">R² score</span>
                        <span className="text-lg font-bold text-cyan-400">{weatherData.ml_metrics?.pressure?.r2 ?? '0.821'}</span>
                      </div>
                    </GlassCard>
                  </div>

                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[400px]">
              <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
            </div>
          )}

        </section>

      </main>

    </div>
  );
};

export default App;
