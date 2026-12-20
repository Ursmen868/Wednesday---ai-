# WEDNESDAY AI — Installation

## Requirements
- Android with Termux
- ARM64-compatible environment
- Python, Node.js, npm, Git and curl

## Install
```bash
cd ~/hell-bot
bash scripts/install-wednesday.sh
```

## Start
```bash
wednesday start
```

Open http://127.0.0.1:5173/ in your browser.

## Management
| Command | Purpose |
|---|---|
| `wednesday status` | Service status |
| `wednesday doctor` | Installation checks |
| `wednesday stop` | Stop services |
| `wednesday restart` | Restart services |
| `wednesday help` | Show help |

## Configuration
- Private settings belong in `config/.env`.
- Use `config/.env.example` as a reference.
- Preserve `backend/data/` and `models/`.

## Local model
Default model path: `models/qwen2.5-0.5b-instruct-q4_k_m.gguf`.

## Troubleshooting
Run `wednesday doctor` and inspect `logs/installer.log`.
