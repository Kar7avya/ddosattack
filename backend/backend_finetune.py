import pandas as pd
import numpy as np
from unsloth import FastLanguageModel
from datasets import Dataset
from trl import SFTTrainer
from transformers import TrainingArguments
import torch

# Define the LLaMA 3.1 chat template for instruction/response format
LLAMA_PROMPT = """
### Instruction:
{instruction}

### Response:
{response}
"""

# --- 1. Load, Clean, and Filter Dataset ---
DATA_FILE = "ddosdataset.csv"
try:
    df = pd.read_csv(DATA_FILE)
except FileNotFoundError:
    print(f"Error: {DATA_FILE} not found.")
    exit()

# Clean column names (CRITICAL FIX from previous debugging steps)
df.columns = df.columns.str.strip() 

# Define features and label
FEATURE_COLUMNS = [
    'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
    'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
    'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
]
TARGET_COLUMN = 'Label'

# Clean data: handle infinite/NaN values for reliable text conversion
df.replace([np.inf, -np.inf], np.nan, inplace=True)
df.dropna(subset=FEATURE_COLUMNS + [TARGET_COLUMN], inplace=True)
print(f"Data cleaned. Total samples for training: {len(df)}")


# --- 2. Convert dataset into LLaMA Chat Text (Instruction-Response) ---
def create_training_texts(df):
    """Generates LLaMA-ready text entries following the chat template."""
    texts = []
    
    # Restrict to a reasonable size if the dataset is huge (optional, adjust as needed)
    # df = df.sample(n=min(len(df), 5000), random_state=42)
    
    for _, row in df.iterrows():
        # Build the feature summary for the instruction
        instruction_parts = "Analyze this network traffic data based on key features:\n"
        for f in FEATURE_COLUMNS:
            # Use floating point formatting for cleaner input
            value = row[f] if pd.notna(row[f]) else 0.0
            if isinstance(value, (int, float)):
                instruction_parts += f"- {f}: {value:.2f}\n"
            else:
                instruction_parts += f"- {f}: {value}\n"
                
        instruction_parts += "\nClassify this traffic (e.g., BENIGN, UDP Flood, SYN Flood, HTTP Flood):"
        
        # Define the exact response expected from the model
        response_text = f"This network traffic is classified as: {row[TARGET_COLUMN].strip().upper()}"
        
        # Apply the LLaMA prompt template
        full_text = LLAMA_PROMPT.format(
            instruction=instruction_parts,
            response=response_text
        )
        texts.append({"text": full_text})
        
    return texts

training_texts = create_training_texts(df)

# Convert to Hugging Face dataset
dataset = Dataset.from_list(training_texts)

# --- 3. Load a pre-trained LLaMA model with Unsloth ---
model_name = "unsloth/Meta-Llama-3.1-8B-bnb-4bit"
print(f"Loading model: {model_name}...")
model, tokenizer = FastLanguageModel.from_pretrained(
    model_name, 
    max_seq_length=2048, 
    load_in_4bit=True,
    # Set the LLaMA prompt format on the tokenizer
    # The template is defined at the top of the file.
    model_name_or_path = model_name
)

# --- 4. Apply LoRA for efficient fine-tuning ---
model = FastLanguageModel.get_peft_model(
    model,
    r=16,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    lora_alpha=16,
    lora_dropout=0,
    bias="none",
    use_gradient_checkpointing="unsloth",
)

# --- 5. Configure Trainer ---
trainer = SFTTrainer(
    model=model,
    tokenizer=tokenizer,
    train_dataset=dataset,
    dataset_text_field="text",
    max_seq_length=2048,
    packing=True, # Set packing to True for maximum GPU utilization
    args=TrainingArguments(
        per_device_train_batch_size=2,
        gradient_accumulation_steps=4,
        max_steps=200,
        learning_rate=2e-4,
        fp16=not torch.cuda.is_bf16_supported(),
        bf16=torch.cuda.is_bf16_supported(),
        logging_steps=10,
        output_dir="finetuned_ddos_model",
        save_strategy="steps",
        save_steps=100,
        report_to="none"
    )
)

# --- 6. Start fine-tuning ---
print("\nStarting fine-tuning...")
trainer.train()

# --- 7. Save the fine-tuned model ---
model.save_pretrained("finetuned_ddos_model")
tokenizer.save_pretrained("finetuned_ddos_model")
print("✅ Fine-tuned model and tokenizer saved successfully to 'finetuned_ddos_model/'!")
