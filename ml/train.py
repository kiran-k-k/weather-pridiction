import os
import json
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.metrics import mean_absolute_error, r2_score, accuracy_score, roc_auc_score
import joblib

# Set random seed for reproducibility
np.random.seed(42)

# Directory to save models
os.makedirs("ml/models", exist_ok=True)

# List of cities with climate parameters: (base_temp, temp_amplitude, peak_day, base_humidity, wind_mean, rain_prob)
CITIES = {
    "New York": (12, 13, 200, 65, 12, 0.3),
    "London": (10, 8, 205, 75, 14, 0.4),
    "Tokyo": (15, 11, 210, 70, 10, 0.35),
    "Sydney": (18, 5, 20, 68, 15, 0.25),  # Southern hemisphere (peak temp in Jan)
    "Cairo": (22, 10, 200, 50, 11, 0.05)
}

def generate_synthetic_data(num_years=8):
    print("Generating synthetic historical weather dataset...")
    date_range = pd.date_range(start="2018-01-01", periods=365 * num_years, freq="D")
    
    all_data = []
    
    for city, params in CITIES.items():
        base_temp, temp_amplitude, peak_day, base_humidity, wind_mean, rain_base_prob = params
        
        city_data = []
        for d in date_range:
            day_of_year = d.dayofyear
            month = d.month
            
            # 1. Temperature modeling (Seasonal sine wave + random noise)
            seasonal_effect = np.cos(2 * np.pi * (day_of_year - peak_day) / 365.25)
            year_trend = (d.year - 2018) * 0.04
            temp = base_temp + temp_amplitude * seasonal_effect + year_trend + np.random.normal(0, 2.0)
            
            # 2. Pressure modeling (inverse to rain, minor seasonal variation)
            pressure = 1013.25 - 5 * seasonal_effect + np.random.normal(0, 4.0)
            
            # 3. Humidity modeling (inversely correlated with temp, plus noise)
            humidity = base_humidity - 0.8 * (temp - base_temp) + np.random.normal(0, 5.0)
            humidity = np.clip(humidity, 20, 100)
            
            # 4. Rain probability (depends on humidity and pressure)
            rain_prob = rain_base_prob + (humidity - 60) * 0.01 - (pressure - 1013.25) * 0.02
            rain_prob = np.clip(rain_prob, 0.01, 0.95)
            
            rain = 1 if np.random.rand() < rain_prob else 0
            if rain == 1:
                rain_amount = np.random.exponential(8.0)
                humidity = np.clip(humidity + 15, 60, 100) # Rain increases humidity
            else:
                rain_amount = 0.0
                
            # 5. Wind Speed (random walk + seasonal peaks)
            wind_speed = np.abs(wind_mean + 4 * seasonal_effect + np.random.normal(0, 3.0))
            
            city_data.append({
                "date": d,
                "city": city,
                "temp": round(temp, 1),
                "humidity": int(round(humidity)),
                "pressure": round(pressure, 1),
                "wind_speed": round(wind_speed, 1),
                "rain": rain,
                "rain_amount": round(rain_amount, 1),
                "day_of_year": day_of_year,
                "month": month
            })
            
        all_data.extend(city_data)
        
    df = pd.DataFrame(all_data)
    print(f"Dataset generated. Total rows: {len(df)}")
    return df

def engineer_features(df):
    print("Engineering lag features for time-series forecasting...")
    df = df.sort_values(by=["city", "date"]).reset_index(drop=True)
    
    df["temp_lag1"] = df.groupby("city")["temp"].shift(1)
    df["temp_lag2"] = df.groupby("city")["temp"].shift(2)
    df["humidity_lag1"] = df.groupby("city")["humidity"].shift(1)
    df["pressure_lag1"] = df.groupby("city")["pressure"].shift(1)
    df["wind_speed_lag1"] = df.groupby("city")["wind_speed"].shift(1)
    df["rain_lag1"] = df.groupby("city")["rain"].shift(1)
    
    df = df.dropna().reset_index(drop=True)
    return df

def train_models():
    raw_df = generate_synthetic_data()
    df = engineer_features(raw_df)
    
    df_encoded = pd.get_dummies(df, columns=["city"], drop_first=False)
    
    city_cols = [c for c in df_encoded.columns if c.startswith("city_")]
    features = [
        "day_of_year", "month",
        "temp_lag1", "temp_lag2",
        "humidity_lag1", "pressure_lag1",
        "wind_speed_lag1", "rain_lag1"
    ] + city_cols
    
    X = df_encoded[features]
    
    metrics = {}
    
    # Train Temperature Model
    print("Training Temperature Model...")
    y_temp = df_encoded["temp"]
    X_train, X_test, y_train, y_test = train_test_split(X, y_temp, test_size=0.2, random_state=42)
    temp_model = RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42)
    temp_model.fit(X_train, y_train)
    temp_pred = temp_model.predict(X_test)
    metrics["temp"] = {
        "mae": round(mean_absolute_error(y_test, temp_pred), 3),
        "r2": round(r2_score(y_test, temp_pred), 3)
    }
    joblib.dump(temp_model, "ml/models/temp_model.pkl")
    
    # Train Humidity Model
    print("Training Humidity Model...")
    y_hum = df_encoded["humidity"]
    X_train, X_test, y_train, y_test = train_test_split(X, y_hum, test_size=0.2, random_state=42)
    hum_model = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42)
    hum_model.fit(X_train, y_train)
    hum_pred = hum_model.predict(X_test)
    metrics["humidity"] = {
        "mae": round(mean_absolute_error(y_test, hum_pred), 3),
        "r2": round(r2_score(y_test, hum_pred), 3)
    }
    joblib.dump(hum_model, "ml/models/humidity_model.pkl")
    
    # Train Wind Speed Model
    print("Training Wind Speed Model...")
    y_wind = df_encoded["wind_speed"]
    X_train, X_test, y_train, y_test = train_test_split(X, y_wind, test_size=0.2, random_state=42)
    wind_model = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42)
    wind_model.fit(X_train, y_train)
    wind_pred = wind_model.predict(X_test)
    metrics["wind_speed"] = {
        "mae": round(mean_absolute_error(y_test, wind_pred), 3),
        "r2": round(r2_score(y_test, wind_pred), 3)
    }
    joblib.dump(wind_model, "ml/models/wind_speed_model.pkl")
    
    # Train Pressure Model
    print("Training Pressure Model...")
    y_pres = df_encoded["pressure"]
    X_train, X_test, y_train, y_test = train_test_split(X, y_pres, test_size=0.2, random_state=42)
    pres_model = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42)
    pres_model.fit(X_train, y_train)
    pres_pred = pres_model.predict(X_test)
    metrics["pressure"] = {
        "mae": round(mean_absolute_error(y_test, pres_pred), 3),
        "r2": round(r2_score(y_test, pres_pred), 3)
    }
    joblib.dump(pres_model, "ml/models/pressure_model.pkl")

    # Train Rain Model
    print("Training Rain Model...")
    y_rain = df_encoded["rain"]
    X_train, X_test, y_train, y_test = train_test_split(X, y_rain, test_size=0.2, random_state=42)
    rain_model = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)
    rain_model.fit(X_train, y_train)
    rain_pred = rain_model.predict(X_test)
    rain_prob = rain_model.predict_proba(X_test)[:, 1]
    metrics["rain"] = {
        "accuracy": round(accuracy_score(y_test, rain_pred), 3),
        "auc": round(roc_auc_score(y_test, rain_prob), 3)
    }
    joblib.dump(rain_model, "ml/models/rain_model.pkl")
    
    # Save features list
    joblib.dump(features, "ml/models/features_list.pkl")
    
    # Save metrics JSON
    with open("ml/models/metrics.json", "w") as f:
        json.dump(metrics, f, indent=2)
        
    print("All 5 models and metrics saved successfully to ml/models/ directory.")

if __name__ == "__main__":
    train_models()
