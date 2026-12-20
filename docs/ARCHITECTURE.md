# WEDNESDAY AI Architecture

## Overview
WEDNESDAY is a modular, rootless AI environment designed for Android and Termux.

## Components
- Frontend: React + Vite
- Backend: Python + FastAPI
- Local inference: llama.cpp
- Configuration: config/
- Persistent application data: backend/data/
- Local models: models/

## Communication
The React frontend communicates with the FastAPI backend through HTTP API routes.
Vite proxies /api requests to the backend.
The optional OSS Code Studio service uses the /oss proxy.

## AI providers
Local, cloud, and hybrid modes depend on their configuration and available services.
Unconfigured providers must not be treated as active.

## Design principles
- Rootless Android/Termux operation
- Modular services
- Local AI with optional network services
- Separation of configuration, models, and application data
- Preserve existing user data during maintenance
