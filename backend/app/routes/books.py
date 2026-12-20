import json
import os
from datetime import datetime, timezone
import re
import uuid
from urllib.parse import urljoin, urlparse
import zipfile
from html import unescape
from pathlib import Path
from xml.etree import ElementTree

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
import httpx

from ..auth.dependencies import require_authenticated_user
from ..providers.manager import generate_local_tool_reply

router = APIRouter(dependencies=[Depends(require_authenticated_user)], prefix="/api/books", tags=["Voice Books"])
DEFAULT_BOOKS_DIR = Path(__file__).resolve().parents[2] / "data" / "books"
DATA_DIR = Path(
    os.getenv("HELL_BOT_BOOKS_DIR", "").strip() or str(DEFAULT_BOOKS_DIR)
).expanduser()
MAX_UPLOAD = 15 * 1024 * 1024
MAX_TEXT = 2_000_000
ALLOWED = {".txt", ".md", ".pdf", ".epub"}


OPEN_TECH_CATALOGUE = {
    "think-python-2e": {
        "title": "Think Python",
        "edition": "Second Edition",
        "author": "Allen B. Downey",
        "filename": "think-python-2e.pdf",
        "format": "PDF",
        "url": "https://greenteapress.com/thinkpython2/thinkpython2.pdf",
        "hosts": {"greenteapress.com"},
        "license": "CC BY-NC 3.0",
    },
    "pro-git-2e": {
        "title": "Pro Git",
        "edition": "Second Edition",
        "author": "Scott Chacon and Ben Straub",
        "filename": "pro-git-2e.pdf",
        "format": "PDF",
        "url": "https://raw.githubusercontent.com/wiki/progit/progit/progit.en.pdf",
        "hosts": {"raw.githubusercontent.com"},
        "license": "CC BY-NC-SA 3.0",
    },
    "python-docs-3.15": {
        "title": "Python Documentation",
        "edition": "Python 3.15",
        "author": "Python Software Foundation",
        "filename": "python-3.15-docs.epub",
        "format": "EPUB",
        "url": "https://docs.python.org/3/archives/python-3.15-docs.epub",
        "hosts": {"docs.python.org"},
        "license": "PSF License Version 2",
    },
    "calculus-made-easy": {
        "title": 'Calculus Made Easy',
        "edition": "Project Gutenberg EPUB edition",
        "author": 'Silvanus P. Thompson',
        "filename": "calculus-made-easy.epub",
        "format": "EPUB",
        "url": "https://www.gutenberg.org/ebooks/33283.epub.noimages",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },
    "first-book-algebra": {
        "title": 'A First Book in Algebra',
        "edition": "Project Gutenberg PDF edition",
        "author": 'Wallace C. Boyden',
        "filename": "first-book-algebra.pdf",
        "format": "PDF",
        "url": "https://www.gutenberg.org/files/13309/13309-pdf.pdf",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },
    "elements-euclid": {
        "title": 'The First Six Books of the Elements of Euclid',
        "edition": "Project Gutenberg EPUB edition",
        "author": 'Euclid and John Casey',
        "filename": "elements-euclid.epub",
        "format": "EPUB",
        "url": "https://www.gutenberg.org/ebooks/21076.epub.noimages",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },
    "origin-of-species": {
        "title": 'On the Origin of Species',
        "edition": "Project Gutenberg plain-text edition",
        "author": 'Charles Darwin',
        "filename": "origin-of-species.txt",
        "format": "TXT",
        "url": "https://www.gutenberg.org/cache/epub/1228/pg1228.txt",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },
    "wealth-of-nations": {
        "title": 'The Wealth of Nations',
        "edition": "Project Gutenberg plain-text edition",
        "author": 'Adam Smith',
        "filename": "wealth-of-nations.txt",
        "format": "TXT",
        "url": "https://www.gutenberg.org/cache/epub/3300/pg3300.txt",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },
    "india-through-ages": {
        "title": 'India Through the Ages',
        "edition": "Project Gutenberg plain-text edition",
        "author": 'Flora Annie Webster Steel',
        "filename": "india-through-ages.txt",
        "format": "TXT",
        "url": "https://www.gutenberg.org/cache/epub/39848/pg39848.txt",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },
    "forgotten-empire": {
        "title": 'A Forgotten Empire (Vijayanagar)',
        "edition": "Project Gutenberg plain-text edition",
        "author": 'Robert Sewell',
        "filename": "forgotten-empire.txt",
        "format": "TXT",
        "url": "https://www.gutenberg.org/cache/epub/3310/pg3310.txt",
        "hosts": {"www.gutenberg.org"},
        "license": "Public domain in the USA; check local copyright rules",
    },

}


@router.get("/open-tech")
async def list_open_tech():
    return {
        "resources": [
            {
                "id": resource_id,
                "title": item["title"],
                "edition": item["edition"],
                "author": item["author"],
                "format": item["format"],
                "license": item["license"],
            }
            for resource_id, item in OPEN_TECH_CATALOGUE.items()
        ]
    }


@router.post("/open-tech/{resource_id}/download")
async def download_open_tech_book(resource_id: str, user: dict = Depends(require_authenticated_user)):
    item = OPEN_TECH_CATALOGUE.get(resource_id)
    if not item:
        raise HTTPException(status_code=404, detail="Open Tech resource not found")

    _user_books_dir(user["id"])

    # Avoid duplicate imports.
    for folder in _user_books_dir(user["id"]).iterdir():
        meta_path = folder / "book.json"
        if not folder.is_dir() or not meta_path.is_file():
            continue
        try:
            existing = json.loads(meta_path.read_text(encoding="utf-8"))
            if existing.get("open_tech_id") == resource_id:
                return {"book": existing, "already_in_library": True}
        except (OSError, ValueError):
            continue

    current_url = item["url"]
    raw = None

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(45.0, connect=15.0),
            follow_redirects=False,
        ) as client:
            for _ in range(6):
                parsed = urlparse(current_url)

                if parsed.scheme != "https" or parsed.hostname not in item["hosts"]:
                    raise HTTPException(
                        status_code=502,
                        detail="Download source or redirect was not approved",
                    )

                async with client.stream("GET", current_url) as response:
                    if response.is_redirect:
                        location = response.headers.get("location")
                        if not location:
                            raise HTTPException(
                                status_code=502,
                                detail="Download source returned an invalid redirect",
                            )
                        current_url = urljoin(current_url, location)
                        continue

                    if response.status_code != 200:
                        raise HTTPException(
                            status_code=502,
                            detail="Official download source returned an error",
                        )

                    length = response.headers.get("content-length")
                    if length and int(length) > MAX_UPLOAD:
                        raise HTTPException(
                            status_code=413,
                            detail="Official book exceeds the 15 MB download limit",
                        )

                    chunks = []
                    total = 0

                    async for chunk in response.aiter_bytes():
                        total += len(chunk)
                        if total > MAX_UPLOAD:
                            raise HTTPException(
                                status_code=413,
                                detail="Official book exceeds the 15 MB download limit",
                            )
                        chunks.append(chunk)

                    raw = b"".join(chunks)
                    break
            else:
                raise HTTPException(
                    status_code=502,
                    detail="Too many redirects from the official source",
                )

    except HTTPException:
        raise
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not download the official book",
        ) from exc

    if not raw:
        raise HTTPException(
            status_code=422,
            detail="The official source returned an empty file",
        )

    if item["format"] == "PDF":
        if not raw.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=422,
                detail="The official source did not return a valid PDF",
            )
    elif item["format"] == "EPUB":
        try:
            with zipfile.ZipFile(__import__("io").BytesIO(raw)) as archive:
                if "mimetype" not in archive.namelist():
                    raise ValueError("Missing EPUB mimetype")
                if archive.read("mimetype").strip() != b"application/epub+zip":
                    raise ValueError("Invalid EPUB mimetype")
        except Exception as exc:
            raise HTTPException(
                status_code=422,
                detail="The official source did not return a valid EPUB",
            ) from exc

    extracted = _extract(item["filename"], raw)
    if len(extracted) > MAX_TEXT:
        extracted = extracted[:MAX_TEXT]

    if len(extracted.strip()) < 40:
        raise HTTPException(
            status_code=422,
            detail="The downloaded book contains too little extractable text",
        )

    book_id = uuid.uuid4().hex
    folder = _user_books_dir(user["id"]) / book_id
    folder.mkdir(parents=True, exist_ok=False)

    book = {
        "id": book_id,
        "title": item["title"],
        "edition": item["edition"],
        "author": item["author"],
        "filename": item["filename"],
        "format": item["format"],
        "characters": len(extracted),
        "words": len(extracted.split()),
        "added_at": datetime.now(timezone.utc).isoformat(),
        "source": "Open Tech Library",
        "open_tech_id": resource_id,
        "source_url": item["url"],
        "license": item["license"],
    }

    (folder / "content.txt").write_text(extracted, encoding="utf-8")
    (folder / "book.json").write_text(
        json.dumps(book, ensure_ascii=False),
        encoding="utf-8",
    )

    return {"book": book, "already_in_library": False}


def _clean_text(value: str) -> str:
    value = unescape(value).replace("\x00", " ")
    value = re.sub(r"<script\b[^>]*>.*?</script>", " ", value, flags=re.I | re.S)
    value = re.sub(r"<style\b[^>]*>.*?</style>", " ", value, flags=re.I | re.S)
    value = re.sub(r"<[^>]+>", " ", value)
    value = re.sub(r"[ \t\r\f\v]+", " ", value)
    value = re.sub(r"\n[ \t]+", "\n", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


def _extract(filename: str, raw: bytes) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix in {".txt", ".md"}:
        return raw.decode("utf-8-sig", errors="replace").strip()
    if suffix == ".pdf":
        try:
            from pypdf import PdfReader
            import io
            reader = PdfReader(io.BytesIO(raw))
            return "\n\n".join(page.extract_text() or "" for page in reader.pages)
        except ImportError:
            raise HTTPException(status_code=503, detail="PDF support is not installed on the server")
        except Exception:
            raise HTTPException(status_code=422, detail="Could not extract text from this PDF")
    if suffix == ".epub":
        try:
            chunks = []
            with zipfile.ZipFile(__import__("io").BytesIO(raw)) as archive:
                for name in archive.namelist():
                    if name.lower().endswith((".xhtml", ".html", ".htm")):
                        chunks.append(_clean_text(archive.read(name).decode("utf-8", errors="replace")))
            return "\n\n".join(chunk for chunk in chunks if chunk)
        except Exception:
            raise HTTPException(status_code=422, detail="Could not read this EPUB file")
    raise HTTPException(status_code=415, detail="Supported formats: TXT, Markdown, PDF and EPUB")


def _user_books_dir(user_id: int) -> Path:
    if not isinstance(user_id, int) or user_id < 1:
        raise HTTPException(status_code=401, detail="Invalid account")
    folder = DATA_DIR / "users" / str(user_id)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _paths(user_id: int, book_id: str):
    if not re.fullmatch(r"[a-f0-9]{32}", book_id):
        raise HTTPException(status_code=404, detail="Book not found")
    folder = _user_books_dir(user_id) / book_id
    meta = folder / "book.json"
    text = folder / "content.txt"
    if not meta.is_file() or not text.is_file():
        raise HTTPException(status_code=404, detail="Book not found")
    return folder, meta, text


@router.get("")
async def list_books(user: dict = Depends(require_authenticated_user)):
    _user_books_dir(user["id"])
    result = []
    for meta in _user_books_dir(user["id"]).glob("*/book.json"):
        try:
            item = json.loads(meta.read_text(encoding="utf-8"))
            folder = meta.parent
            state = _load_reading_state(folder)
            content_path = folder / "content.txt"
            total = len(content_path.read_text(encoding="utf-8"))
            offset = min(state["progress_offset"], total)
            item["progress_offset"] = offset
            item["progress_percent"] = round((offset / total) * 100, 1) if total else 0
            result.append(item)
        except (OSError, ValueError):
            continue
    result.sort(key=lambda item: item.get("added_at", ""), reverse=True)
    return {"books": result}


class ProgressUpdate(BaseModel):
    offset: int = Field(ge=0, le=MAX_TEXT)


class BookmarkCreate(BaseModel):
    offset: int = Field(ge=0, le=MAX_TEXT)
    excerpt: str = Field(default="", max_length=500)


def _reading_state_path(folder: Path) -> Path:
    return folder / "reading-state.json"


def _load_reading_state(folder: Path):
    path = _reading_state_path(folder)
    if not path.is_file():
        return {"progress_offset": 0, "bookmarks": []}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return {
            "progress_offset": max(0, int(data.get("progress_offset", 0))),
            "bookmarks": data.get("bookmarks", [])[:200],
        }
    except (OSError, ValueError, TypeError):
        return {"progress_offset": 0, "bookmarks": []}


def _save_reading_state(folder: Path, state: dict):
    path = _reading_state_path(folder)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
    temporary.replace(path)


@router.get("/{book_id}/reading-state")
async def get_reading_state(book_id: str, user: dict = Depends(require_authenticated_user)):
    folder, _, text_path = _paths(user["id"], book_id)
    state = _load_reading_state(folder)
    length = len(text_path.read_text(encoding="utf-8"))
    state["progress_offset"] = min(state["progress_offset"], length)
    return state


@router.put("/{book_id}/progress")
async def update_reading_progress(book_id: str, request: ProgressUpdate, user: dict = Depends(require_authenticated_user)):
    folder, _, text_path = _paths(user["id"], book_id)
    content_length = len(text_path.read_text(encoding="utf-8"))
    if request.offset > content_length:
        raise HTTPException(status_code=422, detail="Reading position exceeds book length")

    state = _load_reading_state(folder)
    state["progress_offset"] = request.offset
    _save_reading_state(folder, state)
    return {"saved": True, "progress_offset": request.offset}


@router.post("/{book_id}/bookmarks")
async def create_bookmark(book_id: str, request: BookmarkCreate, user: dict = Depends(require_authenticated_user)):
    folder, _, text_path = _paths(user["id"], book_id)
    content = text_path.read_text(encoding="utf-8")
    if request.offset >= len(content):
        raise HTTPException(status_code=422, detail="Bookmark position is outside the book")

    state = _load_reading_state(folder)
    bookmark = {
        "id": uuid.uuid4().hex,
        "offset": request.offset,
        "excerpt": request.excerpt.strip(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    state["bookmarks"].append(bookmark)
    state["bookmarks"] = state["bookmarks"][-200:]
    _save_reading_state(folder, state)
    return {"bookmark": bookmark}


@router.delete("/{book_id}/bookmarks/{bookmark_id}")
async def delete_bookmark(book_id: str, bookmark_id: str, user: dict = Depends(require_authenticated_user)):
    folder, _, _ = _paths(user["id"], book_id)
    state = _load_reading_state(folder)
    previous_count = len(state["bookmarks"])
    state["bookmarks"] = [
        item for item in state["bookmarks"]
        if item.get("id") != bookmark_id
    ]
    if len(state["bookmarks"]) == previous_count:
        raise HTTPException(status_code=404, detail="Bookmark not found")
    _save_reading_state(folder, state)
    return {"deleted": True, "id": bookmark_id}



from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

GUTENBERG_BASE = "https://www.gutenberg.org"
GUTENBERG_HOSTS = {"www.gutenberg.org", "gutenberg.org", "aleph.gutenberg.org"}
DISCOVERY_TIMEOUT = httpx.Timeout(35.0, connect=12.0)


class GutenbergSearchParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.books = []
        self.current = None
        self.field = None
        self.next_page = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        href = attrs.get("href", "")

        if tag == "a":
            match = re.fullmatch(r"/ebooks/(\d+)", href)
            if match:
                self.current = {
                    "catalogue_id": int(match.group(1)),
                    "title": "",
                    "authors": "",
                }

            if "start_index=" in href and (
                "next" in attrs.get("title", "").lower()
            ):
                self.next_page = True

        if tag == "span" and self.current:
            classes = attrs.get("class", "").split()
            if "title" in classes:
                self.field = "title"
            elif "subtitle" in classes:
                self.field = "authors"

    def handle_data(self, data):
        if self.current and self.field:
            self.current[self.field] += data

    def handle_endtag(self, tag):
        if tag == "span":
            self.field = None

        if tag == "a" and self.current:
            self.current["title"] = self.current["title"].strip()
            self.current["authors"] = self.current["authors"].strip()

            if self.current["title"]:
                self.books.append(self.current)

            self.current = None
            self.field = None


async def _gutenberg_text_download(client, catalogue_id):
    url = f"{GUTENBERG_BASE}/ebooks/{catalogue_id}.txt.utf-8"

    for _ in range(5):
        parsed = urlparse(url)

        if parsed.scheme != "https" or parsed.hostname not in GUTENBERG_HOSTS:
            raise HTTPException(
                status_code=403,
                detail="Untrusted Project Gutenberg download host",
            )

        async with client.stream(
            "GET", url, follow_redirects=False
        ) as response:

            if response.status_code in {301, 302, 303, 307, 308}:
                location = response.headers.get("location")
                if not location:
                    raise HTTPException(
                        status_code=502,
                        detail="Invalid Gutenberg redirect",
                    )
                url = urljoin(url, location)
                continue

            if response.status_code == 404:
                raise HTTPException(
                    status_code=415,
                    detail="This book has no available plain-text download",
                )

            response.raise_for_status()

            if urlparse(str(response.url)).hostname not in GUTENBERG_HOSTS:
                raise HTTPException(
                    status_code=403,
                    detail="Untrusted download destination",
                )

            raw = bytearray()

            async for chunk in response.aiter_bytes():
                raw.extend(chunk)
                if len(raw) > MAX_UPLOAD:
                    raise HTTPException(
                        status_code=413,
                        detail="This book exceeds the 15 MB download limit",
                    )

            content = bytes(raw)

            if not content:
                raise HTTPException(
                    status_code=422,
                    detail="Gutenberg returned an empty book",
                )

            if content.lstrip().lower().startswith(
                (b"<!doctype html", b"<html")
            ):
                raise HTTPException(
                    status_code=415,
                    detail="Gutenberg did not return a text book",
                )

            return content

    raise HTTPException(
        status_code=502,
        detail="Too many Gutenberg redirects",
    )


@router.get("/discover")
async def discover_books(q: str = "", page: int = 1):
    """Search Project Gutenberg directly without Gutendex."""

    q = q.strip()[:120]
    page = max(1, min(page, 100))

    params = {"start_index": (page - 1) * 25}
    if q:
        params["query"] = q

    try:
        async with httpx.AsyncClient(
            timeout=DISCOVERY_TIMEOUT,
            follow_redirects=True,
        ) as client:
            response = await client.get(
                f"{GUTENBERG_BASE}/ebooks/search/",
                params=params,
            )
            response.raise_for_status()

            parser = GutenbergSearchParser()
            parser.feed(response.text)

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Project Gutenberg search is temporarily unavailable",
        )

    books = [
        {
            **book,
            "languages": [],
            "downloadable": True,
        }
        for book in parser.books
    ]

    return {
        "books": books,
        "count": len(books),
        "next": parser.next_page or len(books) == 25,
        "page": page,
        "source": "Project Gutenberg",
        "notice": (
            "Catalogue availability does not establish copyright status "
            "in every country. Check local rights before downloading."
        ),
    }


@router.post("/discover/{catalogue_id}/download")
async def download_public_book(catalogue_id: int, user: dict = Depends(require_authenticated_user)):
    if catalogue_id < 1 or catalogue_id > 10_000_000:
        raise HTTPException(
            status_code=422,
            detail="Invalid catalogue book ID",
        )

    _user_books_dir(user["id"])

    # Avoid downloading the same catalogue book twice.
    for meta_path in _user_books_dir(user["id"]).glob("*/book.json"):
        try:
            existing = json.loads(meta_path.read_text(encoding="utf-8"))
            if existing.get("catalogue_id") == catalogue_id:
                return {
                    "book": existing,
                    "already_in_library": True,
                }
        except (OSError, ValueError):
            continue

    try:
        async with httpx.AsyncClient(
            timeout=DISCOVERY_TIMEOUT,
            follow_redirects=False,
        ) as client:
            raw = await _gutenberg_text_download(
                client, catalogue_id
            )

    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Could not download this Gutenberg book right now",
        )

    extracted = raw.decode("utf-8-sig", errors="replace").strip()

    if len(extracted) < 40:
        raise HTTPException(
            status_code=422,
            detail="The downloaded book contains too little readable text",
        )

    if len(extracted) > MAX_TEXT:
        extracted = extracted[:MAX_TEXT]

    # Retrieve title and author from Gutenberg page metadata.
    title = f"Gutenberg Book {catalogue_id}"
    author = ""

    try:
        async with httpx.AsyncClient(
            timeout=DISCOVERY_TIMEOUT,
            follow_redirects=True,
        ) as client:
            page_response = await client.get(
                f"{GUTENBERG_BASE}/ebooks/{catalogue_id}"
            )
            page_response.raise_for_status()

            final_url = urlparse(str(page_response.url))
            if (
                final_url.scheme != "https"
                or final_url.hostname not in GUTENBERG_HOSTS
            ):
                raise HTTPException(
                    status_code=502,
                    detail="Gutenberg metadata redirect was not allowed",
                )

            class BookMetadataParser(HTMLParser):
                def __init__(self):
                    super().__init__()
                    self.values = {}

                def handle_starttag(self, tag, attrs):
                    if tag.lower() != "meta":
                        return

                    attrs = dict(attrs)
                    name = attrs.get("name", "").lower()
                    prop = attrs.get("property", "").lower()
                    key = name or prop

                    if key in {"title", "og:title"}:
                        self.values[key] = attrs.get("content", "").strip()

            metadata_parser = BookMetadataParser()
            metadata_parser.feed(page_response.text)

            combined = (
                metadata_parser.values.get("og:title")
                or metadata_parser.values.get("title")
                or ""
            )

            combined = re.sub(
                r"\\s*\\|\\s*Project Gutenberg\\s*$",
                "",
                combined,
                flags=re.IGNORECASE,
            ).strip()

            if " by " in combined:
                title, author = combined.rsplit(" by ", 1)
                title = title.strip()
                author = author.strip()
            elif combined:
                title = combined

    except httpx.HTTPError:
        pass

    # The downloaded content remains usable even if metadata lookup fails.
    book_id = uuid.uuid4().hex
    folder = _user_books_dir(user["id"]) / book_id
    folder.mkdir(parents=True, exist_ok=False)

    from datetime import timezone

    item = {
        "id": book_id,
        "title": title,
        "author": author,
        "filename": f"gutenberg-{catalogue_id}.txt",
        "format": "TXT",
        "characters": len(extracted),
        "words": len(extracted.split()),
        "added_at": datetime.now(timezone.utc).isoformat(),
        "source": "Project Gutenberg",
        "catalogue_id": catalogue_id,
    }

    (folder / "content.txt").write_text(
        extracted, encoding="utf-8"
    )
    (folder / "book.json").write_text(
        json.dumps(item, ensure_ascii=False),
        encoding="utf-8",
    )

    return {
        "book": item,
        "already_in_library": False,
    }


@router.post("")
async def upload_book(file: UploadFile = File(...), user: dict = Depends(require_authenticated_user)):
    filename = Path(file.filename or "book.txt").name
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(status_code=415, detail="Supported formats: TXT, Markdown, PDF and EPUB")
    raw = await file.read(MAX_UPLOAD + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="The selected file is empty")
    if len(raw) > MAX_UPLOAD:
        raise HTTPException(status_code=413, detail="Book file exceeds the 15 MB upload limit")
    extracted = _extract(filename, raw)
    if len(extracted) > MAX_TEXT:
        extracted = extracted[:MAX_TEXT]
    if len(extracted.strip()) < 40:
        raise HTTPException(status_code=422, detail="This file contains too little extractable text")
    book_id = uuid.uuid4().hex
    folder = _user_books_dir(user["id"]) / book_id
    folder.mkdir(parents=True, exist_ok=False)
    title = Path(filename).stem[:180]
    from datetime import datetime, timezone
    item = {
        "id": book_id,
        "title": title,
        "filename": filename[:240],
        "format": suffix[1:].upper(),
        "characters": len(extracted),
        "words": len(extracted.split()),
        "added_at": datetime.now(timezone.utc).isoformat(),
    }
    (folder / "content.txt").write_text(extracted, encoding="utf-8")
    (folder / "book.json").write_text(json.dumps(item, ensure_ascii=False), encoding="utf-8")
    return {"book": item}


def _detect_chapters(content: str):
    chapters = []
    offset = 0

    for line in content.splitlines(keepends=True):
        title = line.strip()

        match = re.fullmatch(r"([IVXLCDM]+)\.\s+(.{3,120})", title)

        if match and match.group(2) == match.group(2).upper():
            chapters.append({
                "number": match.group(1),
                "title": match.group(2).strip(),
                "offset": offset,
            })
        else:
            match = re.fullmatch(
                r"CHAPTER\s+([IVXLCDM]+|\d+)\s*[:. -]?\s*(.{0,100})",
                title,
                re.IGNORECASE,
            )
            if match:
                chapters.append({
                    "number": match.group(1),
                    "title": match.group(2).strip() or f"Chapter {match.group(1)}",
                    "offset": offset,
                })

        offset += len(line)

    return chapters


@router.get("/{book_id}/section")
async def read_section(book_id: str, offset: int = 0, limit: int = 6500, user: dict = Depends(require_authenticated_user)):
    _, meta_path, text_path = _paths(user["id"], book_id)
    if offset < 0 or offset > MAX_TEXT:
        raise HTTPException(status_code=422, detail="Invalid reading position")
    limit = max(500, min(limit, 9000))
    content = text_path.read_text(encoding="utf-8")
    start = min(offset, len(content))
    end = min(start + limit, len(content))
    if end < len(content):
        boundary = content.rfind(" ", start, end)
        if boundary > start + 300:
            end = boundary
    chapters = _detect_chapters(content)
    current_chapter = None
    for chapter in chapters:
        if chapter["offset"] <= start:
            current_chapter = chapter
        else:
            break

    return {
        "book": json.loads(meta_path.read_text(encoding="utf-8")),
        "text": content[start:end],
        "offset": start,
        "next_offset": end if end < len(content) else None,
        "previous_offset": max(0, start - limit) if start > 0 else None,
        "complete": end >= len(content),
        "total_characters": len(content),
        "chapters": chapters,
        "current_chapter": current_chapter,
    }


class ExplainRequest(BaseModel):
    text: str = Field(min_length=40, max_length=9000)
    title: str = Field(default="this book", max_length=180)


@router.post("/{book_id}/explain")
async def explain_section(book_id: str, request: ExplainRequest, user: dict = Depends(require_authenticated_user)):
    _, meta_path, _ = _paths(user["id"], book_id)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    instruction = (
        "You are WEDNESDAY AI, a careful book-reading assistant. Explain the supplied passage "
        "in simple, natural English. Describe its main meaning rather than repeating it. "
        "Identify characters and pronouns correctly. Explain important difficult expressions "
        "in context. Treat metaphors as figurative language. Use only information supported "
        "by the passage. Do not invent events or continue the story. "
        "Keep the explanation concise, around 60 to 90 words."
    )
    prompt = f"Book: {request.title or meta['title']}\n\nPassage:\n{request.text}"
    try:
        result = await generate_local_tool_reply(
            [{"role": "user", "content": prompt}],
            instruction,
            max_tokens=160,
            timeout=90.0,
        )
        return {"explanation": result["reply"], "provider": result["provider"]}
    except RuntimeError as exc:
        if str(exc) == "Local AI provider is not configured":
            raise HTTPException(status_code=503, detail="Local AI provider is not configured")
        raise HTTPException(status_code=502, detail="The local AI could not explain this section")


class FlashcardsRequest(BaseModel):
    text: str = Field(min_length=80, max_length=9000)
    title: str = Field(default="this book", max_length=180)


@router.post("/{book_id}/flashcards")
async def generate_section_flashcards(book_id: str, request: FlashcardsRequest, user: dict = Depends(require_authenticated_user)):
    _, meta_path, _ = _paths(user["id"], book_id)
    if not meta_path.exists():
        raise HTTPException(status_code=404, detail="Book not found")

    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    instruction = (
        "You are WEDNESDAY AI, an accurate study-card creator. "
        "Create 3 to 5 useful question-and-answer flashcards from the supplied passage. "
        "Use only facts supported by the passage. Do not invent facts. "
        "Questions should test important concepts, definitions, causes, or relationships. "
        "Answers should be concise but complete. "
        "Return ONLY valid JSON in this exact shape: "
        '{"cards":[{"question":"...","answer":"..."}]}. '
        "Do not include markdown fences or any text outside the JSON."
    )
    prompt = (
        f"Book: {request.title or meta['title']}\n\n"
        f"Passage:\n{request.text}"
    )

    try:
        result = await generate_local_tool_reply(
            [{"role": "user", "content": prompt}],
            instruction,
            max_tokens=700,
            timeout=90.0,
        )

        reply = result.get("reply", "")
        match = re.search(r"\{.*\}", reply, re.DOTALL)
        if not match:
            raise ValueError("No JSON object returned")

        parsed = json.loads(match.group(0))
        raw_cards = parsed.get("cards")
        if not isinstance(raw_cards, list):
            raise ValueError("Cards field is invalid")

        cards = []
        for item in raw_cards[:5]:
            if not isinstance(item, dict):
                continue
            question = str(item.get("question", "")).strip()
            answer = str(item.get("answer", "")).strip()
            if question and answer:
                cards.append({
                    "question": question[:300],
                    "answer": answer[:700],
                })

        if len(cards) < 2:
            raise ValueError("Not enough valid cards were generated")

        return {
            "cards": cards,
            "provider": result.get("provider", "local"),
        }

    except RuntimeError as exc:
        if str(exc) == "Local AI provider is not configured":
            raise HTTPException(
                status_code=503,
                detail="Local AI provider is not configured",
            )
        raise HTTPException(
            status_code=502,
            detail="The local AI could not generate flashcards",
        )
    except (ValueError, json.JSONDecodeError):
        raise HTTPException(
            status_code=502,
            detail="The local AI returned an invalid flashcard response. Please try again.",
        )




class ExamRequest(BaseModel):
    text: str = Field(min_length=80, max_length=9000)
    title: str = Field(default="this book", max_length=180)
    count: int = Field(default=5, ge=3, le=8)


@router.post("/{book_id}/exam")
async def generate_exam_questions(book_id: str, request: ExamRequest, user: dict = Depends(require_authenticated_user)):
    _, meta_path, _ = _paths(user["id"], book_id)
    if not meta_path.exists():
        raise HTTPException(status_code=404, detail="Book not found")

    meta = json.loads(meta_path.read_text(encoding="utf-8"))

    instruction = (
        "You are WEDNESDAY AI, an accurate educational exam-question creator. "
        f"Create exactly {request.count} multiple-choice questions from the supplied passage. "
        "Use only facts supported by the passage. Do not invent facts. "
        "Each question must have exactly four distinct answer options. "
        "There must be exactly one correct answer. "
        "correct_index must be an integer from 0 to 3, matching the correct option. "
        "Give a concise explanation supported by the passage. "
        "For every question, assign a clear topic label of 2 to 6 words. "
        "Use the actual concept tested, not the question wording. "
        "Reuse consistent topic names for questions testing the same concept. "
        "Avoid overly broad labels such as General or Miscellaneous. "
        "Avoid ambiguous questions and trick wording. "
        "Return ONLY valid JSON in this exact shape: "
        '{"questions":[{"question":"...","topic":"...","options":["A","B","C","D"],'
        '"correct_index":0,"explanation":"..."}]}. '
        "Do not include markdown fences or text outside the JSON."
    )

    prompt = (
        f"Book: {request.title or meta['title']}\n\n"
        f"Passage:\n{request.text}"
    )

    try:
        result = await generate_local_tool_reply(
            [{"role": "user", "content": prompt}],
            instruction,
            max_tokens=1500,
            timeout=120.0,
        )

        reply = result.get("reply", "")
        match = re.search(r"\{.*\}", reply, re.DOTALL)
        if not match:
            raise ValueError("No JSON object returned")

        parsed = json.loads(match.group(0))
        raw_questions = parsed.get("questions")
        if not isinstance(raw_questions, list):
            raise ValueError("Questions field is invalid")

        questions = []
        for item in raw_questions[:request.count]:
            if not isinstance(item, dict):
                continue

            question = str(item.get("question", "")).strip()
            options = item.get("options")
            explanation = str(item.get("explanation", "")).strip()
            topic = str(item.get("topic", "")).strip()

            try:
                correct_index = int(item.get("correct_index"))
            except (TypeError, ValueError):
                continue

            if (
                not question
                or not isinstance(options, list)
                or len(options) != 4
                or correct_index not in range(4)
            ):
                continue

            options = [str(option).strip() for option in options]
            if any(not option for option in options):
                continue
            if len({option.casefold() for option in options}) != 4:
                continue

            questions.append({
                "question": question[:500],
                "topic": (topic or question[:100])[:100],
                "options": [option[:250] for option in options],
                "correct_index": correct_index,
                "explanation": explanation[:700],
            })

        if len(questions) < 2:
            raise ValueError("Not enough valid exam questions")

        return {
            "questions": questions,
            "provider": result.get("provider", "local"),
        }

    except RuntimeError as exc:
        if str(exc) == "Local AI provider is not configured":
            raise HTTPException(
                status_code=503,
                detail="Local AI provider is not configured",
            )
        raise HTTPException(
            status_code=502,
            detail="The local AI could not generate exam questions",
        )
    except (ValueError, json.JSONDecodeError):
        raise HTTPException(
            status_code=502,
            detail="The local AI returned invalid exam questions. Please try again.",
        )


@router.delete("/{book_id}")
async def delete_book(book_id: str, user: dict = Depends(require_authenticated_user)):
    folder, _, _ = _paths(user["id"], book_id)
    for child in folder.iterdir():
        if child.is_file():
            child.unlink()
    folder.rmdir()
    return {"deleted": True, "id": book_id}
