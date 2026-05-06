from openai import OpenAI

from app.core.config import get_settings


def generate_chat_response(
    user_text: str, history: list[dict[str, str]] | None = None
) -> str:
    messages = [
        {
            "role": "system",
            "content": (
                "You are a helpful chatbot. Answer clearly, be concise, and ask a "
                "follow-up question only when the user request is ambiguous."
            ),
        }
    ]
    messages.extend(history or [])
    messages.append({"role": "user", "content": user_text})

    return _call_model(messages) or _fallback_chat_response(user_text)


def generate_document_answer(question: str, context: str) -> str:
    messages = [
        {
            "role": "system",
            "content": (
                "Answer the user's question using only the provided document context. "
                "If the answer is not in the context, say you cannot find it in the document."
            ),
        },
        {
            "role": "user",
            "content": f"Document context:\n{context}\n\nQuestion: {question}",
        },
    ]
    return _call_model(messages) or _fallback_document_response(question, context)


def _call_model(messages: list[dict[str, str]]) -> str | None:
    settings = get_settings()
    if not settings.openai_api_key or not settings.openai_model:
        return None

    client = OpenAI(api_key=settings.openai_api_key)
    response = client.chat.completions.create(
        model=settings.openai_model,
        messages=messages,
        temperature=0.4,
    )
    return response.choices[0].message.content


def _fallback_chat_response(user_text: str) -> str:
    return (
        "I received your message, but no AI model is configured yet. "
        "Set OPENAI_API_KEY and OPENAI_MODEL in .env to enable full chatbot responses. "
        f"Your message was: {user_text}"
    )


def _fallback_document_response(question: str, context: str) -> str:
    preview = context[:800].strip()
    return (
        "No AI model is configured yet, so here is the most relevant document excerpt "
        f"I found for your question, '{question}':\n\n{preview}"
    )

