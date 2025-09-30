# backend_finetune.py
import pandas as pd
from unsloth import FastLanguageModel
from datasets import Dataset
from trl import SFTTrainer
from transformers import TrainingArguments
import torch

# --- 1. Load your DDoS dataset ---
DATA_FILE = "ddosdataset.csv"
df = pd.read_csv(DATA_FILE)
df.columns = df.columns.str.strip()  # clean column names

# Choose features + label
FEATURE_COLUMNS = [
    'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
    'Packet Length Variance', 'Flow IAT Mean', 'Fwd Header Length',
    'Bwd Header Length', 'Flow Bytes/s', 'Flow Packets/s', 'Idle Mean'
]
TARGET_COLUMN = 'Label'

# --- 2. Convert dataset into text (instruction-response) ---
def create_training_texts(df):
    texts = []
    for _, row in df.iterrows():
        instruction = "Analyze this network traffic data:\n"
        for f in FEATURE_COLUMNS:
            instruction += f"- {f}: {row[f]}\n"
        instruction += "\nClassify this traffic (e.g., BENIGN, UDP Flood, SYN Flood, HTTP Flood):"
        response = f"This network traffic is classified as: {row[TARGET_COLUMN]}"
        
        texts.append({
            "instruction": instruction,
            "response": response
        })
    return texts

training_texts = create_training_texts(df)

# Convert to Hugging Face dataset
dataset = Dataset.from_list([{"text": f"{t['instruction']}\n{t['response']}"} for t in training_texts])

# --- 3. Load a pre-trained LLaMA model with Unsloth ---
model_name = "unsloth/Meta-Llama-3.1-8B-bnb-4bit"
model, tokenizer = FastLanguageModel.from_pretrained(model_name, max_seq_length=2048, load_in_4bit=True)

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
    packing=False,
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
trainer.train()

# --- 7. Save the fine-tuned model ---
model.save_pretrained("finetuned_ddos_model")
tokenizer.save_pretrained("finetuned_ddos_model")
print("✅ Fine-tuned model saved successfully!")
