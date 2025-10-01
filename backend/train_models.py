# import pandas as pd
# import numpy as np
# from sklearn.ensemble import RandomForestClassifier
# from sklearn.preprocessing import StandardScaler
# import joblib

# # Load dataset
# df = pd.read_csv("ddosdataset.csv")

# # Strip spaces from column names
# df.columns = df.columns.str.strip()

# # Take only first 1000 rows
# df = df.head(1000)

# # Replace inf/-inf and NaN
# df.replace([np.inf, -np.inf], np.nan, inplace=True)
# df.fillna(0, inplace=True)

# # Separate features and labels
# X = df.drop(columns=['Label'])  # Now safe
# y = df['Label']

# # Scale features
# scaler = StandardScaler()
# X_scaled = scaler.fit_transform(X)

# # Train Random Forest
# rf = RandomForestClassifier(n_estimators=50, random_state=42, n_jobs=-1)
# rf.fit(X_scaled, y)

# # Save model and scaler
# joblib.dump(rf, "rf_model.pkl")
# joblib.dump(scaler, "scaler.pkl")

# print("Random Forest model trained on 1000 rows and saved ✅")

# import pandas as pd
# from sklearn.model_selection import train_test_split
# from sklearn.ensemble import RandomForestClassifier
# from sklearn.svm import SVC
# from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
# import joblib
# import json

# # Define the file paths
# DATA_FILE = 'ddosdataset.csv'
# RF_MODEL_FILE = 'random_forest_model.pkl'
# SVM_MODEL_FILE = 'svm_model.pkl'
# METRICS_FILE = 'model_metrics.json'

# print("Starting model training process...")

# # --- 1. Load the dataset ---
# try:
#     df = pd.read_csv(DATA_FILE)
#     print(f"Loaded {len(df)} rows from {DATA_FILE}")
# except FileNotFoundError:
#     print(f"Error: {DATA_FILE} not found. Please provide the dataset file.")
#     exit()

# # Print all column names from the loaded CSV for debugging
# print("\n--- Columns in the CSV file ---")
# for col in df.columns:
#     print(f"- {col}")
# print("-------------------------------\n")

# # --- 2. Define features and target with a robust check ---
# # Expected features list
# expected_features = [
#     'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
#     'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
#     'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
# ]
# expected_target = 'Label'

# # Check if all columns exist in the DataFrame
# missing_columns = [col for col in expected_features + [expected_target] if col not in df.columns]
# if missing_columns:
#     print("Error: The following columns are missing from the CSV file:")
#     for col in missing_columns:
#         print(f"  - {col}")
#     print("\nPlease check your 'ddosdataset.csv' file and correct the column names in the script.")
#     exit()

# # --- 3. Data Preprocessing ---
# print("Preprocessing data...")
# df.replace([float('inf'), -float('inf')], pd.NA, inplace=True)
# df.dropna(subset=expected_features + [expected_target], inplace=True)

# # Separate features (X) and target (y)
# X = df[expected_features]
# y = df[expected_target]

# # Convert labels to numerical format (0 for BENIGN, 1 for DDoS)
# y = y.map({'BENIGN': 0, 'DDoS': 1})
# if y.isnull().any():
#     print("Warning: Missing values in target labels after mapping. Check dataset.")
#     exit()

# print(f"Dataset size after cleaning: {len(X)} rows")

# # Split data into training and testing sets
# X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# # --- 4. Model Training and Evaluation ---
# metrics = {}

# # Random Forest
# print("\nTraining Random Forest Classifier...")
# rf_model = RandomForestClassifier(n_estimators=100, random_state=42)
# rf_model.fit(X_train, y_train)
# y_pred_rf = rf_model.predict(X_test)
# metrics['random_forest'] = {
#     "accuracy": accuracy_score(y_test, y_pred_rf),
#     "precision": precision_score(y_test, y_pred_rf, zero_division=0),
#     "recall": recall_score(y_test, y_pred_rf, zero_division=0),
#     "f1_score": f1_score(y_test, y_pred_rf, zero_division=0)
# }
# print("Random Forest Metrics:")
# print(f"  Accuracy: {metrics['random_forest']['accuracy']:.4f}")
# print(f"  Precision: {metrics['random_forest']['precision']:.4f}")
# print(f"  Recall: {metrics['random_forest']['recall']:.4f}")
# print(f"  F1-Score: {metrics['random_forest']['f1_score']:.4f}")
# joblib.dump(rf_model, RF_MODEL_FILE)
# print(f"Random Forest model saved to {RF_MODEL_FILE}")

# # SVM
# print("\nTraining SVM Classifier...")
# svm_model = SVC(kernel='linear', C=1.0, random_state=42)
# svm_model.fit(X_train, y_train)
# y_pred_svm = svm_model.predict(X_test)
# metrics['svm'] = {
#     "accuracy": accuracy_score(y_test, y_pred_svm),
#     "precision": precision_score(y_test, y_pred_svm, zero_division=0),
#     "recall": recall_score(y_test, y_pred_svm, zero_division=0),
#     "f1_score": f1_score(y_test, y_pred_svm, zero_division=0)
# }
# print("SVM Metrics:")
# print(f"  Accuracy: {metrics['svm']['accuracy']:.4f}")
# print(f"  Precision: {metrics['svm']['precision']:.4f}")
# print(f"  Recall: {metrics['svm']['recall']:.4f}")
# print(f"  F1-Score: {metrics['svm']['f1_score']:.4f}")
# joblib.dump(svm_model, SVM_MODEL_FILE)
# print(f"SVM model saved to {SVM_MODEL_FILE}")

# # --- 5. Save metrics to JSON ---
# model_metrics = {
#     "random_forest": metrics['random_forest'],
#     "svm": metrics['svm'],
#     "training_info": {
#         "dataset_size": len(df),
#         "features_used": expected_features,
#         "test_size": 0.2
#     }
# }
# with open(METRICS_FILE, 'w') as f:
#     json.dump(model_metrics, f, indent=4)
# print(f"\nModel training complete. Metrics saved to {METRICS_FILE}")

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
import joblib
import json

# Define the file paths
DATA_FILE = 'ddosdataset.csv'
RF_MODEL_FILE = 'random_forest_model.pkl'
SVM_MODEL_FILE = 'svm_model.pkl'
SCALER_FILE = 'scaler.pkl' # Added scaler file name
METRICS_FILE = 'model_metadata.json' # Using model_metadata.json as per Node.js expectation

print("Starting model training process...")

# --- 1. Load the dataset ---
try:
    df = pd.read_csv(DATA_FILE)
    # CRITICAL FIX: Strip whitespace from all column names immediately after loading
    df.columns = df.columns.str.strip() 
    print(f"Loaded {len(df)} rows from {DATA_FILE}")
except FileNotFoundError:
    print(f"Error: {DATA_FILE} not found. Please provide the dataset file.")
    exit()

# Print clean column names for verification
print("\n--- Cleaned Columns in the CSV file ---")
for col in df.columns:
    print(f"- {col}")
print("---------------------------------------\n")

# --- 2. Define features and target with a robust check ---
# Expected features list
expected_features = [
    'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
    'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
    'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
]
expected_target = 'Label'

# Check if all *cleaned* columns exist in the DataFrame
missing_columns = [col for col in expected_features + [expected_target] if col not in df.columns]
if missing_columns:
    print("Error: The following columns are missing from the CSV file (even after stripping whitespace):")
    for col in missing_columns:
        print(f"  - {col}")
    # If this still fails, it means there are non-space invisible characters.
    print("\nIf columns are still missing, check for non-printable characters in your CSV header.")
    exit()

# --- 3. Data Preprocessing and Scaling ---
print("Preprocessing and scaling data...")

# Replace inf/-inf with NaN, then drop rows with NaN
df.replace([float('inf'), -float('inf')], pd.NA, inplace=True)
df.dropna(subset=expected_features + [expected_target], inplace=True)

# Separate features (X) and target (y)
X = df[expected_features]
y = df[expected_target]

# Convert labels to numerical format (0 for BENIGN, 1 for DDoS)
# Assuming any label that is not explicitly 'BENIGN' is 'DDoS' (1)
df['Label_Binary'] = df[expected_target].apply(lambda x: 0 if str(x).strip().upper() == 'BENIGN' else 1)
y = df['Label_Binary']

if len(y.unique()) < 2:
    print("Error: The dataset contains only one class after cleaning. Cannot proceed with classification.")
    exit()

print(f"Dataset size after cleaning: {len(X)} rows")

# Split data into training and testing sets (using stratification)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# Apply scaling
scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)
joblib.dump(scaler, SCALER_FILE)
print(f"StandardScaler saved to {SCALER_FILE}")


# --- 4. Model Training and Evaluation ---
metrics = {}

# Random Forest
print("\nTraining Random Forest Classifier...")
rf_model = RandomForestClassifier(n_estimators=100, random_state=42, n_jobs=-1)
rf_model.fit(X_train_scaled, y_train)
y_pred_rf = rf_model.predict(X_test_scaled)
metrics['rf_metrics'] = {
    "accuracy": float(accuracy_score(y_test, y_pred_rf)),
    "precision": float(precision_score(y_test, y_pred_rf, zero_division=0)),
    "recall": float(recall_score(y_test, y_pred_rf, zero_division=0)),
    "f1_score": float(f1_score(y_test, y_pred_rf, zero_division=0))
}
print("Random Forest Metrics:")
print(f"  Accuracy: {metrics['rf_metrics']['accuracy']:.4f}")
print(f"  F1-Score: {metrics['rf_metrics']['f1_score']:.4f}")
joblib.dump(rf_model, RF_MODEL_FILE)
print(f"Random Forest model saved to {RF_MODEL_FILE}")

# SVM
print("\nTraining SVM Classifier (using scaled data)...")
# Note: Scaling is CRUCIAL for SVM
svm_model = SVC(kernel='linear', C=1.0, random_state=42)
svm_model.fit(X_train_scaled, y_train)
y_pred_svm = svm_model.predict(X_test_scaled)
metrics['svm_metrics'] = {
    "accuracy": float(accuracy_score(y_test, y_pred_svm)),
    "precision": float(precision_score(y_test, y_pred_svm, zero_division=0)),
    "recall": float(recall_score(y_test, y_pred_svm, zero_division=0)),
    "f1_score": float(f1_score(y_test, y_pred_svm, zero_division=0))
}
print("SVM Metrics:")
print(f"  Accuracy: {metrics['svm_metrics']['accuracy']:.4f}")
print(f"  F1-Score: {metrics['svm_metrics']['f1_score']:.4f}")
joblib.dump(svm_model, SVM_MODEL_FILE)
print(f"SVM model saved to {SVM_MODEL_FILE}")

# --- 5. Save metadata to JSON ---
model_metadata = {
    "rf_metrics": metrics['rf_metrics'],
    "svm_metrics": metrics['svm_metrics'],
    "dataset_info": {
        "total_samples": len(df),
        "train_samples": len(X_train),
        "test_samples": len(X_test),
        "features_used": expected_features,
        "class_distribution": y.value_counts().to_dict()
    }
}
with open(METRICS_FILE, 'w') as f:
    json.dump(model_metadata, f, indent=4)
print(f"\nModel training complete. Metadata saved to {METRICS_FILE}")