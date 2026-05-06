import re
from io import BytesIO

from fastapi import HTTPException, UploadFile
from pypdf import PdfReader


SUPPORTED_EXTENSIONS = {".txt", ".md", ".pdf"}


async def extract_text_from_upload(file: UploadFile) -> str:
    filename = file.filename or ""
    extension = _extension(filename)
    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only .txt, .md, and .pdf files are supported",
        )

    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File must be 10 MB or smaller")

    if extension == ".pdf":
        return _extract_pdf_text(data)
    return data.decode("utf-8", errors="ignore")


def find_relevant_context(content: str, question: str, max_chars: int = 5000) -> str:
    chunks = _chunk_text(content)
    query_terms = set(_terms(question))

    scored_chunks = []
    for chunk in chunks:
        terms = set(_terms(chunk))
        score = len(query_terms.intersection(terms))
        scored_chunks.append((score, chunk))

    scored_chunks.sort(key=lambda item: item[0], reverse=True)
    selected = [chunk for score, chunk in scored_chunks[:4] if score > 0]
    if not selected:
        selected = chunks[:2]

    return "\n\n".join(selected)[:max_chars]


def _extract_pdf_text(data: bytes) -> str:
    reader = PdfReader(BytesIO(data))
    page_text = [page.extract_text() or "" for page in reader.pages]
    return "\n\n".join(page_text)


def _chunk_text(content: str, chunk_size: int = 1200) -> list[str]:
    clean = re.sub(r"\s+", " ", content).strip()
    if not clean:
        return []
    return [clean[index : index + chunk_size] for index in range(0, len(clean), chunk_size)]


def _terms(text: str) -> list[str]:
    return re.findall(r"[a-zA-Z0-9]+", text.lower())


def _extension(filename: str) -> str:
    index = filename.rfind(".")
    return filename[index:].lower() if index != -1 else ""

