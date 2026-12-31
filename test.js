import test from "node:test";
import assert from "node:assert/strict";
process.env.DB = ":memory:";
const { app } = await import("./server.js");
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const post = async (path, body, token = "") => {
  const r = await fetch("http://127.0.0.1:" + server.address().port + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify(body),
  });
  return r.json();
};
test.after(() => server.close());
test("teacher publishing, learner restrictions, retrieval and progress", async () => {
  const auth = (name) =>
    post("/auth", { name, password: "test-only", register: true });
  const teacher = await auth("teacher"),
    student = await auth("learner");
  const data = { title: "Data", notes: "MongoDB stores documents" };
  assert.ok((await post("/courses", data, student.token)).error);
  assert.ok((await post("/courses", data, teacher.token)).ok);
  assert.equal(
    (await post("/progress", { id: 2, step: 1 }, student.token)).step,
    1,
  );
  assert.match(
    (await post("/ask", { id: 2, question: "MongoDB" }, student.token)).sources,
    /documents/,
  );
});
