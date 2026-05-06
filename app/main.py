from fastapi import FastAPI

from app.api import auth, chat, documents
from app.core.database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Chatbot API", version="0.1.0")

app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(documents.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}

