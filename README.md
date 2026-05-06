# Chatbot API

A FastAPI chatbot backend that grows through the full path:

1. Simple chatbot endpoint
2. Conversation history
3. User accounts with JWT auth
4. File upload
5. Question answering over uploaded documents

The app uses SQLite locally and can call an OpenAI-compatible model when `OPENAI_API_KEY` is configured. Without an API key, it returns a simple local fallback response so the API still runs.

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Open the interactive API docs:

```text
http://localhost:8000/docs
```

Open the browser app:

```text
http://localhost:8000
```

## Environment

```bash
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=your_model_here
SECRET_KEY=change_this_for_real_apps
DATABASE_URL=sqlite:///./chatbot.db
```

## Main Endpoints

- `GET /` - browser chatbot application
- `POST /auth/register` - create an account
- `POST /auth/login` - get an access token
- `POST /chat` - send a chatbot message
- `GET /conversations` - list conversation history
- `GET /conversations/{conversation_id}` - read one conversation
- `POST /documents` - upload a `.txt`, `.md`, or `.pdf`
- `POST /documents/{document_id}/ask` - ask questions about an uploaded document

## Example Chat Request

```bash
curl -X POST http://localhost:8000/chat \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"text":"Explain APIs in simple terms."}'
```
