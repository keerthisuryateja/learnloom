import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
const values = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
const mount = (App) =>
  createRoot(document.getElementById("root")!).render(<App />);
function App() {
  const [me, set] = useState<any>(),
    [error, err] = useState(""),
    [answers, reply] = useState({});
  async function api(path: string, body?: object) {
    const r = await fetch("/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: sessionStorage.token || "",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.error);
    return data;
  }
  async function run(fn) {
    err("");
    try {
      await fn();
      set(await api("courses"));
    } catch (e) {
      err(e.message);
    }
  }
  useEffect(() => {
    if (sessionStorage.token) run(() => {});
  }, []);
  return (
    <main>
      <header>
        <strong>Learnloom</strong>
        {me && (
          <button
            className="light"
            onClick={() => {
              sessionStorage.removeItem("token");
              location.reload();
            }}
          >
            {me.name} · Sign out
          </button>
        )}
      </header>
      <small>{me?.teacher ? "INSTRUCTOR STUDIO" : "STUDY SPACE"}</small>
      <h1>{me ? "My courses" : "Learn at your pace."}</h1>
      <p role="alert" className="error">
        {error}
      </p>
      {!me ? (
        <section>
          <form
            onSubmit={(e) => {
              const data = values(e);
              run(async () => {
                sessionStorage.token = (
                  await api("auth", { ...data, register: !!data.register })
                ).token;
              });
            }}
          >
            <input name="name" placeholder="Username" required />
            <input
              type="password"
              name="password"
              placeholder="Password · 8+ characters"
              required
            />
            <label>
              <input
                style={{ width: "auto" }}
                type="checkbox"
                name="register"
              />{" "}
              Create account
            </label>
            <button>Continue</button>
          </form>
        </section>
      ) : (
        <>
          {!!me.teacher && (
            <section>
              <details>
                <summary>＋ Publish course</summary>
                <form
                  onSubmit={(e) => {
                    const data = values(e),
                      f = e.currentTarget;
                    run(async () => {
                      await api("courses", data);
                      f.reset();
                    });
                  }}
                >
                  <input name="title" required placeholder="Course title" />
                  <textarea
                    required
                    name="notes"
                    placeholder="One lesson per line"
                  />
                  <button>Publish</button>
                </form>
              </details>
            </section>
          )}
          {me.courses.map(({ id, title, notes, step }) => {
            const lines = notes.split("\n");
            return (
              <article key={id}>
                <small>{lines.length} LESSONS</small>
                <h2>{title}</h2>
                {step == null ? (
                  <button
                    onClick={() => run(() => api("progress", { id, step: 0 }))}
                  >
                    Enroll
                  </button>
                ) : (
                  <>
                    <progress value={step} max={lines.length} />
                    <small>
                      {step} / {lines.length} complete
                    </small>
                    {lines.map((l, i) => (
                      <details key={i} open={step === i}>
                        <summary>
                          {i < step ? "✓ " : "Lesson "}
                          {i + 1}
                        </summary>
                        <p>{l}</p>
                        {step === i && (
                          <button
                            onClick={() =>
                              run(() => api("progress", { id, step: i + 1 }))
                            }
                          >
                            Complete lesson
                          </button>
                        )}
                      </details>
                    ))}
                    <aside>
                      <small>COURSE ASSISTANT</small>
                      <form
                        onSubmit={(e) => {
                          let data = values(e);
                          run(async () => {
                            const a = await api("ask", { id, ...data });
                            reply((old) => ({
                              ...old,
                              [id]: a.answer + "\n" + a.sources,
                            }));
                          });
                        }}
                      >
                        <input
                          required
                          name="question"
                          placeholder="Ask about your lessons"
                        />
                        <button>Ask</button>
                      </form>
                      {answers[id] && <p>{answers[id]}</p>}
                    </aside>
                  </>
                )}
              </article>
            );
          })}
        </>
      )}
    </main>
  );
}
mount(App);
