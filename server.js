import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
export const app = express();
const db = new DatabaseSync(process.env.DB || "app.sqlite");
const sql = (q) => db.prepare(q);
const key = () => randomBytes(20).toString("hex");
app.use(express.json(), express.static("public"));
import jwt from "jsonwebtoken";
import { scryptSync } from "node:crypto";
const secret = process.env.JWT_SECRET || key();
db.exec(`CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,hash TEXT,salt TEXT,teacher INTEGER);
CREATE TABLE IF NOT EXISTS courses(id INTEGER PRIMARY KEY,title TEXT,notes TEXT);
CREATE TABLE IF NOT EXISTS progress(name TEXT,course INTEGER,step INTEGER,PRIMARY KEY(name,course));`);
if (!sql("SELECT id FROM courses LIMIT 1").get())
  sql("INSERT INTO courses(title,notes) VALUES(?,?)").run(
    "HTTP essentials",
    "GET retrieves a resource. A successful response commonly returns 200.\nPOST sends new data to a service. A successful creation can return 201.\nUse 404 when a requested resource cannot be found.",
  );
app.post("/auth", (req, res) => {
  const { name, password, register } = req.body;
  if (
    !/^[a-zA-Z0-9_-]{2,32}$/.test(name || "") ||
    typeof password !== "string" ||
    password.length < 8
  )
    return res
      .status(400)
      .json({
        error: "Use a simple username and at least 8 password characters.",
      });
  let user = sql("SELECT * FROM users WHERE name=?").get(name);
  if (register && user)
    return res.status(409).json({ error: "Name already taken" });
  const salt = user?.salt || key(),
    hash = scryptSync(password, salt, 32).toString("hex");
  if (register) {
    sql("INSERT INTO users VALUES(?,?,?,NOT EXISTS(SELECT 1 FROM users))").run(
      name,
      hash,
      salt,
    );
    user = sql("SELECT * FROM users WHERE name=?").get(name);
  }
  if (user?.hash !== hash)
    return res.status(401).json({ error: "Check your login" });
  res.json({
    token: jwt.sign({ name, teacher: user.teacher }, secret, {
      expiresIn: "8h",
    }),
  });
});
app.use((req, res, next) => {
  try {
    req.user = jwt.verify(req.get("Authorization"), secret);
  } catch {
    return res.status(401).json({ error: "Sign in again" });
  }
  next();
});
app.get("/courses", (req, res) =>
  res.json({
    ...req.user,
    courses: sql(
      "SELECT c.*,p.step FROM courses c LEFT JOIN progress p ON c.id=p.course AND p.name=?",
    ).all(req.user.name),
  }),
);
app.post("/courses", (req, res) => {
  if (!req.user.teacher)
    return res.status(403).json({ error: "Instructor required" });
  const { title, notes } = req.body;
  if (!title?.trim() || !notes?.trim())
    return res.status(400).json({ error: "Add lessons first" });
  sql("INSERT INTO courses(title,notes) VALUES(?,?)").run(
    title,
    notes.trim().replace(/\n+/g, "\n"),
  );
  res.json({ ok: true });
});
app.post("/progress", (req, res) => {
  const { id, step } = req.body;
  const c = sql("SELECT * FROM courses WHERE id=?").get(id);
  if (
    !c ||
    !Number.isInteger(step) ||
    step < 0 ||
    step > c.notes.split("\n").length
  )
    return res.status(400).json({ error: "Invalid progress" });
  sql("INSERT OR REPLACE INTO progress VALUES(?,?,?)").run(
    req.user.name,
    id,
    step,
  );
  res.json({ step });
});
app.post("/ask", async (req, res) => {
  const { id, question } = req.body;
  const course = sql("SELECT notes FROM courses WHERE id=?").get(id);
  if (!course || !question?.trim())
    return res
      .status(400)
      .json({ error: "Choose a course and enter a question" });
  const words = (s) =>
    new Set(
      s
        .toLowerCase()
        .match(/[a-z0-9]+/g)
        ?.filter((w) => w.length > 2) || [],
    );
  const query = words(question);
  const hits = course.notes
    .split("\n")
    .map((line, i) => ({
      line,
      i: i + 1,
      score: [...words(line)].filter((w) => query.has(w)).length,
    }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const sources = hits.map((h) => "Lesson " + h.i + " — " + h.line).join("\n");
  if (sources && process.env.OLLAMA_MODEL) {
    try {
      const r = await fetch("http://127.0.0.1:11434/api/generate", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL,
          stream: false,
          prompt:
            "Answer using only these lesson excerpts. Say if evidence is missing.\n" +
            sources +
            "\nQuestion: " +
            question,
        }),
      });
      const { response } = await r.json();
      if (response) return res.json({ answer: response, sources });
    } catch {}
  }
  res.json({
    answer: sources
      ? "Matching lesson excerpts"
      : "No match. Try a term from the lessons.",
    sources,
  });
});
if (!process.env.NODE_TEST_CONTEXT) app.listen(3100, "127.0.0.1");
