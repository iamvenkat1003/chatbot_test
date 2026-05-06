const state = {
  token: localStorage.getItem("chatbot_token"),
  email: localStorage.getItem("chatbot_email"),
  authMode: "login",
  conversationId: null,
  conversations: [],
  documents: [],
};

const elements = {
  authPanel: document.querySelector("#authPanel"),
  authForm: document.querySelector("#authForm"),
  loginTab: document.querySelector("#loginTab"),
  registerTab: document.querySelector("#registerTab"),
  authSubmitText: document.querySelector("#authSubmitText"),
  email: document.querySelector("#email"),
  password: document.querySelector("#password"),
  sessionLabel: document.querySelector("#sessionLabel"),
  logoutButton: document.querySelector("#logoutButton"),
  signedInOnly: document.querySelectorAll(".signed-in-only"),
  chatForm: document.querySelector("#chatForm"),
  messageInput: document.querySelector("#messageInput"),
  messages: document.querySelector("#messages"),
  conversationList: document.querySelector("#conversationList"),
  conversationTitle: document.querySelector("#conversationTitle"),
  newChatButton: document.querySelector("#newChatButton"),
  uploadForm: document.querySelector("#uploadForm"),
  documentFile: document.querySelector("#documentFile"),
  documentSelect: document.querySelector("#documentSelect"),
  documentQuestionForm: document.querySelector("#documentQuestionForm"),
  documentQuestion: document.querySelector("#documentQuestion"),
  toast: document.querySelector("#toast"),
};

function authHeaders() {
  return state.token ? { Authorization: `Bearer ${state.token}` } : {};
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    throw new Error(data?.detail || "Request failed");
  }
  return data;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.remove("hidden");
  window.setTimeout(() => elements.toast.classList.add("hidden"), 3200);
}

function setAuthMode(mode) {
  state.authMode = mode;
  elements.loginTab.classList.toggle("active", mode === "login");
  elements.registerTab.classList.toggle("active", mode === "register");
  elements.authSubmitText.textContent = mode === "login" ? "Login" : "Create account";
}

function renderSession() {
  const signedIn = Boolean(state.token);
  elements.authPanel.classList.toggle("hidden", signedIn);
  elements.sessionLabel.textContent = signedIn ? state.email : "Not signed in";
  elements.signedInOnly.forEach((node) => node.classList.toggle("hidden", !signedIn));
}

function clearMessages() {
  elements.messages.innerHTML = `
    <div class="empty-state">
      <h3>Ask anything</h3>
      <p>Sign in, send a message, or upload a document and ask about it.</p>
    </div>
  `;
}

function appendMessage(role, content) {
  const empty = elements.messages.querySelector(".empty-state");
  if (empty) empty.remove();

  const message = document.createElement("div");
  message.className = `message ${role}`;
  message.textContent = content;
  elements.messages.appendChild(message);
  elements.messages.scrollTop = elements.messages.scrollHeight;
}

function renderConversations() {
  elements.conversationList.innerHTML = "";

  if (!state.conversations.length) {
    const empty = document.createElement("p");
    empty.className = "eyebrow";
    empty.textContent = "No conversations yet";
    elements.conversationList.appendChild(empty);
    return;
  }

  state.conversations.forEach((conversation) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "conversation-item";
    button.classList.toggle("active", conversation.id === state.conversationId);
    button.textContent = conversation.title;
    button.addEventListener("click", () => loadConversation(conversation.id));
    elements.conversationList.appendChild(button);
  });
}

function renderDocuments() {
  elements.documentSelect.innerHTML = '<option value="">No document selected</option>';

  state.documents.forEach((documentItem) => {
    const option = document.createElement("option");
    option.value = documentItem.id;
    option.textContent = documentItem.filename;
    elements.documentSelect.appendChild(option);
  });
}

async function refreshConversations() {
  state.conversations = await request("/conversations");
  renderConversations();
}

async function refreshDocuments() {
  state.documents = await request("/documents");
  renderDocuments();
}

async function loadConversation(conversationId) {
  const conversation = await request(`/conversations/${conversationId}`);
  state.conversationId = conversation.id;
  elements.conversationTitle.textContent = conversation.title;
  elements.messages.innerHTML = "";
  conversation.messages.forEach((message) => appendMessage(message.role, message.content));
  renderConversations();
}

async function boot() {
  renderSession();
  clearMessages();

  if (!state.token) return;

  try {
    await Promise.all([refreshConversations(), refreshDocuments()]);
  } catch (error) {
    localStorage.removeItem("chatbot_token");
    localStorage.removeItem("chatbot_email");
    state.token = null;
    state.email = null;
    renderSession();
    showToast("Please sign in again.");
  }
}

elements.loginTab.addEventListener("click", () => setAuthMode("login"));
elements.registerTab.addEventListener("click", () => setAuthMode("register"));

elements.authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = elements.email.value.trim();
  const password = elements.password.value;
  const path = state.authMode === "login" ? "/auth/login" : "/auth/register";

  try {
    const data = await request(path, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    state.token = data.access_token;
    state.email = email;
    localStorage.setItem("chatbot_token", state.token);
    localStorage.setItem("chatbot_email", state.email);
    renderSession();
    await Promise.all([refreshConversations(), refreshDocuments()]);
    showToast("Signed in");
  } catch (error) {
    showToast(error.message);
  }
});

elements.logoutButton.addEventListener("click", () => {
  localStorage.removeItem("chatbot_token");
  localStorage.removeItem("chatbot_email");
  state.token = null;
  state.email = null;
  state.conversationId = null;
  state.conversations = [];
  state.documents = [];
  elements.conversationTitle.textContent = "New conversation";
  renderSession();
  clearMessages();
  renderConversations();
  renderDocuments();
});

elements.newChatButton.addEventListener("click", () => {
  state.conversationId = null;
  elements.conversationTitle.textContent = "New conversation";
  clearMessages();
  renderConversations();
});

elements.chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!state.token) {
    showToast("Sign in first.");
    return;
  }

  const text = elements.messageInput.value.trim();
  if (!text) return;

  elements.messageInput.value = "";
  appendMessage("user", text);

  try {
    const data = await request("/chat", {
      method: "POST",
      body: JSON.stringify({ text, conversation_id: state.conversationId }),
    });
    state.conversationId = data.conversation_id;
    appendMessage("assistant", data.answer);
    await refreshConversations();
  } catch (error) {
    appendMessage("assistant", error.message);
  }
});

elements.uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const file = elements.documentFile.files[0];
  if (!file) {
    showToast("Choose a document first.");
    return;
  }

  const formData = new FormData();
  formData.append("file", file);

  try {
    const documentItem = await request("/documents", {
      method: "POST",
      body: formData,
    });
    elements.documentFile.value = "";
    await refreshDocuments();
    elements.documentSelect.value = documentItem.id;
    showToast("Document uploaded");
  } catch (error) {
    showToast(error.message);
  }
});

elements.documentQuestionForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const documentId = elements.documentSelect.value;
  const question = elements.documentQuestion.value.trim();

  if (!documentId) {
    showToast("Select a document first.");
    return;
  }
  if (!question) return;

  elements.documentQuestion.value = "";
  appendMessage("user", `Document question: ${question}`);

  try {
    const data = await request(`/documents/${documentId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    });
    appendMessage("assistant", data.answer);
  } catch (error) {
    appendMessage("assistant", error.message);
  }
});

boot();
