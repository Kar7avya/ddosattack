# import sys
# import pandas as pd
# import json
# import joblib

# # The name of the model file to use
# MODEL_FILE = "random_forest_model.pkl"

# # The feature columns used for training
# FEATURE_COLUMNS = [
#     'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
#     'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
#     'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
# ]

# def predict_flows(input_data):
#     try:
#         # Load the pre-trained Random Forest model
#         model = joblib.load(MODEL_FILE)
#     except FileNotFoundError:
#         return {"error": f"Model file '{MODEL_FILE}' not found."}

#     try:
#         # Convert input JSON data to a pandas DataFrame
#         df = pd.DataFrame(input_data)
        
#         # Ensure the DataFrame has the correct columns for prediction
#         features_df = df[FEATURE_COLUMNS].copy()

#         # Handle any potential missing or non-numeric values
#         features_df = features_df.apply(pd.to_numeric, errors='coerce').fillna(0)

#         # Make predictions
#         predictions = model.predict(features_df)

#         # Convert numerical predictions back to labels
#         predicted_labels = ["DDoS" if p == 1 else "BENIGN" for p in predictions]

#         return {"predicted_label": predicted_labels}
#     except Exception as e:
#         return {"error": f"Prediction failed: {str(e)}"}

# if __name__ == '__main__':
#     # Read input from standard input (passed from Node.js)
#     try:
#         input_json_str = sys.stdin.read()
#         input_data = json.loads(input_json_str)
        
#         if 'flows' in input_data:
#             results = predict_flows(input_data['flows'])
#         else:
#             results = {"error": "Invalid input format. Expected 'flows' key."}
            
#         print(json.dumps(results))
#     except json.JSONDecodeError:
#         print(json.dumps({"error": "Invalid JSON input."}))
#     except Exception as e:
#         print(json.dumps({"error": f"An unexpected error occurred: {str(e)}"}))

import joblib
from unsloth import FastLanguageModel
import torch

# Load pre-trained Random Forest (generic DDoS classifier)
rf_model = joblib.load("random_forest_model.pkl")
FEATURE_COLUMNS_RF = [
    'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
    'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
    'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
]

# Load fine-tuned LLaMA model
ft_model, ft_tokenizer = FastLanguageModel.from_pretrained("finetuned_ddos_model", load_in_4bit=True)
FastLanguageModel.for_inference(ft_model)

def predict_flow_comparison(input_data):
    # --- 1. Before fine-tuning (generic RF model) ---
    X = pd.DataFrame(input_data)[FEATURE_COLUMNS_RF]
    X = X.apply(pd.to_numeric, errors='coerce').fillna(0)
    y_pred_before = rf_model.predict(X)
    predicted_before = ["DDoS" if p == 1 else "BENIGN" for p in y_pred_before]

    # --- 2. After fine-tuning (LLaMA) ---
    predicted_after = []
    for _, row in pd.DataFrame(input_data).iterrows():
        prompt = "Analyze this network traffic data:\n"
        for f in FEATURE_COLUMNS_RF:
            prompt += f"- {f}: {row[f]}\n"
        prompt += "\nClassify this traffic:"
        
        inputs = ft_tokenizer.apply_chat_template([{"role":"user","content":prompt}], tokenize=True, add_generation_prompt=True, return_tensors="pt").to("cuda")
        output = ft_model.generate(inputs, max_new_tokens=50, temperature=0.1, pad_token_id=ft_tokenizer.eos_token_id)
        response = ft_tokenizer.decode(output[0], skip_special_tokens=True)
        # Extract just the predicted label from response
        label = response.split("classified as:")[-1].strip().split()[0]
        predicted_after.append(label)

    return [{"before": b, "after": a} for b, a in zip(predicted_before, predicted_after)]
