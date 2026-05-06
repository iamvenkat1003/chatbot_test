from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import auth, chat, documents
from app.core.database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Chatbot API", version="0.1.0")
frontend_dir = Path("frontend")

app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(documents.router)

app.mount("/static", StaticFiles(directory=frontend_dir), name="static")


@app.get("/", include_in_schema=False)
def frontend():
    return FileResponse(frontend_dir / "index.html")


@app.get("/health")
def health_check():
    return {"status": "ok"}
