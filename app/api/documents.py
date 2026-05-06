from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models.entities import Document, User
from app.models.schemas import (
    DocumentQuestionRequest,
    DocumentQuestionResponse,
    DocumentResponse,
)
from app.services.documents import extract_text_from_upload, find_relevant_context
from app.services.llm import generate_document_answer

router = APIRouter(prefix="/documents", tags=["documents"])


@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await extract_text_from_upload(file)
    if not content.strip():
        raise HTTPException(status_code=400, detail="Document contains no readable text")

    document = Document(
        user_id=current_user.id,
        filename=file.filename or "uploaded-document",
        content=content,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    return db.scalars(
        select(Document)
        .where(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
    ).all()


@router.post("/{document_id}/ask", response_model=DocumentQuestionResponse)
def ask_document(
    document_id: int,
    payload: DocumentQuestionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == current_user.id,
        )
    )
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")

    context = find_relevant_context(document.content, payload.question)
    answer = generate_document_answer(payload.question, context)
    return DocumentQuestionResponse(document_id=document.id, answer=answer)

