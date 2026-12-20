# WEDNESDAY AI — Android ARM64 Release Guide

## 1. Release information

- Platform: Android / Termux (ARM64)
- Release archive: WEDNESDAY-AI-Android-ARM64-20261220-100001.tar.gz
- AI model: Qwen 2.5 0.5B Instruct (Q4_K_M)
- Backend: FastAPI
- Frontend: React / Vite
- Local AI runtime: llama.cpp

Keep the release archive and its `.sha256` checksum file together.

## 2. Installation

1. Install Termux from its official distribution source.
2. Place the release archive in Termux-accessible storage.
3. Extract the archive into the Termux home directory.
4. Enter the extracted `hell-bot` directory.
5. Run:

   bash scripts/install-wednesday.sh

The installer checks dependencies, prepares the backend environment,
builds the frontend, and installs the `wednesday` command.

## 3. First launch

Check the installation:

   wednesday help

Check system readiness:

   wednesday doctor

Start the services:

   bash scripts/start-wednesday.sh

Open the local frontend:

   http://127.0.0.1:5173

## 4. Local service addresses

- Frontend: http://127.0.0.1:5173
- Backend API: http://127.0.0.1:8000
- Local AI runtime: http://127.0.0.1:8080
- OSS Studio: http://127.0.0.1:8081

These services are configured for localhost access.
Do not expose them directly to a public network.

## 5. Security

- Use a strong account password.
- Keep registration secrets and environment files private.
- Never share session cookies, authentication tokens, or private databases.
- Keep code-server bound to 127.0.0.1.
- Do not expose OSS Studio without proper authentication and HTTPS.
- For an HTTPS production deployment, configure secure cookies
  and production environment settings.

## 6. Troubleshooting

If a service is unavailable:

1. Run `wednesday doctor`.
2. Check the project logs directory.
3. Confirm sufficient free storage.
4. Confirm the local model file exists.
5. Restart using the project's documented startup procedure.
6. Run diagnostics again.

Do not delete model files, runtime libraries, databases, or configuration
files as a troubleshooting shortcut.

## 7. Backup and recovery

Before changing project files or configuration:

- Preserve the verified release archive.
- Preserve its checksum file.
- Back up private application data separately.
- Keep environment secrets outside shared release archives.

For recovery, extract the verified archive into a clean project directory,
restore private data and configuration from a trusted backup, and run
the installer and diagnostics.

Never overwrite a working installation during recovery without
first preserving its private data.

## 8. Verified release checks

The 2026-12-20 release candidate passed:

- Frontend lint.
- Frontend production build.
- Backend automated tests: 35 passed.
- Archive checksum verification.
- Required-file verification.
- Clean extraction test.
- Runtime/private-data archive audit.
- Live service checks.

The clean extraction and installer tests do not replace testing
on every supported Android device.
