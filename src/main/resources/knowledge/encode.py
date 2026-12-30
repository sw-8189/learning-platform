"""Private stdin/stdout worker, launched by Spring. No network or question logs."""
import json
import sys

import torch
from transformers import AutoModel, AutoTokenizer

torch.set_num_threads(4)
model_id = "BAAI/bge-small-zh-v1.5"
options = dict(revision="7999e1d3359715c523056ef9478215996d62a620", local_files_only=True)
tokenizer = AutoTokenizer.from_pretrained(model_id, **options)
model = AutoModel.from_pretrained(model_id, **options).eval()


@torch.inference_mode()
def encode(texts):
    # Keep long code examples intact in MySQL. Pool all windows, not just the first 512 tokens.
    windows, owners = [], []
    for i, text in enumerate(texts):
        ids = tokenizer.encode(text, add_special_tokens=False, verbose=False)
        for start in range(0, max(1, len(ids)), 510):
            windows.append(tokenizer.build_inputs_with_special_tokens(ids[start:start + 510]))
            owners.append(i)
    vectors = []
    for start in range(0, len(windows), 8):
        batch = tokenizer.pad(dict(input_ids=windows[start:start + 8]), return_tensors="pt")
        vectors.append(model(**batch).last_hidden_state[:, 0])
    pooled = torch.zeros(len(texts), model.config.hidden_size)
    pooled.index_add_(0, torch.tensor(owners), torch.cat(vectors))
    return torch.nn.functional.normalize(pooled).tolist()


for line in sys.stdin:
    print(json.dumps(encode(json.loads(line)), allow_nan=False), flush=True)
