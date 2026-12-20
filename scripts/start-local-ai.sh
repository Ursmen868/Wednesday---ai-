#!/data/data/com.termux/files/usr/bin/bash

cd "$HOME/hell-bot" || exit 1

exec ./llama.cpp/build/bin/llama-server \
  --model models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  --alias hell-bot-local \
  --host 127.0.0.1 \
  --port 8080 \
  --ctx-size 1024 \
  --threads 3 \
  --threads-batch 2 \
  --batch-size 128 \
  --ubatch-size 64 \
  --parallel 1 \
  --temp 0.65 \
  --top-k 40 \
  --top-p 0.90 \
  --repeat-penalty 1.10 \
  --n-predict 512
