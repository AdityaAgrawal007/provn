// SAMPLE DATA. A made-up applicant and project for people without a repository.
// SAMPLE.fetch stands in for GitHub and the demo site, so nothing leaves the server.

const CODE = "provn-sample-code";
const REPO_URL = "https://github.com/provn-sample/shipment-tracker";
const DEMO_URL = "https://shipment-tracker.example/";

const repoFiles = [
  { path: "provn-verify.txt", content: `${CODE}\n` },
  { path: "README.md", content: "# Shipment tracker (sample)\n\nA made-up project for the Provn sample run.\n" },
  { path: "requirements.txt", content: "fastapi\nuvicorn\n" },
  {
    path: "schema.sql",
    content: `CREATE TABLE shipments (
  id INTEGER PRIMARY KEY,
  destination TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'packed'
);
`,
  },
  {
    path: "app/main.py",
    content: `from fastapi import FastAPI, HTTPException

from app.store import find_shipment, move_shipment

app = FastAPI(title="Sample shipment tracker")


@app.get("/shipments/{shipment_id}")
def read_shipment(shipment_id: int):
    shipment = find_shipment(shipment_id)
    if shipment is None:
        raise HTTPException(status_code=404, detail="No such shipment")
    return shipment


@app.post("/shipments/{shipment_id}/status")
def update_status(shipment_id: int, status: str):
    try:
        return move_shipment(shipment_id, status)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
`,
  },
  {
    path: "app/store.py",
    content: `import sqlite3

ORDER = ["packed", "shipped", "delivered"]


def connect():
    db = sqlite3.connect("shipments.db")
    db.row_factory = sqlite3.Row
    return db


def find_shipment(shipment_id):
    with connect() as db:
        row = db.execute(
            "SELECT id, destination, status FROM shipments WHERE id = ?",
            (shipment_id,),
        ).fetchone()
    return dict(row) if row else None


def move_shipment(shipment_id, status):
    shipment = find_shipment(shipment_id)
    if shipment is None or status not in ORDER:
        raise ValueError("Unknown shipment or status")
    if ORDER.index(status) != ORDER.index(shipment["status"]) + 1:
        raise ValueError("A shipment moves one step at a time")
    with connect() as db:
        db.execute("UPDATE shipments SET status = ? WHERE id = ?", (status, shipment_id))
    return {**shipment, "status": status}
`,
  },
];

const json = (data, status = 200) => Response.json(data, { status });

function base64(text) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
}

async function sampleFetch(input) {
  const url = new URL(typeof input === "string" ? input : input.url ?? input.href);
  if (url.href === DEMO_URL) return new Response("Sample demo page", { status: 200 });
  const base = "/repos/provn-sample/shipment-tracker";
  if (url.origin !== "https://api.github.com" || !url.pathname.startsWith(base)) return json({ message: "Not Found" }, 404);
  const rest = url.pathname.slice(base.length);
  if (rest === "") {
    return json({
      private: false, fork: false, default_branch: "main", created_at: "2026-03-01T00:00:00Z",
      owner: { login: "provn-sample", type: "User" },
    });
  }
  if (rest === "/git/trees/main") {
    return json({
      truncated: false,
      tree: repoFiles.map((file, i) => ({
        path: file.path, type: "blob", sha: `sample${i}`, size: new TextEncoder().encode(file.content).length,
      })),
    });
  }
  if (rest === "/commits") return json(Array.from({ length: 6 }, () => ({ author: { login: "provn-sample" } })));
  const file = repoFiles[/^\/git\/blobs\/sample(\d+)$/.exec(rest)?.[1]];
  return file ? json({ encoding: "base64", content: base64(file.content) }) : json({ message: "Not Found" }, 404);
}

export const SAMPLE = {
  application: {
    jobId: "backend",
    name: "Sample Applicant",
    email: "sample.applicant@example.com",
    draft: "Sample draft. I built a small shipment tracker with Python, FastAPI and SQL.",
    repoUrl: REPO_URL,
    demoUrl: DEMO_URL,
    codeId: "sample",
    claimedSkills: ["Python", "FastAPI", "SQL"],
    sample: true,
  },
  code: CODE,
  repoFiles,
  fetch: sampleFetch,
};
