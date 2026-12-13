# Aryan Shrivastav · portfolio ("Agent swarm")

Static site: `index.html`, `styles.css`, `app.js`, `favicon.svg`, `Aryan_Shrivastav_Resume.pdf`. No build step, no dependencies (Google Fonts only).

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

Deploy: works as-is on GitHub Pages (push to a repo, Settings › Pages › deploy from branch, root), Vercel or Netlify (framework "Other", no build command, output dir `.`).

Edit copy in `index.html`; agent tasks, pipeline phases and cursor agents live in the data block at the top of `app.js`.
