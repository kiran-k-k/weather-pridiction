import React, { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

// Register ChartJS modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const WeatherChart = ({ forecastData, isDarkMode }) => {
  const [activeTab, setActiveTab] = useState('temp');

  if (!forecastData || forecastData.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400">
        No forecast data to display.
      </div>
    );
  }

  // Generate labels (Day 1 to Day 7)
  const labels = forecastData.map(d => `Day ${d.day}`);

  // Base options for styling
  const gridColor = isDarkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.05)';
  const textColor = isDarkMode ? '#94a3b8' : '#475569';

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: {
          color: textColor,
          font: {
            family: 'Inter, sans-serif',
            size: 12,
            weight: '500'
          }
        }
      },
      tooltip: {
        backgroundColor: isDarkMode ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)',
        titleColor: isDarkMode ? '#fff' : '#0f172a',
        bodyColor: isDarkMode ? '#cbd5e1' : '#334155',
        borderColor: isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.1)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        bodyFont: {
          family: 'Inter, sans-serif'
        },
        titleFont: {
          family: 'Outfit, sans-serif',
          weight: 'bold'
        }
      }
    },
    scales: {
      x: {
        grid: {
          color: gridColor,
          drawBorder: false
        },
        ticks: {
          color: textColor,
          font: {
            family: 'Inter, sans-serif'
          }
        }
      },
      y: {
        grid: {
          color: gridColor,
          drawBorder: false
        },
        ticks: {
          color: textColor,
          font: {
            family: 'Inter, sans-serif'
          }
        }
      }
    }
  };

  // Temperature chart dataset
  const tempChartData = {
    labels,
    datasets: [
      {
        fill: true,
        label: 'Predicted Temp (°C)',
        data: forecastData.map(d => d.temp),
        borderColor: 'rgb(249, 115, 22)', // Orange
        backgroundColor: (context) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 300);
          gradient.addColorStop(0, 'rgba(249, 115, 22, 0.35)');
          gradient.addColorStop(1, 'rgba(249, 115, 22, 0.0)');
          return gradient;
        },
        tension: 0.4,
        borderWidth: 3,
        pointBackgroundColor: 'rgb(249, 115, 22)',
        pointHoverRadius: 6,
        pointHoverBorderWidth: 2
      }
    ]
  };

  // Rainfall Probability dataset
  const rainChartData = {
    labels,
    datasets: [
      {
        fill: true,
        label: 'Rain Probability (%)',
        data: forecastData.map(d => d.rain_probability),
        borderColor: 'rgb(59, 130, 246)', // Blue
        backgroundColor: (context) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 300);
          gradient.addColorStop(0, 'rgba(59, 130, 246, 0.35)');
          gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
          return gradient;
        },
        borderWidth: 2,
        borderRadius: 6,
        barPercentage: 0.5
      }
    ]
  };

  // Humidity and Wind Speed datasets
  const humidityWindData = {
    labels,
    datasets: [
      {
        label: 'Humidity (%)',
        data: forecastData.map(d => d.humidity),
        borderColor: 'rgb(16, 185, 129)', // Emerald green
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.4,
        borderWidth: 2.5,
        yAxisID: 'y'
      },
      {
        label: 'Wind Speed (km/h)',
        data: forecastData.map(d => d.wind_speed),
        borderColor: 'rgb(139, 92, 246)', // Purple
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        tension: 0.4,
        borderWidth: 2.5,
        yAxisID: 'y1'
      }
    ]
  };

  const humidityWindOptions = {
    ...commonOptions,
    scales: {
      ...commonOptions.scales,
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        title: {
          display: true,
          text: 'Humidity (%)',
          color: textColor
        },
        grid: {
          color: gridColor
        },
        ticks: { color: textColor }
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        title: {
          display: true,
          text: 'Wind (km/h)',
          color: textColor
        },
        grid: {
          drawOnChartArea: false // prevent grid line overlap
        },
        ticks: { color: textColor }
      }
    }
  };

  return (
    <div className="flex flex-col h-full w-full">
      {/* Chart Navigation Tabs */}
      <div className="flex space-x-2 border-b border-slate-200/10 pb-4 mb-4">
        <button
          onClick={() => setActiveTab('temp')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
            activeTab === 'temp'
              ? 'bg-orange-500/10 text-orange-400 border border-orange-500/30 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
          }`}
        >
          Temperature Prediction
        </button>
        <button
          onClick={() => setActiveTab('rain')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
            activeTab === 'rain'
              ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
          }`}
        >
          Rainfall Probability
        </button>
        <button
          onClick={() => setActiveTab('humwind')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
            activeTab === 'humwind'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
          }`}
        >
          Humidity & Wind
        </button>
      </div>

      {/* Chart Canvas Area */}
      <div className="relative flex-grow h-72 md:h-80 w-full">
        {activeTab === 'temp' && (
          <Line data={tempChartData} options={commonOptions} />
        )}
        {activeTab === 'rain' && (
          <Bar data={rainChartData} options={commonOptions} />
        )}
        {activeTab === 'humwind' && (
          <Line data={humidityWindData} options={humidityWindOptions} />
        )}
      </div>
    </div>
  );
};

export default WeatherChart;
