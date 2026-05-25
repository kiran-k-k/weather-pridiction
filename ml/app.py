import os
import json
import joblib
import pandas as pd
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# Load models and features list
MODELS = {}
FEATURES_LIST = []
METRICS = {}

MODEL_DIR = "ml/models"

def load_resources():
    global MODELS, FEATURES_LIST, METRICS
    try:
        MODELS["temp"] = joblib.load(os.path.join(MODEL_DIR, "temp_model.pkl"))
        MODELS["humidity"] = joblib.load(os.path.join(MODEL_DIR, "humidity_model.pkl"))
        MODELS["wind_speed"] = joblib.load(os.path.join(MODEL_DIR, "wind_speed_model.pkl"))
        MODELS["pressure"] = joblib.load(os.path.join(MODEL_DIR, "pressure_model.pkl"))
        MODELS["rain"] = joblib.load(os.path.join(MODEL_DIR, "rain_model.pkl"))
        FEATURES_LIST = joblib.load(os.path.join(MODEL_DIR, "features_list.pkl"))
        
        with open(os.path.join(MODEL_DIR, "metrics.json"), "r") as f:
            METRICS = json.load(f)
        print("ML models and resources loaded successfully.")
    except Exception as e:
        print(f"Error loading models: {e}. Please run train.py first.")

# Map coordinates & baseline weather to the closest climate templates we trained
def get_climate_template(city, lat, lon, humidity):
    lat = float(lat)
    lon = float(lon)
    humidity = float(humidity)
    
    # 1. Southern Hemisphere -> Sydney
    if lat < 0:
        return "Sydney"
    
    # 2. Arid / Desert climate -> Cairo (e.g. Sahara, Middle East, very low humidity)
    if (15 <= lat <= 35) and (humidity < 55):
        return "Cairo"
        
    # 3. Temperate Maritime Europe -> London
    if (45 <= lat <= 60) and (-10 <= lon <= 15):
        return "London"
        
    # 4. East Asian subtropical / monsoon -> Tokyo
    if (25 <= lat <= 45) and (110 <= lon <= 150):
        return "Tokyo"
        
    # 5. Default continental / East Coast US -> New York
    # Or fall back based on latitude ranges
    if lat > 50:
        return "London" # cold maritime
    elif humidity < 45:
        return "Cairo"  # desert
    elif lat > 35:
        return "New York"
    else:
        return "Tokyo"

@app.route("/metrics", methods=["GET"])
def get_metrics():
    if not METRICS:
        return jsonify({"error": "Models not trained. Please run training first."}), 500
    return jsonify(METRICS)

@app.route("/predict", methods=["POST"])
def predict():
    if not MODELS:
        return jsonify({"error": "Models not loaded. Please train models first."}), 500
        
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing request body"}), 400
        
    city = data.get("city", "New York")
    lat = data.get("lat", 40.7128)
    lon = data.get("lon", -74.0060)
    
    # Extract current weather inputs (Day 0)
    current = data.get("current", {})
    temp = float(current.get("temp"))
    humidity = float(current.get("humidity"))
    pressure = float(current.get("pressure"))
    wind_speed = float(current.get("wind_speed"))
    rain = int(current.get("rain", 0))
    
    # Lag 2 temperature (yesterday's temp)
    temp_lag2 = float(data.get("temp_lag2", temp))
    
    day_of_year = int(current.get("day_of_year", 145))
    month = int(current.get("month", 5))
    
    # Match the city to a trained template
    matched_template = get_climate_template(city, lat, lon, humidity)
    print(f"Mapping city '{city}' (lat: {lat}, lon: {lon}) to climate template: {matched_template}")
    
    # Generate the one-hot encoding for the matched city
    city_encoding = {f"city_{name}": 0 for name in ["New York", "London", "Tokyo", "Sydney", "Cairo"]}
    if f"city_{matched_template}" in city_encoding:
        city_encoding[f"city_{matched_template}"] = 1
        
    predictions = []
    
    # Autoregressive 7-day forecast loop
    curr_temp = temp
    curr_temp_lag2 = temp_lag2
    curr_humidity = humidity
    curr_pressure = pressure
    curr_wind_speed = wind_speed
    curr_rain = rain
    
    curr_day = day_of_year
    curr_month = month
    
    for i in range(1, 8):
        # Progress date
        curr_day = (curr_day + 1)
        if curr_day > 365:
            curr_day = 1
            
        # A simple month tracker based on day of year
        curr_month = int(curr_day / 30.5) + 1
        curr_month = min(curr_month, 12)
        
        # Build features dict matching FEATURES_LIST
        features_dict = {
            "day_of_year": curr_day,
            "month": curr_month,
            "temp_lag1": curr_temp,
            "temp_lag2": curr_temp_lag2,
            "humidity_lag1": curr_humidity,
            "pressure_lag1": curr_pressure,
            "wind_speed_lag1": curr_wind_speed,
            "rain_lag1": curr_rain
        }
        features_dict.update(city_encoding)
        
        # Convert to DataFrame with exact column order
        X_df = pd.DataFrame([features_dict])[FEATURES_LIST]
        
        # Predict tomorrow's values
        pred_temp = float(MODELS["temp"].predict(X_df)[0])
        pred_humidity = float(MODELS["humidity"].predict(X_df)[0])
        pred_humidity = np.clip(pred_humidity, 10, 100)
        
        pred_wind_speed = float(MODELS["wind_speed"].predict(X_df)[0])
        pred_wind_speed = max(0.0, pred_wind_speed)
        
        pred_pressure = float(MODELS["pressure"].predict(X_df)[0])
        
        # Predict rain probability and rain binary
        pred_rain_prob = float(MODELS["rain"].predict_proba(X_df)[0][1])
        pred_rain = int(MODELS["rain"].predict(X_df)[0])
        
        # Save prediction
        predictions.append({
            "day": i,
            "temp": round(pred_temp, 1),
            "humidity": int(round(pred_humidity)),
            "pressure": round(pred_pressure, 1),
            "wind_speed": round(pred_wind_speed, 1),
            "rain_probability": round(pred_rain_prob * 100, 1),
            "rain": pred_rain
        })
        
        # Update lags for next iteration
        curr_temp_lag2 = curr_temp
        curr_temp = pred_temp
        curr_humidity = pred_humidity
        curr_pressure = pred_pressure
        curr_wind_speed = pred_wind_speed
        curr_rain = pred_rain
        
    return jsonify({
        "city": city,
        "climate_template": matched_template,
        "predictions": predictions,
        "metrics": METRICS
    })

if __name__ == "__main__":
    load_resources()
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port, debug=False)
