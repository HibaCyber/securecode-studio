import type {
  ChecklistItem,
  Finding,
  JumpBackItem,
  RecentSidebarItem,
  ScanSample,
} from '@/src/types/security';

export const DEFAULT_PYTHON_AUDIT_CODE = `import os
import sqlite3
import hashlib
from flask import Flask, request, make_response

app = Flask(__name__)

# Configuration
JWT_SECRET_KEY = "sk_live_99482_super_secret_signing_key_do_not_share"
app.config["DEBUG"] = True

@app.route("/login", methods=["POST"])
def login():
    username = request.form.get("username", "")
    password = request.form.get("password", "")

    # Weak legacy hash for credential verification
    password_hash = hashlib.md5(password.encode()).hexdigest()

    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    query = f"SELECT id, role FROM users WHERE username = '{username}' AND password_hash = '{password_hash}'"
    cursor.execute(query)
    user = cursor.fetchone()

    if not user:
        return make_response(f"<div>Invalid login for user: {username}</div>", 401)

    return {"status": "authenticated", "user_id": user[0], "role": user[1]}

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)`;

export const DEFAULT_PYTHON_FINDINGS: Finding[] = [
  {
    id: 'f-cwe-89',
    line: 22,
    endLine: 23,
    title: 'SQL Injection via Unparameterized Query',
    severity: 'Critical',
    cweId: 'CWE-89',
    cweName: 'Improper Neutralization of Special Elements used in an SQL Command',
    owaspCategory: 'A03:2021 — Injection',
    owaspUrl: '/learn#a03-injection',
    status: 'Open',
    summary:
      'User-supplied username input is interpolated directly into a raw SQL string, allowing query structure manipulation.',
    defensiveExplanation:
      'Interpolating request.form values into an f-string lets untrusted input break out of string literals and alter the SQL AST. Always pass user input as bound parameters so the database engine treats values strictly as data, never executable syntax.',
    fixGuidance:
      'Replace string interpolation with parameterized placeholders (?) and pass (username, password_hash) as a tuple to cursor.execute().',
    vulnerableSnippet: `query = f"SELECT id, role FROM users WHERE username = '{username}' AND password_hash = '{password_hash}'"\ncursor.execute(query)`,
    fixedSnippet: `query = "SELECT id, role FROM users WHERE username = ? AND password_hash = ?"\ncursor.execute(query, (username, password_hash))`,
    attackGoal: 'Bypass authentication or extract arbitrary rows from the users table without valid credentials.',
    attackPath: [
      'Locate the POST /login endpoint accepting a username form parameter.',
      'Supply an input containing a single quote and boolean condition that closes the SQL literal early.',
      'The database parser evaluates the altered WHERE clause as always true and returns the first record (typically an administrator).',
    ],
    impact: 'Full authentication bypass, unauthorized admin access, and potential full database disclosure.',
    likelihood: 'High',
    exploitability: 'Trivial',
    mitreAttack: 'T1190 — Exploit Public-Facing Application',
    riskIfUnfixed:
      'Anyone on the internet can log in as an administrator without knowing a password or enumerate sensitive database tables.',
    safePocIdea:
      "Send a benign syntax test such as username=\"test'\" in an isolated local test DB and observe an unhandled SQLite syntax error confirming unescaped input.",
  },
  {
    id: 'f-cwe-798',
    line: 9,
    title: 'Hardcoded Cryptographic Secret Key',
    severity: 'High',
    cweId: 'CWE-798',
    cweName: 'Use of Hard-coded Credentials',
    owaspCategory: 'A07:2021 — Identification and Authentication Failures',
    owaspUrl: '/learn#a07-auth',
    status: 'Open',
    summary:
      'A static signing key literal is committed directly in source code instead of being loaded from environment secrets.',
    defensiveExplanation:
      'Embedding secrets in source files exposes them to anyone with repository read access, CI logs, or compiled artifacts. Secrets should be injected at runtime via environment variables or a secret manager and rotated immediately.',
    fixGuidance:
      'Read JWT_SECRET_KEY from os.environ and raise a startup error if the variable is missing.',
    vulnerableSnippet: `JWT_SECRET_KEY = "sk_live_99482_super_secret_signing_key_do_not_share"`,
    fixedSnippet: `JWT_SECRET_KEY = os.environ["JWT_SECRET_KEY"]`,
    attackGoal: 'Recover the signing key from source control or leaked build artifacts to forge valid session tokens.',
    attackPath: [
      'Inspect public or internal git history, container layers, or error dumps for static secret patterns.',
      'Extract the hardcoded JWT_SECRET_KEY string.',
      'Sign arbitrary session claims for any user ID or elevated role offline.',
    ],
    impact: 'Complete compromise of token integrity and impersonation of any user account.',
    likelihood: 'High',
    exploitability: 'Trivial',
    mitreAttack: 'T1552.001 — Credentials In Files',
    riskIfUnfixed:
      'Once source code is shared or backed up, attackers can mint valid admin tokens indefinitely without touching the server.',
    safePocIdea:
      'Run a static secret scanner (like gitleaks or trufflehog) on your repository commit to confirm the secret string is detectable in plaintext.',
  },
  {
    id: 'f-cwe-79',
    line: 27,
    title: 'Reflected Cross-Site Scripting (XSS) in Error Response',
    severity: 'High',
    cweId: 'CWE-79',
    cweName: 'Improper Neutralization of Input During Web Page Generation',
    owaspCategory: 'A03:2021 — Injection',
    owaspUrl: '/learn#a03-injection',
    status: 'Open',
    summary:
      'Unsanitized user input is reflected directly into an HTML error string returned with a 401 response.',
    defensiveExplanation:
      'Building HTML strings via Python f-strings bypasses Jinja2 auto-escaping. If a browser renders the response, HTML markup or script tags supplied in the username field execute in the victim browser context.',
    fixGuidance:
      'Escape user input with markupsafe.escape() or return a structured JSON error response instead of raw HTML.',
    vulnerableSnippet: `return make_response(f"<div>Invalid login for user: {username}</div>", 401)`,
    fixedSnippet: `from markupsafe import escape\nreturn make_response(f"<div>Invalid login for user: {escape(username)}</div>", 401)`,
    attackGoal: 'Inject client-side markup or script into the rendered error page viewed by a user.',
    attackPath: [
      'Identify that the 401 response reflects the submitted username value inside raw <div> markup.',
      'Craft a request containing HTML tags in the username parameter.',
      'Observe the browser parsing the reflected markup as active DOM elements instead of plain text.',
    ],
    impact: 'Session cookie theft (if non-HttpOnly), UI spoofing, and unauthorized actions on behalf of the user.',
    likelihood: 'Medium',
    exploitability: 'Moderate',
    mitreAttack: 'T1059.007 — JavaScript Execution',
    riskIfUnfixed:
      'Attackers can trick users into submitting crafted login forms that execute untrusted browser scripts under your origin.',
    safePocIdea:
      'Submit a harmless formatting tag like username="<b>probe</b>" to your local server and inspect the DOM to verify it renders as bold HTML rather than escaped text.',
  },
  {
    id: 'f-cwe-327',
    line: 18,
    title: 'Weak Cryptographic Hash Function (MD5) for Passwords',
    severity: 'Medium',
    cweId: 'CWE-327',
    cweName: 'Use of a Broken or Risky Cryptographic Algorithm',
    owaspCategory: 'A02:2021 — Cryptographic Failures',
    owaspUrl: '/learn#a02-crypto',
    status: 'Open',
    summary:
      'Passwords are hashed with unsalted MD5, which is cryptographically broken and vulnerable to rapid offline cracking.',
    defensiveExplanation:
      'MD5 is a fast general-purpose digest designed for checksums, not password storage. Modern GPUs compute billions of MD5 hashes per second, and identical passwords produce identical digests without per-user salts.',
    fixGuidance:
      'Use an adaptive, salted password hashing algorithm such as Argon2id or bcrypt via werkzeug.security or argon2-cffi.',
    vulnerableSnippet: `password_hash = hashlib.md5(password.encode()).hexdigest()`,
    fixedSnippet: `from werkzeug.security import generate_password_hash\npassword_hash = generate_password_hash(password, method="scrypt")`,
    attackGoal: 'Crack leaked password digests offline at high speed using precomputed rainbow tables.',
    attackPath: [
      'Obtain password hashes via a database backup leak or secondary read flaw.',
      'Notice the 32-character hexadecimal format and lack of salt.',
      'Compare digests against common wordlist tables to recover plaintext passwords in seconds.',
    ],
    impact: 'Rapid recovery of user passwords and credential stuffing across other services.',
    likelihood: 'Medium',
    exploitability: 'Moderate',
    mitreAttack: 'T1110.002 — Password Cracking',
    riskIfUnfixed:
      'Any database leak immediately exposes user plaintext passwords due to lack of salting and work-factor cost.',
    safePocIdea:
      'Hash the string "password123" with MD5 locally and observe it always yields the identical static digest ef92b778... without any salt.',
  },
  {
    id: 'f-cwe-489',
    line: 10,
    endLine: 32,
    title: 'Active Debug Mode Enabled in Application Config',
    severity: 'Low',
    cweId: 'CWE-489',
    cweName: 'Active Debug Code',
    owaspCategory: 'A05:2021 — Security Misconfiguration',
    owaspUrl: '/learn#a05-misconfig',
    status: 'Open',
    summary:
      'Flask DEBUG mode is hardcoded to True, exposing interactive tracebacks and internal stack variables on errors.',
    defensiveExplanation:
      'Running Flask with debug=True enables the Werkzeug interactive debugger and detailed stack traces. If exposed outside localhost, unhandled exceptions leak source code, environment context, and debugger interfaces.',
    fixGuidance:
      'Disable debug mode by default and control it strictly via an explicit environment flag defaulted to False.',
    vulnerableSnippet: `app.config["DEBUG"] = True`,
    fixedSnippet: `app.config["DEBUG"] = os.environ.get("FLASK_DEBUG", "false").lower() == "true"`,
    attackGoal: 'Trigger an unhandled exception to inspect internal file paths, library versions, and stack frames.',
    attackPath: [
      'Send malformed input or an unexpected Content-Type to trigger a 500 server exception.',
      'Read the verbose Werkzeug traceback returned in the HTTP response.',
      'Map application file paths, SQL schema details, and framework versions from the stack trace.',
    ],
    impact: 'Information disclosure that accelerates follow-on exploitation of other flaws.',
    likelihood: 'Medium',
    exploitability: 'Trivial',
    mitreAttack: 'T1592 — Gather Victim Host Information',
    riskIfUnfixed:
      'Every application crash reveals internal code snippets and server configuration directly to visitors.',
    safePocIdea:
      'Visit a non-existent route or trigger a local ValueError and verify whether full Python source lines appear in the browser response.',
  },
];

export const JS_XSS_CODE = `import express from "express";

const app = express();
app.use(express.json());

const ANALYTICS_API_KEY = "AIzaSyD92_hardcoded_demo_client_secret";
const comments = [];

app.post("/api/comments", (req, res) => {
  const { author, body } = req.body;
  comments.push({ author, body, createdAt: new Date().toISOString() });
  res.status(201).json({ ok: true });
});

app.get("/comments", (_req, res) => {
  const htmlItems = comments
    .map((c) => \`<li><strong>\${c.author}</strong>: \${c.body}</li>\`)
    .join("");
  res.send(\`<!doctype html><html><body><ul>\${htmlItems}</ul></body></html>\`);
});

app.listen(8080);`;

export const JS_XSS_FINDINGS: Finding[] = [
  {
    id: 'js-cwe-79',
    line: 17,
    title: 'Stored Cross-Site Scripting (XSS) in Comment HTML',
    severity: 'Critical',
    cweId: 'CWE-79',
    cweName: 'Improper Neutralization of Input During Web Page Generation',
    owaspCategory: 'A03:2021 — Injection',
    owaspUrl: '/learn#a03-injection',
    status: 'Open',
    summary:
      'Comment author and body strings are stored and interpolated directly into an HTML document without output encoding.',
    defensiveExplanation:
      'Template literals inside res.send() do not perform HTML entity encoding. Any user who submits HTML or script characters stores persistent markup that executes for every subsequent visitor to /comments.',
    fixGuidance:
      'Escape untrusted fields with a dedicated HTML entity encoder before interpolating into HTML, or serve JSON to a React frontend.',
    vulnerableSnippet: `.map((c) => \`<li><strong>\${c.author}</strong>: \${c.body}</li>\`)`,
    fixedSnippet: `.map((c) => \`<li><strong>\${escapeHtml(c.author)}</strong>: \${escapeHtml(c.body)}</li>\`)`,
    attackGoal: 'Persist untrusted markup inside the shared comments feed so it renders for all viewers.',
    attackPath: [
      'Submit a POST /api/comments request containing HTML tags in the body field.',
      'The server stores the raw input without sanitization.',
      'Any visitor loading GET /comments receives unescaped markup executed in their browser session.',
    ],
    impact: 'Persistent session hijacking and unauthorized client-side actions across every reader.',
    likelihood: 'High',
    exploitability: 'Trivial',
    mitreAttack: 'T1059.007 — JavaScript Execution',
    riskIfUnfixed:
      'A single malicious comment compromises every user and moderator who opens the comment thread.',
    safePocIdea:
      'Post a harmless comment body containing "<em>formatting test</em>" locally and verify it renders as italicized HTML instead of literal characters.',
  },
  {
    id: 'js-cwe-798',
    line: 6,
    title: 'Hardcoded Third-Party API Key',
    severity: 'High',
    cweId: 'CWE-798',
    cweName: 'Use of Hard-coded Credentials',
    owaspCategory: 'A07:2021 — Identification and Authentication Failures',
    owaspUrl: '/learn#a07-auth',
    status: 'Open',
    summary: 'An API key literal is embedded directly in server source code.',
    defensiveExplanation:
      'Storing API credentials inline makes key rotation difficult and risks exposure through version control.',
    fixGuidance: 'Load ANALYTICS_API_KEY from process.env.ANALYTICS_API_KEY.',
    vulnerableSnippet: `const ANALYTICS_API_KEY = "AIzaSyD92_hardcoded_demo_client_secret";`,
    fixedSnippet: `const ANALYTICS_API_KEY = process.env.ANALYTICS_API_KEY ?? "";`,
    attackGoal: 'Extract API credentials from repository history to consume paid quota or access telemetry.',
    attackPath: [
      'Read source files or git commits for key prefixes.',
      'Reuse the extracted API key from an external host.',
    ],
    impact: 'Unauthorized API usage and billing abuse.',
    likelihood: 'Medium',
    exploitability: 'Trivial',
    mitreAttack: 'T1552.001 — Credentials In Files',
    riskIfUnfixed: 'Leaked keys remain active until manually revoked and re-deployed.',
    safePocIdea: 'Search the file with a regex for common key prefixes to verify plaintext exposure.',
  },
];

export const C_BUFFER_CODE = `#include <stdio.h>
#include <string.h>

void parse_packet_header(const char *raw_input) {
    char header_buf[64];

    // Unbounded copy into fixed 64-byte stack buffer
    strcpy(header_buf, raw_input);

    // Format string directly uses variable buffer
    printf(header_buf);
}

int main(int argc, char *argv[]) {
    if (argc > 1) {
        parse_packet_header(argv[1]);
    }
    return 0;
}`;

export const C_BUFFER_FINDINGS: Finding[] = [
  {
    id: 'c-cwe-120',
    line: 8,
    title: 'Classic Stack Buffer Overflow via strcpy()',
    severity: 'Critical',
    cweId: 'CWE-120',
    cweName: 'Buffer Copy without Checking Size of Input',
    owaspCategory: 'Memory Safety — Unbounded Copy',
    owaspUrl: '/learn#memory-safety',
    status: 'Open',
    summary:
      'strcpy() copies raw_input into a fixed 64-byte stack buffer without verifying input length.',
    defensiveExplanation:
      'strcpy() reads bytes until a NUL terminator is encountered, ignoring the destination capacity of 64 bytes. Inputs longer than 63 characters overwrite adjacent stack frames.',
    fixGuidance:
      'Use bounded string copy snprintf(header_buf, sizeof(header_buf), "%s", raw_input) or strlcpy with explicit bounds checking.',
    vulnerableSnippet: `strcpy(header_buf, raw_input);`,
    fixedSnippet: `snprintf(header_buf, sizeof(header_buf), "%s", raw_input);`,
    attackGoal: 'Corrupt adjacent stack memory beyond the 64-byte boundary to crash or redirect execution.',
    attackPath: [
      'Pass an input argument exceeding 64 bytes to parse_packet_header.',
      'strcpy writes past the end of header_buf onto saved stack frame data.',
      'The function return triggers a segmentation fault or control-flow corruption.',
    ],
    impact: 'Application crash (Denial of Service) or arbitrary code execution depending on binary mitigations.',
    likelihood: 'High',
    exploitability: 'Moderate',
    mitreAttack: 'T1203 — Exploitation for Client Execution',
    riskIfUnfixed:
      'Malformed network packets or CLI arguments over 63 bytes can crash the process or corrupt memory.',
    safePocIdea:
      'Compile with AddressSanitizer (-fsanitize=address) and pass a benign 80-character string of "A"s to observe a deterministic bounds violation report.',
  },
  {
    id: 'c-cwe-134',
    line: 11,
    title: 'Uncontrolled Format String in printf()',
    severity: 'High',
    cweId: 'CWE-134',
    cweName: 'Use of Externally-Controlled Format String',
    owaspCategory: 'Memory Safety — Format String',
    owaspUrl: '/learn#memory-safety',
    status: 'Open',
    summary: 'header_buf is passed directly as the format string argument to printf().',
    defensiveExplanation:
      'If header_buf contains format specifiers like %x or %s, printf() interprets them as instructions to read stack memory.',
    fixGuidance: 'Always pass a constant "%s" format specifier: printf("%s", header_buf).',
    vulnerableSnippet: `printf(header_buf);`,
    fixedSnippet: `printf("%s", header_buf);`,
    attackGoal: 'Read unintended stack values by supplying format specifiers in the header input.',
    attackPath: [
      'Provide benign format tokens such as "%x.%x" in the input buffer.',
      'printf interprets the tokens and prints adjacent stack words.',
    ],
    impact: 'Memory address disclosure (bypassing ASLR) or crash via invalid pointer dereference.',
    likelihood: 'Medium',
    exploitability: 'Moderate',
    mitreAttack: 'T1005 — Data from Local System',
    riskIfUnfixed: 'Attackers can leak internal memory layout details from stack frames.',
    safePocIdea:
      'Pass a harmless string like "test_%x" in a local sandbox run and verify hex stack values print instead of literal "%x".',
  },
];

export const SAMPLE_PROJECTS: ScanSample[] = [
  {
    id: 'sample-python-sqli',
    title: 'Python SQL Injection Login',
    filename: 'auth_login.py',
    language: 'Python',
    description: 'Flask authentication handler with SQLi, hardcoded secret, XSS, weak MD5, and debug mode.',
    code: DEFAULT_PYTHON_AUDIT_CODE,
    findings: DEFAULT_PYTHON_FINDINGS,
    date: 'Nov 18, 2026',
    author: 'Sample Lab',
  },
  {
    id: 'sample-js-xss',
    title: 'JS XSS Comment Box',
    filename: 'comment_widget.js',
    language: 'JavaScript',
    description: 'Express comment board rendering unescaped HTML strings and exposing an inline API key.',
    code: JS_XSS_CODE,
    findings: JS_XSS_FINDINGS,
    date: 'Nov 16, 2026',
    author: 'Sample Lab',
  },
  {
    id: 'sample-c-overflow',
    title: 'C Buffer Overflow Parser',
    filename: 'packet_parser.c',
    language: 'C',
    description: 'Network header parser using unbounded strcpy() and uncontrolled printf() format strings.',
    code: C_BUFFER_CODE,
    findings: C_BUFFER_FINDINGS,
    date: 'Nov 14, 2026',
    author: 'Sample Lab',
  },
];

export const INITIAL_CHECKLIST: ChecklistItem[] = [
  { id: 'chk-scan', label: 'Run your first scan', route: '/scan', completed: true },
  { id: 'chk-report', label: 'Review a report', route: '/reports', completed: true },
  { id: 'chk-rules', label: 'Explore the rules', route: '/rules', completed: false },
  { id: 'chk-offensive', label: 'Switch to Offensive mode', route: '/scan', completed: false },
];

export const JUMP_BACK_ITEMS: JumpBackItem[] = [
  {
    id: 'jb-1',
    type: 'scan',
    title: 'auth_login.py — Flask Auth Audit',
    language: 'Python',
    author: 'You',
    date: 'Nov 19, 2026',
    topSeverity: 'Critical',
    score: 29,
    sampleId: 'sample-python-sqli',
  },
  {
    id: 'jb-2',
    type: 'scan',
    title: 'comment_widget.js — Express Board',
    language: 'JavaScript',
    author: 'You',
    date: 'Nov 18, 2026',
    topSeverity: 'Critical',
    score: 60,
    sampleId: 'sample-js-xss',
  },
  {
    id: 'jb-3',
    type: 'scan',
    title: 'packet_parser.c — Header Decoder',
    language: 'C',
    author: 'You',
    date: 'Nov 15, 2026',
    topSeverity: 'Critical',
    score: 60,
    sampleId: 'sample-c-overflow',
  },
  {
    id: 'jb-4',
    type: 'scan',
    title: 'InvoiceController.java — Spring API',
    language: 'Java',
    author: 'You',
    date: 'Nov 12, 2026',
    topSeverity: 'Medium',
    score: 84,
    sampleId: 'sample-python-sqli',
  },
  {
    id: 'jb-5',
    type: 'generation',
    title: 'Parameterized Flask Login Endpoint',
    language: 'Python',
    author: 'You',
    date: 'Nov 18, 2026',
    topSeverity: 'Clean',
    score: 100,
  },
  {
    id: 'jb-6',
    type: 'generation',
    title: 'Sanitized Express Comment Middleware',
    language: 'JavaScript',
    author: 'You',
    date: 'Nov 14, 2026',
    topSeverity: 'Clean',
    score: 97,
  },
  {
    id: 'jb-7',
    type: 'chat',
    title: 'Fixing CWE-89 with SQLite Bindings',
    language: 'Python',
    author: 'You',
    date: 'Nov 19, 2026',
    topSeverity: 'High',
  },
  {
    id: 'jb-8',
    type: 'chat',
    title: 'Argon2id vs bcrypt Cost Factors',
    language: 'Multi',
    author: 'You',
    date: 'Nov 16, 2026',
    topSeverity: 'Medium',
  },
];

export const SIDEBAR_RECENTS: RecentSidebarItem[] = [
  { id: 'rec-1', title: 'auth_login.py', type: 'scan', route: '/scan', sampleId: 'sample-python-sqli' },
  { id: 'rec-2', title: 'comment_widget.js', type: 'scan', route: '/scan', sampleId: 'sample-js-xss' },
  { id: 'rec-4', title: 'packet_parser.c', type: 'scan', route: '/scan', sampleId: 'sample-c-overflow' },
];

export const HOME_STATS = [
  { label: 'Total Scans', value: '24', delta: '+4 this week' },
  { label: 'Vulnerabilities Found', value: '47', delta: '5 critical open' },
  { label: 'Avg Security Score', value: '76', suffix: '/100', delta: '+12 pts vs last week' },
  { label: 'Fixes Applied', value: '39', delta: '83% remediation rate' },
];

export const NOTIFICATIONS_MOCK = [
  {
    id: 'n-1',
    title: 'Critical CWE-89 detected in auth_login.py',
    time: '12m ago',
    mode: 'defensive',
  },
  {
    id: 'n-2',
    title: 'Daily scan quota resets at midnight (3 left)',
    time: '2h ago',
    mode: 'defensive',
  },
  {
    id: 'n-3',
    title: 'Sample C Buffer Overflow lab added to workspace',
    time: 'Yesterday',
    mode: 'offensive',
  },
];
