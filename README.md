# Perplexity Clone Backend

A backend service for a Perplexity-style AI search and answer application. It combines web search, specialized search agents, LLMs, embeddings, streaming responses, and WebSocket support.

## Features

* 🤖 AI-powered chat
* 🔎 Web search using SearXNG
* 📚 Academic search
* 🖼️ Image search
* 🎥 Video search
* ▶️ YouTube search
* 👽 Reddit search
* ✍️ Writing assistant
* 💡 Suggestion generation
* 📡 Streaming chat responses
* 🔌 WebSocket support
* 🧠 Embeddings and similarity computation
* 💬 Chat history management

## Project Structure

```text
src/
├── agents/
│   ├── academicSearchAgent.ts
│   ├── imageSearchAgent.ts
│   ├── redditSearchAgent.ts
│   ├── suggestionGeneratorAgent.ts
│   ├── videoSearchAgent.ts
│   ├── webSearchAgent.ts
│   ├── writingAssistant.ts
│   └── youtubeSearch.ts
│
├── lib/
│   ├── embeddings.ts
│   ├── llm.ts
│   ├── searxng.ts
│   └── outputParsers/
│       └── ListLineOutputParser.ts
│
├── routes/
│   ├── chat-stream.ts
│   ├── chat.ts
│   └── normalChat.ts
│
├── services/
│   ├── academicSearch.ts
│   ├── chatHistory.ts
│   └── search.ts
│
├── tests/
│   └── websocket.ts
│
├── types/
│   └── env.d.ts
│
└── utils/
    ├── computeSimilarity.ts
    ├── formatHistory.ts
    └── handleStream.ts
```

## Tech Stack

* Node.js
* TypeScript
* Express
* WebSockets
* LLM APIs
* SearXNG
* Embeddings
* AI Search Agents

## Getting Started

### 1. Clone the repository

```bash
git clone: https://github.com/aasthachoudhary791-sudo/Perplexity-Clone.git
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root:

```env
# Add your required API keys and configuration here
```

Do not commit your `.env` file to GitHub.

### 4. Start the development server

```bash
npm run dev
```

### 5. Build the project

```bash
npm run build
```

### 6. Start the production server

```bash
npm start
```

> The exact npm commands may vary depending on the scripts configured in `package.json`.

## API

The backend provides endpoints for AI chat, streaming chat, normal chat, search, and other AI-powered functionality.

Example structure:

```text
/api/chat
/api/chat-stream
```

Check the route files in `src/routes/` for the current API implementation.

## Environment Variables

Depending on the enabled features, the application may require configuration for:

* LLM provider/API key
* Embedding provider/API key
* SearXNG URL
* Other search APIs
* Server configuration

Keep all secrets in `.env` and never commit them to the repository.

## Development

Run the development server:

```bash
npm run dev
```

The backend can then be connected to a frontend application that consumes the chat and search APIs.

## Contributing

1. Fork the repository.
2. Create a feature branch.

```bash
git checkout -b feature/my-feature
```

3. Make your changes.
4. Commit your changes.

```bash
git add .
git commit -m "Add my feature"
```

5. Push the branch.

```bash
git push origin feature/my-feature
```

6. Open a Pull Request.

## Security

Never commit:

```text
.env
API keys
Access tokens
Private credentials
Database passwords
```

Make sure sensitive environment variables are included in `.gitignore`.

