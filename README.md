# Learnloom

Publish short courses and track each learner's progress. The first registered account becomes the instructor. Register another username in a separate browser session to try the student flow.

## Run

Use Node.js 24 or newer. Run `npm ci`, then `npm start`. Open http://127.0.0.1:3100. Run `npm test` for the build and API tests.

Enroll in HTTP essentials and ask “What does POST do?” The assistant ranks lessons by shared words and shows the top three excerpts. To enable generated answers, start Ollama locally with an installed model and set OLLAMA_MODEL to its name before starting the app. If inference fails, the app displays the source excerpts. Search uses lexical matching and may miss synonyms.

## Design

React and TypeScript frontend, Express REST routes, SQLite storage and signed JWTs. Set JWT_SECRET to a long random value to preserve sessions across restarts. Passwords use scrypt with individual salts. Publish courses with one lesson per line. Progress counts completed lessons per user.

Local demo. Keep registration private until the instructor account exists. Review generated responses against the sources.
