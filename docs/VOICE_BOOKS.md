# HELL BOT Voice Books (first implementation)

Voice Books is an authenticated, private book library inside the existing HELL BOT website.

## Supported formats

- TXT and Markdown: extracted as UTF-8 text.
- EPUB: HTML/XHTML reading sections are extracted from the archive.
- PDF: text-based PDFs are extracted with `pypdf`. Scanned/image-only PDFs need OCR and are not supported yet.

Uploads are limited to 15 MB per file. Extracted text is capped at 2,000,000 characters. The backend stores each book under `backend/data/books/`; this directory is excluded from source control and source archives.

## Install backend dependencies

From the project root, activate the existing backend virtual environment and run:

```sh
cd backend
. .venv/bin/activate
pip install -r requirements.txt
```

Then restart the FastAPI backend. The existing authenticated session protects all `/api/books` endpoints.

## Reading and explanations

The reader serves bounded sections rather than sending a whole book to the model. `POST /api/books/{id}/explain` uses the configured local AI provider only. It does not fall back to a cloud provider.

Speech playback uses the browser's built-in Speech Synthesis API. While a book is being narrated, the Voice Books interface sends speaking-state events to the existing HELL BOT orb presence component so both orb layers animate in their responding state. Speech voices available depend on the browser and device.

## Current limitations

- OCR for scanned PDFs is not included.
- Book content is stored as extracted text; original uploaded files are not retained.
- EPUB chapter navigation currently follows the order of HTML/XHTML files in the archive rather than the EPUB navigation table.
- Voice Books is an initial functional foundation; accessibility, richer chapter navigation, bookmarks, and resume position can be added in later passes.
