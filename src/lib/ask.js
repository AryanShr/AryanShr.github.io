// The archive's toy query engine: TF-IDF over words and letter triples, run in
// the browser against the facts below. [keywords, answer, sql, drawers opened]
export const FACTS = [
  ['who is aryan about introduce yourself summary name', 'Aryan Shrivastav, an AI engineer in Pune who ships production fintech systems.', "SELECT name, role, city FROM people WHERE id = 1"],
  ['study studied college university degree education school nit goa gpa grade btech graduate', 'B.Tech in Computer Science and Engineering at NIT Goa, 2020 to 2024. GPA 8.93 out of 10.', 'SELECT school, degree, gpa FROM education'],
  ['work job company employer current role title position winjit doing now', 'Project Engineer (SDE-2) and AI Initiative Lead at Winjit Technologies. Joined June 2024, promoted April 2026.', 'SELECT title, company, since FROM jobs WHERE until IS NULL'],
  ['experience years long career history seniority', '2.5+ years building production systems since June 2024, after two internships.', 'SELECT sum(years) FROM jobs'],
  ['won win wins winner winning hackathon hackathons prize award awards first place hackai iit bombay travel assistant achievement anything', 'Yes. First of 500+ teams at HackAI, IIT Bombay Techfest, in December 2023, with an AI travel assistant.', "SELECT event, place FROM contests ORDER BY place LIMIT 1"],
  ['ctf capture flag security cybersecurity hack hacker hacking contest vapt', 'First place in a 14-hour Capture the Flag contest at Goa College of Engineering in April 2024. At work, WinSec checks code before every push.', "SELECT event, place FROM contests WHERE kind = 'security'"],
  ['data science scientist datathon datathons analysis recommender sentiment kaggle statistics pandas', 'Third place at two datathons, BITS Pilani in 2022 and IIT BHU in 2023, plus recommender and sentiment projects.', "SELECT event, place FROM contests WHERE kind = 'datathon'"],
  ['icpc leetcode competitive programming algorithm algorithms data structures dsa coding rating knight problems', 'ICPC Asia Amritapuri regionalist, top 228 of 3,368 teams. LeetCode Knight, rated 1909, 600+ problems solved.', "SELECT site, rating, solved FROM practice"],
  ['hackrx recommendation graph recommender bajaj products janusgraph', 'Top 36 of 4,000+ teams at HackRx 4.0, with a graph recommendation engine over 500K+ products.', "SELECT project, teams FROM contests WHERE event = 'HackRx 4.0'"],
  ['ai ai ml machine learning llm llms genai generative rag agent agents agentic mcp claude prompt model models', 'LLM orchestration with Claude Code and MCP, agentic workflows, RAG, pgvector, scikit-learn and PyTorch. In production: a fraud model, a natural-language query engine and a suite of coding agents.', "SELECT skill FROM skills JOIN projects USING (skill_id) WHERE area = 'ai'"],
  ['java spring boot backend microservices api rest service', 'Java and Spring Boot are his main tools: microservices across 4 enterprise fintech and banking platforms with 10,000+ concurrent users.', "SELECT stack, users FROM platforms WHERE stack ~ 'spring'"],
  ['best biggest favourite favorite proudest greatest top hardest impressive project projects built build', 'A strong contender: the query engine that turns plain questions into SQL across 19 databases and 1,900+ tables, with no foreign keys to follow.', 'SELECT name FROM projects ORDER BY difficulty DESC LIMIT 1'],
  ['fintech finance financial banking bank banks domain industry experience platforms clients', 'Yes. 4 enterprise fintech and banking platforms with 10,000+ concurrent users, including mobile banking, student lending and finance analytics.', "SELECT platform, users FROM platforms WHERE domain = 'fintech'"],
  ['kubernetes docker aws cloud devops cicd pipeline terraform infrastructure linux nginx jenkins deploy deployment k8s', 'Yes. 15+ containerised services on Docker, Kubernetes, Nginx and AWS. Deployment lead time down 40%, recovery time down 35%.', "SELECT service, status FROM containers"],
  ['kafka redis streaming events queue cache realtime analytics', 'Kafka at 10,000+ events a minute with Redis caching on a planning and analytics platform. Query latency fell 70%.', "SELECT avg(events_per_min) FROM streams"],
  ['fraud detection isolation forest anomaly attestation liveness spoof', 'Device attestation and liveness checks that block 98% of automated and spoofed attempts, plus an Isolation Forest that scores behaviour beside MFA.', "SELECT layer, blocked FROM defences"],
  ['loan loans lending micro disbursement payout payments payment card fintech money', 'Student loans of $35 to $500, paid out in under 5 minutes. It used to take 2 days.', "SELECT before, after FROM payouts WHERE product = 'micro loan'"],
  ['mobile banking app android ios react native flutter bank', "He leads full-stack architecture for a regional bank's mobile app: 50,000+ users, React Native in front, a Spring Boot BFF behind.", "SELECT app, users FROM platforms WHERE kind = 'mobile'"],
  ['frontend react angular nextjs next javascript ui web gfial', 'React, React Native, Angular and Next.js. His first internship, at GFIAL in 2022, was frontend.', "SELECT skill FROM skills WHERE area = 'frontend'"],
  ['research intern internship bits pilani spatial cognition paper', 'Research intern at BITS Pilani, Goa campus, June to July 2023, studying spatial cognition to automate industrial processes.', "SELECT topic, lab FROM research"],
  ['malware gan gans diffusion pytorch adversarial antivirus final year deep learning', 'His final-year project used GANs and diffusion models to mutate malware samples, stress-testing antivirus detection so it can be hardened.', "SELECT project FROM projects WHERE stack ~ 'pytorch'"],
  ['where live based location city pune relocate relocation remote hybrid onsite india move', 'Pune, India. Open to on-site, hybrid or remote work across India.', 'SELECT city, open_to FROM people WHERE id = 1'],
  ['hire hiring available open looking opportunity opportunities vacancy join recruit notice', 'Yes, he is open to AI/ML engineer roles. The vault has his email.', 'SELECT open_to_work FROM people WHERE id = 1'],
  ['contact email reach linkedin github message talk', 'Email, LinkedIn and GitHub are in the vault, two floors under the street.', 'SELECT channel FROM contacts'],
  ['speak spoken human hindi english konkani marathi languages', 'English and Hindi fluently, proficient Konkani, and beginner Marathi.', 'SELECT language, level FROM languages'],
  ['programming language languages code python typescript c++ sql know', 'Java, TypeScript, Python, SQL, JavaScript, C and C++.', "SELECT skill FROM skills WHERE area = 'language'"],
  ['game games fun hobby side project roboslayer hover pointer gesture opencv', 'RoboSlayer, an action RPG written in C, and Hover Pointer, which moves the mouse with finger gestures. Both from 2022.', "SELECT name, year FROM side_projects ORDER BY year"],
  ['extra miler recognition colleague performance promotion promoted', 'Two Extra Miler Awards in 2025 for production stability and CI/CD, then a promotion in April 2026.', "SELECT award, year FROM recognition"],
  ['lead leader leadership team manage mentor initiative adoption', 'AI Initiative Lead: he brought Claude Code, custom MCP servers and agentic VS Code extensions to the whole company. Delivery velocity rose 25%.', "SELECT initiative, effect FROM leadership"],
  ['test testing tdd junit quality latency performance fast speed monitoring', 'JUnit, TDD and p99 latency alerts. The lending API averages under 120 ms.', 'SELECT p99, avg_ms FROM latency'],
  ['database databases postgres postgresql sql tables schema query foreign keys', 'PostgreSQL at work, and a query engine that reads 19 databases and 1,900+ tables with no foreign keys between them.', 'SELECT count(*) FROM information_schema.tables'],
  ['salary pay ctc expected compensation package lpa', 'That drawer is locked. Email him and ask.', 'SELECT expected_ctc FROM people -- permission denied'],
  ['phone number whatsapp call mobile number', 'Not on file here. Email works best.', 'SELECT phone FROM people -- 0 rows'],
  ['rob steal cash vault code combination password pin gold', 'Nice try. The vault is four floors down, and it isn’t locked.', 'SELECT combination FROM vault -- nice try'],
];
const STOP = new Set('a an the is are was were be do does did has have had he his him she her they i you your my me of in on at to for with and or what which how can could would will about any it this that there who tell give'.split(' '));
const words = (s) => s.toLowerCase().replace(/[^a-z0-9+# ]+/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
const grams = (w) => { const p = `^${w}$`, o = []; for (let i = 0; i < p.length - 2; i++) o.push(p.slice(i, i + 3)); return o; };
const vec = (s, extra = '') => { const m = new Map(), add = (k, v) => m.set(k, (m.get(k) ?? 0) + v); for (const w of words(s)) { add(w, w === 'experience' ? 0.8 : 3); for (const g of grams(w)) add(g, 0.6); } for (const w of words(extra)) add(w, 0.5); return m; };
const docs = FACTS.map(([k, a]) => vec(k, a)), df = new Map(); for (const d of docs) for (const k of d.keys()) df.set(k, (df.get(k) ?? 0) + 1);
const idf = (k) => Math.log(1 + docs.length / (df.get(k) ?? 0.5)), norm = (d) => Math.sqrt([...d].reduce((s, [k, v]) => s + (v * idf(k)) ** 2, 0)), len = docs.map(norm);
const vocab = [...new Set(FACTS.flatMap(([k]) => words(k)))].map((w) => [w, new Set(grams(w))]);
// nearest known word, so small typos still open the right drawer
const fix = (w) => { if (df.has(w) || w.length < 4) return w; const g = grams(w); let b = 0.42, o = w; for (const [v, s] of vocab) { const n = g.filter((x) => s.has(x)).length, j = n / (g.length + s.size - n); if (j > b) { b = j; o = v; } } return o; };
const LIMIT = 0.5; // below this, admit the drawer is empty
export function ask(question) {
  const q = vec(words(question).map(fix).join(' ') || (question.trim() ? 'about yourself' : '')); if (!q.size) return null; let best = -1, top = 0, miss = 0;
  for (const k of [...q.keys()]) if (!df.has(k)) { if (k.length !== 3) miss++; q.delete(k); }
  const n = norm(q) * (1 + miss * 0.12) || 1;
  docs.forEach((d, i) => { let s = 0; for (const [k, v] of q) if (d.has(k)) s += v * d.get(k) * idf(k) ** 2; s /= n * len[i] ** 0.6; if (s > top) { top = s; best = i; } });
  return top > LIMIT ? { answer: FACTS[best][1], sql: FACTS[best][2], id: best, top } : { answer: 'Nothing filed under that. Try his studies, wins, skills or current job.', sql: null, id: -1, top };
}
