const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs/promises");

const app = express();

const server_dir = __dirname;
const project_root = path.join(server_dir, "..");
const client_dir = path.join(project_root, "client");
const client_index_html = path.join(client_dir, "index.html");

const documents_dir = path.join(server_dir, "documents");

async function ensure_documents_dir() {
  await fs.mkdir(documents_dir, { recursive: true });
}

function make_safe_filename({ original_name }) {
  const base = path.basename(original_name || "upload");
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
  return cleaned.length ? cleaned : "upload";
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, documents_dir),
  filename: (_req, file, cb) => {
    const safe_name = make_safe_filename({ original_name: file.originalname });
    cb(null, safe_name);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});

app.get("/", (_req, res) => res.sendFile(client_index_html));

app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file)
    return res
      .status(400)
      .type("html")
      .send('No file received. <a href="/">Go back</a>.');

  const stored_path = path.relative(project_root, req.file.path);
  res.type("html").send(`<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Uploaded</title></head>
  <body style="font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; padding: 40px 16px;">
    <div style="max-width: 720px; margin: 0 auto;">
      <h1 style="margin: 0 0 12px; font-size: 20px;">Upload complete</h1>
      <p style="margin: 0 0 10px;">Saved as:</p>
      <pre style="padding: 12px; border-radius: 12px; border: 1px solid rgba(127,127,127,.35); overflow: auto;">${stored_path}</pre>
      <p style="margin: 12px 0 0;"><a href="/">Upload another</a></p>
    </div>
  </body>
</html>`);
});

app.use((err, _req, res, _next) => {
  const message = err?.message || "Upload failed";
  res.status(500).type("html").send(`${message}. <a href="/">Go back</a>.`);
});

const port = Number(process.env.PORT || 3000);
ensure_documents_dir()
  .then(() => {
    app.listen(port, () =>
      console.log(`Server running at http://localhost:${port}`)
    );
  })
  .catch((error) => {
    console.error("Failed to create documents directory:", error);
    process.exit(1);
  });
