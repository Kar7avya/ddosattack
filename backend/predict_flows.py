import sys
import pandas as pd
import json
import joblib

# The name of the model file to use
MODEL_FILE = "random_forest_model.pkl"

# The feature columns used for training
FEATURE_COLUMNS = [
    'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
    'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
    'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
]

def predict_flows(input_data):
    try:
        # Load the pre-trained Random Forest model
        model = joblib.load(MODEL_FILE)
    except FileNotFoundError:
        return {"error": f"Model file '{MODEL_FILE}' not found."}

    try:
        # Convert input JSON data to a pandas DataFrame
        df = pd.DataFrame(input_data)
        
        # Ensure the DataFrame has the correct columns for prediction
        features_df = df[FEATURE_COLUMNS].copy()

        # Handle any potential missing or non-numeric values
        features_df = features_df.apply(pd.to_numeric, errors='coerce').fillna(0)

        # Make predictions
        predictions = model.predict(features_df)

        # Convert numerical predictions back to labels
        predicted_labels = ["DDoS" if p == 1 else "BENIGN" for p in predictions]

        return {"predicted_label": predicted_labels}
    except Exception as e:
        return {"error": f"Prediction failed: {str(e)}"}

if __name__ == '__main__':
    # Read input from standard input (passed from Node.js)
    try:
        input_json_str = sys.stdin.read()
        input_data = json.loads(input_json_str)
        
        if 'flows' in input_data:
            results = predict_flows(input_data['flows'])
        else:
            results = {"error": "Invalid input format. Expected 'flows' key."}
            
        print(json.dumps(results))
    except json.JSONDecodeError:
        print(json.dumps({"error": "Invalid JSON input."}))
    except Exception as e:
        print(json.dumps({"error": f"An unexpected error occurred: {str(e)}"}))
