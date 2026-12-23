// A pocket version of a pre-push check: ten patterns. The real WinSec runs a
// VAPT analysis; this one only knows the classics.
const RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY/, 'Private key in the code'],
  [/\bAKIA[0-9A-Z]{8,}/, 'AWS access key in the code'],
  [/(pass(word|wd)?|pwd|secret|api[_-]?key|token)\w*\s*[:=]+\s*["'`][^"'`\s]{2,}/i, 'Hard-coded secret'],
  [/\b(select|insert|update|delete)\b[^;]*(["'`]\s*\+|\+\s*["'`]|\$\{|%s|f["'])/i, 'SQL glued together from input'],
  [/\b(eval|exec|execSync|system|popen)\s*\(/, 'Runs whatever it is given'],
  [/innerHTML\s*=|dangerouslySetInnerHTML|document\.write\(/, 'Unescaped HTML, open to XSS'],
  [/verify\s*=\s*False|rejectUnauthorized\s*:\s*false|TrustAll|InsecureSkipVerify/i, 'TLS checks switched off'],
  [/\b(md5|sha1)\b/i, 'Weak hash'],
  [/chmod\s+777|rm\s+-rf\s+\//, 'Dangerous shell command'],
  [/["'`]http:\/\/(?!localhost|127\.)/i, 'Plain HTTP call'],
];
export const inspect = (line) => { for (const [re, why] of RULES) if (re.test(line)) return { ok: false, why }; return { ok: true, why: line.trim() ? 'Clean' : 'Nothing to push' }; };
