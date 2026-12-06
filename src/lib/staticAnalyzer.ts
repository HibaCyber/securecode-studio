import { SAMPLE_PROJECTS } from '@/src/data/mockData';
import type { CodeLanguage, Finding } from '@/src/types/security';

function stripStringsAndComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/#.*$/gm, ' ')
    .replace(/("""[\s\S]*?"""|'''[\s\S]*?''')/g, ' "" ')
    .replace(/(["'`])(?:\\.|(?!\1)[^\\\r\n])*\1/g, ' "" ');
}

export function inferLanguageFromCode(code: string, filename = ''): CodeLanguage {
  const f = filename.toLowerCase();
  if (f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.jsx') || f.endsWith('.tsx')) {
    return 'JavaScript';
  }
  if (f.endsWith('.java')) return 'Java';
  if (f.endsWith('.c') || f.endsWith('.cpp') || f.endsWith('.h')) return 'C';
  if (f.endsWith('.py')) return 'Python';

  // Strip string literals & comments first so attack payloads (e.g. "<script>" or "const x")
  // inside Python/Java/C strings never confuse language detection.
  const stripped = stripStringsAndComments(code);

  // Check strong Python markers early
  const pythonScore =
    (/^\s*(import\s+[a-zA-Z_][\w.]*|from\s+[a-zA-Z_][\w.]*\s+import\b)/m.test(stripped) ? 3 : 0) +
    (/\bdef\s+[a-zA-Z_]\w*\s*\([^)]*\)\s*:/.test(stripped) ? 3 : 0) +
    (/\b(elif|except(\s+\w+)?\s*:|try\s*:|finally\s*:|lambda\s+\w+\s*:)\b/.test(stripped) ? 2 : 0) +
    (/\b(True|False|None)\b/.test(stripped) ? 2 : 0) +
    (/\bprint\s*\(/.test(stripped) ? 1 : 0) +
    (/\.items\s*\(\s*\)|\.startswith\s*\(/.test(stripped) ? 2 : 0);

  // Check C/C++ markers
  const cScore =
    (/#include\s*<[^>]+>|#include\s*"[^"]+"/.test(code) ? 4 : 0) +
    (/\b(printf|scanf|strcpy|strcat|sprintf|snprintf|fgets|malloc|free)\s*\(/.test(stripped) ? 3 : 0) +
    (/\bint\s+main\s*\(/.test(stripped) ? 3 : 0) +
    (/\b(void|char|int|size_t)\s+\*?\w+/.test(stripped) && /;\s*$/m.test(stripped) ? 2 : 0);

  // Check Java markers
  const javaScore =
    (/\bpublic\s+(class|interface|enum)\s+\w+/.test(stripped) ? 4 : 0) +
    (/\bSystem\.out\.(println|print)\s*\(/.test(stripped) ? 3 : 0) +
    (/\bimport\s+java\./.test(stripped) ? 4 : 0) +
    (/\b(PreparedStatement|DriverManager|HttpServletRequest|String\[\])\b/.test(stripped) ? 3 : 0);

  // Check JavaScript/TypeScript markers
  const jsScore =
    (/\b(const|let|var)\s+[a-zA-Z_$][\w$]*\s*=/.test(stripped) ? 3 : 0) +
    (/\bimport\s+.*\s+from\s+["'`]/.test(code) ? 3 : 0) +
    (/\b(require\s*\(|module\.exports|express\(\)|res\.send\s*\(|res\.json\s*\(|console\.log\s*\(|document\.|window\.)/.test(stripped) ? 3 : 0) +
    (/=>\s*\{/.test(stripped) ? 2 : 0) +
    (/\bfunction\s+\w*\s*\(/.test(stripped) ? 2 : 0);

  const scores: Array<[CodeLanguage, number]> = [
    ['Python', pythonScore],
    ['JavaScript', jsScore],
    ['Java', javaScore],
    ['C', cScore],
  ];
  scores.sort((a, b) => b[1] - a[1]);

  if (scores[0][1] > 0) {
    return scores[0][0];
  }
  return 'Python';
}

function getLineNumberAt(code: string, index: number): number {
  if (index <= 0) return 1;
  return code.slice(0, index).split('\n').length;
}

function getTrimmedLine(lines: string[], lineNum: number): string {
  return (lines[lineNum - 1] ?? '').trim();
}

export function analyzeCodeStatically(
  code: string,
  language?: CodeLanguage,
  filename = ''
): {
  language: CodeLanguage;
  findings: Finding[];
} {
  const detectedLang = language ?? inferLanguageFromCode(code, filename);

  // Exact match for curated samples
  const matchedSample = SAMPLE_PROJECTS.find((s) => s.code.trim() === code.trim());
  if (matchedSample) {
    return {
      language: matchedSample.language,
      findings: matchedSample.findings.map((f) => ({ ...f, status: 'Open' })),
    };
  }

  const lines = code.split('\n');
  const results: Finding[] = [];
  const seenKey = new Set<string>();

  const pushFinding = (key: string, finding: Finding) => {
    if (seenKey.has(key)) return;
    seenKey.add(key);
    results.push(finding);
  };

  // Track variable names assigned unsafe dynamic values or URLs/targets across lines
  const dynamicSqlVars = new Set<string>();
  const targetUrlVars = new Set<string>();
  let hasPayloadCollection = false;
  let payloadCollectionLine = 1;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//') || trimmed.startsWith('/*')) {
      return;
    }

    const lower = trimmed.toLowerCase();

    // Track SQL query variables built via interpolation/concatenation
    const sqlAssign = /^(?:const|let|var|String)?\s*([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(trimmed);
    if (sqlAssign) {
      const varName = sqlAssign[1];
      const rhs = sqlAssign[2];
      if (
        /\b(select|insert|update|delete)\b/i.test(rhs) &&
        (/\bf["']/.test(rhs) || /\$\{/.test(rhs) || /\.format\s*\(/.test(rhs) || /\+/.test(rhs) || /%s/.test(rhs))
      ) {
        dynamicSqlVars.add(varName);
      }
      if (/^(target|target_url|url|endpoint|host|base_url|site|victim)$/i.test(varName)) {
        targetUrlVars.add(varName);
      }
    }

    if (/\b(payloads|exploits|attack_payloads|sqli_payloads|xss_payloads|wordlist)\b\s*[:=]/.test(lower)) {
      hasPayloadCollection = true;
      payloadCollectionLine = lineNum;
    }

    // 1. SQL Injection (CWE-89)
    const hasSqlVerb = /\b(select|insert|update|delete)\b.*\b(from|into|set|where)\b/i.test(trimmed);
    const hasDbCall = /\b(execute|executemany|executequery|executeupdate|query|raw)\s*\(/i.test(trimmed);
    const hasUnsafeInterp =
      /\bf["']/.test(trimmed) ||
      /\$\{/.test(trimmed) ||
      /\.format\s*\(/.test(trimmed) ||
      /["'`]\s*\+/.test(trimmed) ||
      /\+\s*["'`]/.test(trimmed) ||
      /%s.*%\s*\(?[a-z_]/i.test(trimmed);
    const usesTaintedSqlVar =
      hasDbCall && Array.from(dynamicSqlVars).some((v) => new RegExp(`\\b${v}\\b`).test(trimmed));

    if (((hasSqlVerb || hasDbCall) && hasUnsafeInterp) || usesTaintedSqlVar) {
      pushFinding(`cwe-89-${lineNum}`, {
        id: `sast-cwe89-${lineNum}`,
        line: lineNum,
        title: 'SQL Injection via Dynamic Query Construction',
        severity: 'Critical',
        cweId: 'CWE-89',
        cweName: 'Improper Neutralization of Special Elements used in an SQL Command',
        owaspCategory: 'A03:2021 — Injection',
        owaspUrl: '/learn#a03-injection',
        status: 'Open',
        summary:
          'User-controlled or dynamic values appear to be interpolated or concatenated directly into a SQL statement.',
        defensiveExplanation:
          'Concatenating or interpolating variables directly into SQL strings lets untrusted input break out of data literals and alter query logic. Use parameterized queries (bound placeholders) so the database driver treats user values strictly as data.',
        fixGuidance:
          'Replace string interpolation/concatenation with parameterized placeholders (? or $1) and pass input values as a separate parameter tuple/array.',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'await db.query("SELECT * FROM users WHERE id = $1", [userId]);'
            : detectedLang === 'Java'
              ? 'PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE id = ?");\nps.setString(1, userId);'
              : 'cursor.execute("SELECT * FROM users WHERE username = ?", (username,))',
        attackGoal:
          'Alter the SQL WHERE or UNION clause to bypass authentication or read unauthorized records.',
        attackPath: [
          `Identify the dynamic input interpolated on line ${lineNum}.`,
          'Supply a quote delimiter and boolean or UNION condition in the input field.',
          'The SQL parser evaluates the injected syntax as part of the command.',
        ],
        impact: 'Authentication bypass, sensitive data exfiltration, or database modification.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1190 — Exploit Public-Facing Application',
        riskIfUnfixed:
          'Attackers can log in without valid credentials or dump entire database tables.',
        safePocIdea:
          'Test locally in a sandbox database with a benign trailing quote such as "test\'" to check whether a SQL syntax error is triggered.',
      });
    }

    // 2. Command Injection (CWE-78)
    if (
      /\bos\.system\s*\(/.test(trimmed) ||
      /\bos\.popen\s*\(/.test(trimmed) ||
      (/subprocess\.(run|popen|call|check_output)\s*\(/i.test(trimmed) &&
        (/shell\s*=\s*True/.test(trimmed) || /\bf["']|\+|%/.test(trimmed))) ||
      /\b(child_process\.)?(exec|execSync)\s*\(/.test(trimmed) ||
      /Runtime\.getRuntime\(\)\.exec\s*\(/.test(trimmed) ||
      (detectedLang === 'C' && /\bsystem\s*\(/.test(trimmed))
    ) {
      pushFinding(`cwe-78-${lineNum}`, {
        id: `sast-cwe78-${lineNum}`,
        line: lineNum,
        title: 'OS Command Injection Risk',
        severity: 'Critical',
        cweId: 'CWE-78',
        cweName: 'Improper Neutralization of Special Elements used in an OS Command',
        owaspCategory: 'A03:2021 — Injection',
        owaspUrl: '/learn#a03-injection',
        status: 'Open',
        summary: 'Execution of an OS shell command was detected with potentially untrusted arguments.',
        defensiveExplanation:
          'Invoking a system shell (such as os.system, shell=True, or child_process.exec) interprets shell metacharacters like ;, &&, |, and $(). Always pass argument arrays directly to spawn/execFile without a shell.',
        fixGuidance:
          'Use argument-array APIs with shell=False (Python subprocess.run([...], shell=False) or Node execFileSync).',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'execFileSync("ls", ["-la", safeDir], { shell: false });'
            : 'subprocess.run(["ls", "-la", safe_dir], shell=False, check=True)',
        attackGoal: 'Chain arbitrary OS commands onto a shell invocation.',
        attackPath: [
          `Locate the shell execution call on line ${lineNum}.`,
          'Supply an input containing a command separator such as a semicolon or pipe.',
          'The sub-shell executes the appended command under the service account.',
        ],
        impact: 'Remote code execution on the host server.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1059 — Command and Scripting Interpreter',
        riskIfUnfixed:
          'An attacker reaching this parameter can execute arbitrary commands on your server.',
        safePocIdea:
          'Verify in a local test environment whether passing a harmless quoted filename with spaces alters command behavior.',
      });
    }

    // 3. Unsafe Dynamic Code Execution (CWE-95)
    if (
      (/\beval\s*\(/.test(trimmed) ||
        /\bexec\s*\(/.test(trimmed) ||
        /\bnew\s+Function\s*\(/.test(trimmed) ||
        /\bcompile\s*\([^)]*,\s*["']exec["']/.test(trimmed)) &&
      !/cursor\.exec|re\.exec|\.execute\(|\.executescript\(/.test(trimmed)
    ) {
      pushFinding(`cwe-94-${lineNum}`, {
        id: `sast-cwe94-${lineNum}`,
        line: lineNum,
        title: 'Unsafe Dynamic Code Evaluation (eval / exec)',
        severity: 'Critical',
        cweId: 'CWE-95',
        cweName: 'Improper Neutralization of Directives in Dynamically Evaluated Code',
        owaspCategory: 'A03:2021 — Injection',
        owaspUrl: '/learn#a03-injection',
        status: 'Open',
        summary: 'Dynamic evaluation of code strings via eval(), exec(), or new Function().',
        defensiveExplanation:
          'Evaluating runtime strings as code allows arbitrary code execution if any part of the string is user-influenced or obfuscated. Replace eval() with safe parsers such as JSON.parse() or ast.literal_eval().',
        fixGuidance: 'Use JSON.parse() or ast.literal_eval() instead of eval()/exec().',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'const parsed = JSON.parse(userInput);'
            : 'import ast\nparsed = ast.literal_eval(user_input)',
        attackGoal: 'Execute arbitrary application-language statements inside the server runtime.',
        attackPath: [
          `Reach the dynamic evaluation call on line ${lineNum}.`,
          'Pass syntax expressions that evaluate inside the host interpreter.',
        ],
        impact: 'Full server or client runtime compromise.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1059 — Command and Scripting Interpreter',
        riskIfUnfixed: 'Any tainted or decoded payload reaching this call executes arbitrary code.',
        safePocIdea:
          'Pass a harmless arithmetic expression like "2+2" in local tests to verify whether the input is evaluated rather than treated as data.',
      });
    }

    // 4. Cross-Site Scripting / XSS (CWE-79)
    if (
      /\.innerHTML\s*=/.test(trimmed) ||
      /\.outerHTML\s*=/.test(trimmed) ||
      /\bdocument\.write\s*\(/.test(trimmed) ||
      /dangerouslySetInnerHTML/.test(trimmed) ||
      /\brender_template_string\s*\(/.test(trimmed) ||
      (/\b(make_response|res\.send)\s*\(/.test(trimmed) &&
        (/\$\{/.test(trimmed) || /\bf["']/.test(trimmed) || /\+/.test(trimmed))) ||
      (/<div|<li|<span|<p|<html/i.test(trimmed) &&
        (/\$\{/.test(trimmed) || /\{[a-z_][a-z0-9_]*\}/i.test(trimmed)))
    ) {
      pushFinding(`cwe-79-${lineNum}`, {
        id: `sast-cwe79-${lineNum}`,
        line: lineNum,
        title: 'Cross-Site Scripting (XSS) via Unescaped HTML Output',
        severity: 'High',
        cweId: 'CWE-79',
        cweName: 'Improper Neutralization of Input During Web Page Generation',
        owaspCategory: 'A03:2021 — Injection',
        owaspUrl: '/learn#a03-injection',
        status: 'Open',
        summary:
          'Untrusted input appears to be inserted directly into HTML markup or DOM sinks without escaping.',
        defensiveExplanation:
          'Inserting raw strings into innerHTML, document.write, or HTML template strings bypasses browser/framework auto-escaping and allows attacker-controlled markup or script execution.',
        fixGuidance:
          'Use textContent instead of innerHTML, or escape values with markupsafe.escape() / DOMPurify before rendering HTML.',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'element.textContent = userInput;'
            : 'from markupsafe import escape\nsafe_html = f"<div>{escape(user_input)}</div>"',
        attackGoal: 'Inject HTML or script into the victim browser session.',
        attackPath: [
          `Identify the unescaped HTML sink on line ${lineNum}.`,
          'Submit benign HTML markup in the reflected or stored parameter.',
          'Observe the browser interpreting the input as DOM nodes rather than plain text.',
        ],
        impact: 'Session hijacking, DOM spoofing, and unauthorized user actions.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1059.007 — JavaScript Execution',
        riskIfUnfixed: 'Visitors viewing the rendered output may execute untrusted browser scripts.',
        safePocIdea:
          'Submit a harmless tag like "<b>probe</b>" in local testing and check if it renders bold rather than literal text.',
      });
    }

    // 5. Hardcoded Secrets / Credentials (CWE-798)
    const secretVarMatch =
      /\b(secret|secret_key|jwt_secret|jwt_secret_key|api_key|apikey|private_key|auth_token|access_token|password|passwd|db_password|signing_key)\b\s*[:=]\s*["'`]([^"'`]{4,})["'`]/i.exec(
        trimmed
      );
    const knownKeyPrefix = /["'`](sk_live_|AIza|ghp_|AKIA|xoxb-)[A-Za-z0-9_-]{6,}["'`]/.test(trimmed);
    const readsFromEnv = /os\.environ|os\.getenv|process\.env|System\.getenv|import\.meta\.env/.test(trimmed);

    if (
      (secretVarMatch || knownKeyPrefix) &&
      !readsFromEnv &&
      !/placeholder|example|your_|changeme|\*\*\*/i.test(trimmed)
    ) {
      pushFinding(`cwe-798-${lineNum}`, {
        id: `sast-cwe798-${lineNum}`,
        line: lineNum,
        title: 'Hardcoded Secret or Credential Literal',
        severity: 'High',
        cweId: 'CWE-798',
        cweName: 'Use of Hard-coded Credentials',
        owaspCategory: 'A07:2021 — Identification and Authentication Failures',
        owaspUrl: '/learn#a07-auth',
        status: 'Open',
        summary: 'A credential, password, or signing secret is hardcoded directly in source code.',
        defensiveExplanation:
          'Secrets committed in source files persist in git history and build artifacts. Store credentials in environment variables or a managed secrets vault and rotate any committed values.',
        fixGuidance: 'Load the credential from runtime environment variables instead of a literal string.',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'const SECRET_KEY = process.env.SECRET_KEY ?? "";'
            : detectedLang === 'Java'
              ? 'String secretKey = System.getenv("SECRET_KEY");'
              : 'SECRET_KEY = os.environ["SECRET_KEY"]',
        attackGoal: 'Recover static keys from source code or git history to forge tokens or access APIs.',
        attackPath: [
          'Scan repository files, build bundles, or commit diffs for secret literals.',
          'Reuse the extracted key to sign tokens or authenticate externally.',
        ],
        impact: 'Unauthorized API access or forged authentication tokens.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1552.001 — Credentials In Files',
        riskIfUnfixed: 'Anyone with read access to the codebase gains production credentials.',
        safePocIdea:
          'Run a local static secret check on your repository to verify plaintext literals are flagged.',
      });
    }

    // 6. Buffer Overflow & Unsafe C Functions (CWE-120)
    if (
      /\bstrcpy\s*\(/.test(trimmed) ||
      /\bstrcat\s*\(/.test(trimmed) ||
      /\bgets\s*\(/.test(trimmed) ||
      /\bsprintf\s*\(/.test(trimmed) ||
      /scanf\s*\(\s*["']%s["']/.test(trimmed)
    ) {
      pushFinding(`cwe-120-${lineNum}`, {
        id: `sast-cwe120-${lineNum}`,
        line: lineNum,
        title: 'Unbounded Buffer Copy / Overflow Risk',
        severity: 'Critical',
        cweId: 'CWE-120',
        cweName: 'Buffer Copy without Checking Size of Input',
        owaspCategory: 'Memory Safety — Unbounded Copy',
        owaspUrl: '/learn#memory-safety',
        status: 'Open',
        summary:
          'Unsafe C string/input function copies bytes without verifying destination buffer capacity.',
        defensiveExplanation:
          'Unbounded functions such as strcpy(), strcat(), gets(), and sprintf() write past fixed stack or heap allocations when input exceeds buffer size.',
        fixGuidance:
          'Replace with bounded equivalents such as snprintf(buf, sizeof(buf), "%s", src) or fgets().',
        vulnerableSnippet: trimmed,
        fixedSnippet: 'snprintf(buf, sizeof(buf), "%s", raw_input);',
        attackGoal: 'Overwrite adjacent stack memory past the fixed buffer boundary.',
        attackPath: [
          `Send an input larger than the destination buffer used on line ${lineNum}.`,
          'Adjacent stack variables or return addresses are overwritten.',
        ],
        impact: 'Application crash (DoS) or arbitrary memory corruption.',
        likelihood: 'High',
        exploitability: 'Moderate',
        mitreAttack: 'T1203 — Exploitation for Client Execution',
        riskIfUnfixed: 'Oversized inputs crash the program or corrupt control flow.',
        safePocIdea:
          'Compile locally with -fsanitize=address and test an oversized string of repeated "A" characters to observe bounds detection.',
      });
    }

    // 7. Uncontrolled Format String in C (CWE-134)
    if (detectedLang === 'C' && /\bprintf\s*\(\s*[A-Za-z_][A-Za-z0-9_]*\s*\)\s*;/.test(trimmed)) {
      pushFinding(`cwe-134-${lineNum}`, {
        id: `sast-cwe134-${lineNum}`,
        line: lineNum,
        title: 'Uncontrolled Format String in printf()',
        severity: 'High',
        cweId: 'CWE-134',
        cweName: 'Use of Externally-Controlled Format String',
        owaspCategory: 'Memory Safety — Format String',
        owaspUrl: '/learn#memory-safety',
        status: 'Open',
        summary: 'A variable buffer is passed directly as the format string argument to printf().',
        defensiveExplanation:
          'If the buffer contains format specifiers like %x or %s, printf() reads unintended stack memory.',
        fixGuidance: 'Always supply a constant "%s" format specifier: printf("%s", buffer).',
        vulnerableSnippet: trimmed,
        fixedSnippet: 'printf("%s", header_buf);',
        attackGoal: 'Read stack memory addresses by supplying format tokens.',
        attackPath: [
          'Pass benign format tokens such as "%x.%x" in the input buffer.',
          'Observe stack words printed in the output.',
        ],
        impact: 'Memory layout disclosure or segmentation fault.',
        likelihood: 'Medium',
        exploitability: 'Moderate',
        mitreAttack: 'T1005 — Data from Local System',
        riskIfUnfixed: 'Attackers can leak internal pointers or crash the binary.',
        safePocIdea:
          'Test locally with a harmless string "probe_%x" and verify whether hex output appears.',
      });
    }

    // 8. Path Traversal (CWE-22)
    if (
      /\b(open|readFile|readFileSync|sendFile|createReadStream|FileInputStream)\s*\(/.test(trimmed) &&
      (/\b(req\.|request\.|params|query|filename|filepath|user_file|input)\b/i.test(trimmed) ||
        /\+|\$\{|\bf["']/.test(trimmed))
    ) {
      pushFinding(`cwe-22-${lineNum}`, {
        id: `sast-cwe22-${lineNum}`,
        line: lineNum,
        title: 'Path Traversal via Unsanitized File Path',
        severity: 'High',
        cweId: 'CWE-22',
        cweName: 'Improper Limitation of a Pathname to a Restricted Directory',
        owaspCategory: 'A01:2021 — Broken Access Control',
        owaspUrl: '/learn#a01-access',
        status: 'Open',
        summary: 'User-controlled path segments are passed to a file system read/open operation.',
        defensiveExplanation:
          'Without canonicalizing the path and verifying it stays inside a base directory, sequences like ../ allow reading arbitrary files on disk.',
        fixGuidance:
          'Resolve the canonical path with path.resolve() / os.path.realpath() and assert it starts with the intended base directory.',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'const safePath = path.resolve(BASE_DIR, path.basename(req.query.file));'
            : 'safe_path = os.path.realpath(os.path.join(BASE_DIR, os.path.basename(filename)))',
        attackGoal: 'Escape the intended directory to read sensitive files on the server.',
        attackPath: [
          `Target the file parameter used on line ${lineNum}.`,
          'Supply relative parent segments (../) to traverse upward.',
        ],
        impact: 'Disclosure of configuration files, source code, or environment secrets.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1005 — Data from Local System',
        riskIfUnfixed: 'Attackers can read arbitrary files readable by the app process.',
        safePocIdea:
          'In a local sandbox, request a benign file via "./sample.txt" vs "../" to verify directory confinement.',
      });
    }

    // 9. Weak Cryptographic Hashing (CWE-327)
    if (
      /hashlib\.(md5|sha1)\s*\(/.test(lower) ||
      /createhash\s*\(\s*["'](md5|sha1)["']\s*\)/.test(lower) ||
      /getinstance\s*\(\s*["'](md5|sha-?1)["']\s*\)/.test(lower)
    ) {
      pushFinding(`cwe-327-${lineNum}`, {
        id: `sast-cwe327-${lineNum}`,
        line: lineNum,
        title: 'Weak Cryptographic Hash Function (MD5 / SHA-1)',
        severity: 'Medium',
        cweId: 'CWE-327',
        cweName: 'Use of a Broken or Risky Cryptographic Algorithm',
        owaspCategory: 'A02:2021 — Cryptographic Failures',
        owaspUrl: '/learn#a02-crypto',
        status: 'Open',
        summary: 'Deprecated MD5 or SHA-1 digest algorithm detected.',
        defensiveExplanation:
          'MD5 and SHA-1 suffer from practical collision attacks and are far too fast for password storage.',
        fixGuidance:
          'Use Argon2id, scrypt, or bcrypt for passwords; use SHA-256 or SHA-3 for integrity checks.',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'const hash = crypto.scryptSync(password, salt, 64).toString("hex");'
            : 'from werkzeug.security import generate_password_hash\npassword_hash = generate_password_hash(password, method="scrypt")',
        attackGoal: 'Crack unsalted fast hashes offline using wordlist/GPU attacks.',
        attackPath: [
          'Obtain hashed values from a backup or secondary leak.',
          'Run fast dictionary comparisons against MD5/SHA-1 digests.',
        ],
        impact: 'Rapid recovery of plaintext passwords or forged checksums.',
        likelihood: 'Medium',
        exploitability: 'Moderate',
        mitreAttack: 'T1110.002 — Password Cracking',
        riskIfUnfixed: 'Leaked password digests can be cracked in seconds.',
        safePocIdea:
          'Hash a sample string twice locally to confirm identical unsalted output.',
      });
    }

    // 10. Insecure Deserialization (CWE-502)
    if (
      /\bpickle\.(loads|load)\s*\(/.test(trimmed) ||
      (/\byaml\.load\s*\(/.test(trimmed) && !/SafeLoader/.test(trimmed)) ||
      /\bObjectInputStream\b/.test(trimmed) ||
      /\bmarshal\.loads\s*\(/.test(trimmed)
    ) {
      pushFinding(`cwe-502-${lineNum}`, {
        id: `sast-cwe502-${lineNum}`,
        line: lineNum,
        title: 'Insecure Deserialization of Untrusted Data',
        severity: 'Critical',
        cweId: 'CWE-502',
        cweName: 'Deserialization of Untrusted Data',
        owaspCategory: 'A08:2021 — Software and Data Integrity Failures',
        owaspUrl: '/learn#a08-integrity',
        status: 'Open',
        summary: 'Unsafe deserialization method can instantiate arbitrary objects or execute code.',
        defensiveExplanation:
          'pickle.loads(), marshal.loads(), and unrestricted yaml.load() execute embedded constructor instructions during parsing. Always use JSON or yaml.safe_load().',
        fixGuidance: 'Switch to json.loads() or yaml.safe_load().',
        vulnerableSnippet: trimmed,
        fixedSnippet: 'data = yaml.safe_load(raw_payload)  # or json.loads(raw_payload)',
        attackGoal: 'Trigger arbitrary object construction during deserialization.',
        attackPath: [
          `Identify the unsafe deserialization call on line ${lineNum}.`,
          'Supply a crafted serialized structure invoking unintended object constructors.',
        ],
        impact: 'Remote code execution or denial of service.',
        likelihood: 'Medium',
        exploitability: 'Moderate',
        mitreAttack: 'T1059 — Command and Scripting Interpreter',
        riskIfUnfixed: 'Untrusted serialized payloads can execute code upon parsing.',
        safePocIdea: 'Inspect payload handling locally to confirm JSON/safe_load rejects object tags.',
      });
    }

    // 11. Active Debug Mode (CWE-489)
    if (
      /\[["']DEBUG["']\]\s*=\s*True/i.test(trimmed) ||
      /\bDEBUG\s*=\s*True\b/.test(trimmed) ||
      /app\.run\([^)]*debug\s*=\s*True/i.test(trimmed)
    ) {
      pushFinding(`cwe-489-${lineNum}`, {
        id: `sast-cwe489-${lineNum}`,
        line: lineNum,
        title: 'Active Debug Mode Enabled in Configuration',
        severity: 'Low',
        cweId: 'CWE-489',
        cweName: 'Active Debug Code',
        owaspCategory: 'A05:2021 — Security Misconfiguration',
        owaspUrl: '/learn#a05-misconfig',
        status: 'Open',
        summary: 'Debug mode is hardcoded to True, exposing stack traces and interactive debuggers.',
        defensiveExplanation:
          'Verbose debug pages leak internal file paths, configuration values, and source fragments when exceptions occur.',
        fixGuidance: 'Default debug mode to False and toggle only via environment variable.',
        vulnerableSnippet: trimmed,
        fixedSnippet: 'app.config["DEBUG"] = os.environ.get("FLASK_DEBUG", "false").lower() == "true"',
        attackGoal: 'Trigger an unhandled exception to read internal source lines and stack traces.',
        attackPath: [
          'Send malformed input to force a 500 error.',
          'Read framework paths and variable values from the debug traceback.',
        ],
        impact: 'Internal source and configuration disclosure.',
        likelihood: 'Medium',
        exploitability: 'Trivial',
        mitreAttack: 'T1592 — Gather Victim Host Information',
        riskIfUnfixed: 'Every error exposes internal implementation details.',
        safePocIdea: 'Trigger a test error locally and verify stack traces are hidden in responses.',
      });
    }

    // 12. Cleartext HTTP Endpoint (CWE-319)
    const httpMatch = /["']http:\/\/(?!localhost\b|127\.0\.0\.1\b|0\.0\.0\.0\b|example\.com\b|www\.w3\.org\b|schemas\.)([^"']+)["']/i.exec(
      trimmed
    );
    if (httpMatch) {
      pushFinding(`cwe-319-${lineNum}`, {
        id: `sast-cwe319-${lineNum}`,
        line: lineNum,
        title: 'Cleartext HTTP Endpoint Transmission',
        severity: 'Medium',
        cweId: 'CWE-319',
        cweName: 'Cleartext Transmission of Sensitive Information',
        owaspCategory: 'A02:2021 — Cryptographic Failures',
        owaspUrl: '/learn#a02-crypto',
        status: 'Open',
        summary: 'An unencrypted http:// URL is configured instead of HTTPS.',
        defensiveExplanation:
          'Plaintext HTTP traffic exposes headers, query parameters, tokens, and payloads to passive sniffing and active Man-in-the-Middle tampering.',
        fixGuidance: 'Use https:// and enforce TLS verification on outbound requests.',
        vulnerableSnippet: trimmed,
        fixedSnippet: trimmed.replace(/http:\/\//i, 'https://'),
        attackGoal: 'Intercept or tamper with unencrypted network requests in transit.',
        attackPath: [
          `Observe outbound traffic to the http:// target on line ${lineNum}.`,
          'Capture plaintext headers, query parameters, or credentials on the wire.',
        ],
        impact: 'Exposure of request parameters, session tokens, or responses.',
        likelihood: 'High',
        exploitability: 'Moderate',
        mitreAttack: 'T1557 — Adversary-in-the-Middle',
        riskIfUnfixed: 'Any on-path observer can read or modify requests.',
        safePocIdea: 'Verify in local tests that plain HTTP connections are rejected or redirected to HTTPS.',
      });
    }

    // 13. Embedded Attack / Exploit Payload Strings (SQLi / XSS / Traversal / Shell)
    const hasAttackPayloadLiteral =
      /["']\s*'\s*or\s+['"]?1['"]?\s*=\s*['"]?1/i.test(trimmed) ||
      /["'][^"']*\bunion\s+all?\s*select\b/i.test(trimmed) ||
      /["'][^"']*<script[^>]*>.*alert\s*\(/i.test(trimmed) ||
      /["'][^"']*(onerror|onload)\s*=\s*alert\s*\(/i.test(trimmed) ||
      /["'][^"']*\.\.\/\.\.\/etc\/passwd/i.test(trimmed) ||
      /["'][^"']*(;\s*cat\s+\/etc\/passwd|\|\s*whoami\b|\$\(\s*id\s*\))/i.test(trimmed);

    if (hasAttackPayloadLiteral) {
      pushFinding(`payload-literal-${lineNum}`, {
        id: `sast-payload-${lineNum}`,
        line: lineNum,
        title: 'Embedded Exploitation / Injection Payload String',
        severity: 'High',
        cweId: 'CWE-20',
        cweName: 'Active Exploit Payload Definition',
        owaspCategory: 'Offensive Security — Active Injection Risk',
        owaspUrl: '/learn#a03-injection',
        status: 'Open',
        summary:
          'Source code defines known SQLi, XSS, path traversal, or command-injection attack payload strings.',
        defensiveExplanation:
          'Shipping active injection payloads in application code or running them against external hosts without explicit authorization poses severe legal and safety risks. Restrict test payloads strictly to isolated sandbox fixtures.',
        fixGuidance:
          'Isolate test inputs into an authorized unit-test suite running solely against localhost/mock endpoints.',
        vulnerableSnippet: trimmed,
        fixedSnippet: '# Restrict security test vectors strictly to isolated local test fixtures\nassert target_url.startswith("http://127.0.0.1")',
        attackGoal: 'Deliver SQLi, XSS, or command-injection probes to discover exploitable sinks.',
        attackPath: [
          `Payload string defined on line ${lineNum} encodes malicious syntax.`,
          'When transmitted in HTTP parameters or form fields, unvalidated sinks execute the probe.',
        ],
        impact: 'Active probing of external targets or accidental triggering against production systems.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1190 — Exploit Public-Facing Application',
        riskIfUnfixed: 'Running payload scripts against unauthorized targets constitutes active exploitation.',
        safePocIdea:
          'Confirm all target URLs are restricted to explicit localhost or authorized staging allowlists before execution.',
      });
    }

    // 14. Insecure Randomness (CWE-338)
    if (
      (/\bMath\.random\s*\(\)/.test(trimmed) || /\brandom\.(choice|randint|random)\s*\(/.test(trimmed)) &&
      /\b(token|secret|password|passwd|otp|pin|key|session|salt|uuid)\b/i.test(trimmed)
    ) {
      pushFinding(`cwe-338-${lineNum}`, {
        id: `sast-cwe338-${lineNum}`,
        line: lineNum,
        title: 'Predictable Pseudo-Random Generator for Security Value',
        severity: 'Medium',
        cweId: 'CWE-338',
        cweName: 'Use of Cryptographically Weak Pseudo-Random Number Generator',
        owaspCategory: 'A02:2021 — Cryptographic Failures',
        owaspUrl: '/learn#a02-crypto',
        status: 'Open',
        summary: 'Non-cryptographic RNG (Math.random / random) is used for tokens, secrets, or passwords.',
        defensiveExplanation:
          'Standard PRNGs are predictable once internal state is observed. Use secrets.token_urlsafe() in Python or crypto.randomBytes() in Node.js.',
        fixGuidance: 'Replace random/Math.random with secrets.token_urlsafe() or crypto.randomBytes().',
        vulnerableSnippet: trimmed,
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'const token = crypto.randomBytes(32).toString("hex");'
            : 'import secrets\ntoken = secrets.token_urlsafe(32)',
        attackGoal: 'Predict future tokens or session IDs from prior outputs.',
        attackPath: [
          'Collect sample generated tokens.',
          'Reconstruct the deterministic PRNG state to guess upcoming secrets.',
        ],
        impact: 'Session hijacking or password reset bypass.',
        likelihood: 'Medium',
        exploitability: 'Moderate',
        mitreAttack: 'T1552 — Unsecured Credentials',
        riskIfUnfixed: 'Generated tokens or OTPs can be guessed by attackers.',
        safePocIdea: 'Inspect token generation locally to confirm CSPRNG usage.',
      });
    }
  });

  // =========================================================================
  // MULTI-LINE & WHOLE-FILE SAST + MALICIOUS BEHAVIOR CHECKS
  // =========================================================================

  // M1. Multi-line SQL Injection (e.g. cursor.execute(\n f"SELECT ..."\n))
  const multiSqlRegex =
    /\b(?:execute|executemany|executeQuery|executeUpdate|query)\s*\(\s*(?:f["'`][\s\S]{0,220}?\{[^}]+\}[\s\S]{0,120}?["'`]|["'`][\s\S]{0,180}?\b(?:SELECT|INSERT|UPDATE|DELETE)\b[\s\S]{0,120}?["'`]\s*\+)/gi;
  let m: RegExpExecArray | null;
  while ((m = multiSqlRegex.exec(code)) !== null) {
    const lineNum = getLineNumberAt(code, m.index);
    pushFinding(`cwe-89-${lineNum}`, {
      id: `sast-cwe89-ml-${lineNum}`,
      line: lineNum,
      title: 'Multi-Line SQL Injection via Dynamic Query',
      severity: 'Critical',
      cweId: 'CWE-89',
      cweName: 'Improper Neutralization of Special Elements used in an SQL Command',
      owaspCategory: 'A03:2021 — Injection',
      owaspUrl: '/learn#a03-injection',
      status: 'Open',
      summary: 'A multi-line database call executes a dynamically formatted SQL string.',
      defensiveExplanation:
        'Dynamic query formatting inside multi-line execute/query calls exposes the database to SQL injection. Always bind user inputs with query parameters.',
      fixGuidance: 'Pass bound placeholders (? or $1) and a parameter array instead of formatting the SQL string.',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet: 'cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))',
      attackGoal: 'Manipulate SQL structure via unescaped query inputs.',
      attackPath: [
        `Target the multi-line database execution starting on line ${lineNum}.`,
        'Inject SQL syntax to alter WHERE conditions or extract data.',
      ],
      impact: 'Full database read/write compromise.',
      likelihood: 'High',
      exploitability: 'Trivial',
      mitreAttack: 'T1190 — Exploit Public-Facing Application',
      riskIfUnfixed: 'Attackers can bypass auth or dump database tables.',
      safePocIdea: 'Test locally with parameterized queries and confirm special quotes do not break SQL parsing.',
    });
  }

  // M2. Multi-line Disabled TLS Verification (CWE-295)
  const tlsDisableRegex =
    /verify\s*=\s*False|rejectUnauthorized\s*:\s*false|urllib3\.disable_warnings|ssl\._create_unverified_context/gi;
  while ((m = tlsDisableRegex.exec(code)) !== null) {
    const lineNum = getLineNumberAt(code, m.index);
    pushFinding(`cwe-295-${lineNum}`, {
      id: `sast-cwe295-${lineNum}`,
      line: lineNum,
      title: 'TLS Certificate Verification Disabled',
      severity: 'High',
      cweId: 'CWE-295',
      cweName: 'Improper Certificate Validation',
      owaspCategory: 'A02:2021 — Cryptographic Failures',
      owaspUrl: '/learn#a02-crypto',
      status: 'Open',
      summary: 'TLS/SSL certificate validation is explicitly disabled or suppressed.',
      defensiveExplanation:
        'Disabling certificate verification exposes encrypted traffic to silent Man-in-the-Middle interception.',
      fixGuidance: 'Remove verify=False / rejectUnauthorized: false and enforce valid CA verification.',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet:
        detectedLang === 'JavaScript'
          ? 'rejectUnauthorized: true'
          : 'requests.get(url, timeout=10, verify=True)',
      attackGoal: 'Intercept or modify HTTPS traffic using an untrusted certificate.',
      attackPath: [
        'Position on the network path between client and upstream service.',
        'Present a self-signed certificate which the client accepts without error.',
      ],
      impact: 'Credential and payload interception in transit.',
      likelihood: 'Medium',
      exploitability: 'Moderate',
      mitreAttack: 'T1557 — Adversary-in-the-Middle',
      riskIfUnfixed: 'HTTPS traffic is vulnerable to silent interception on untrusted networks.',
      safePocIdea: 'Test locally against a self-signed test endpoint to verify invalid certificates are rejected.',
    });
  }

  // M3. Multi-line Outbound HTTP Requests to Dynamic / Target URLs (CWE-918 / SSRF & Unvalidated Target)
  const outboundHttpRegex =
    /\b(?:requests\.(?:get|post|put|delete|head|request)|urllib\.request\.urlopen|httpx\.(?:get|post)|fetch|axios\.(?:get|post))\s*\(\s*([\s\S]{0,180}?)\)/gi;
  while ((m = outboundHttpRegex.exec(code)) !== null) {
    const argsBlock = m[1];
    const lineNum = getLineNumberAt(code, m.index);
    const usesDynamicTarget =
      /\b(req\.|request\.|user_url|target_url|target|endpoint|url|host|site|base_url|input\s*\()\b/i.test(
        argsBlock
      ) || Array.from(targetUrlVars).some((v) => new RegExp(`\\b${v}\\b`).test(argsBlock));

    const sendsPayloadParams =
      /\b(params|data|json|headers)\s*=\s*\{[^}]*\b(payload|attack|exploit|fuzz|cmd|shell)\b/i.test(
        argsBlock
      ) || /\bpayload\b/i.test(argsBlock);

    if (sendsPayloadParams) {
      pushFinding(`cwe-20-fuzz-${lineNum}`, {
        id: `sast-fuzz-${lineNum}`,
        line: lineNum,
        title: 'Automated Attack Payload Injection / Active Fuzzing Request',
        severity: 'Critical',
        cweId: 'CWE-20',
        cweName: 'Automated Payload Transmission & Unauthorized Probing Risk',
        owaspCategory: 'Offensive Tooling — Active Vulnerability Probing',
        owaspUrl: '/learn#a03-injection',
        status: 'Open',
        summary:
          'Code dispatches HTTP requests carrying attack/test payloads in a request loop against a target endpoint.',
        defensiveExplanation:
          'Automated payload injection scripts send active SQLi/XSS/command probes across target parameters. Running this against systems without explicit written authorization can disrupt services, trigger WAF bans, or violate computer misuse laws.',
        fixGuidance:
          'Gate execution behind an explicit localhost/staging allowlist, add rate limiting, and restrict payloads to safe non-destructive checks.',
        vulnerableSnippet: getTrimmedLine(lines, lineNum),
        fixedSnippet:
          'from urllib.parse import urlparse\nif urlparse(TARGET).hostname not in {"127.0.0.1", "localhost"}:\n    raise ValueError("Target not in authorized test allowlist")',
        attackGoal:
          'Systematically probe query parameters or inputs with exploit payloads to discover injection vulnerabilities.',
        attackPath: [
          `Loop iterates through attack payloads and triggers HTTP request at line ${lineNum}.`,
          'Response status codes, timings, or reflected strings reveal backend input flaws.',
          'Discovered flaws can be escalated to SQLi, XSS, or command execution.',
        ],
        impact: 'Active exploitation probing, log pollution, account lockouts, or service instability.',
        likelihood: 'High',
        exploitability: 'Trivial',
        mitreAttack: 'T1595.002 — Active Scanning: Vulnerability Scanning',
        riskIfUnfixed:
          'Unrestricted target probing may hit unauthorized domains or trigger automated defensive blocks.',
        safePocIdea:
          'Restrict TARGET strictly to a local test server (127.0.0.1) and use benign canary strings instead of exploit payloads.',
      });
    } else if (usesDynamicTarget) {
      pushFinding(`cwe-918-${lineNum}`, {
        id: `sast-cwe918-${lineNum}`,
        line: lineNum,
        title: 'Unvalidated Outbound HTTP Target / Potential SSRF',
        severity: 'High',
        cweId: 'CWE-918',
        cweName: 'Server-Side Request Forgery (SSRF) / Unvalidated Target',
        owaspCategory: 'A10:2021 — Server-Side Request Forgery',
        owaspUrl: '/learn#a10-ssrf',
        status: 'Open',
        summary:
          'Outbound HTTP request targets a variable URL (e.g. TARGET / url) without scheme or hostname allowlist validation.',
        defensiveExplanation:
          'Making outbound HTTP requests to unvalidated target variables allows attackers (or misconfigured target inputs) to reach internal metadata endpoints, private IPs, or unauthorized external domains.',
        fixGuidance:
          'Parse the URL with urlparse() / new URL(), enforce https://, and validate hostname against an explicit allowlist.',
        vulnerableSnippet: getTrimmedLine(lines, lineNum),
        fixedSnippet:
          detectedLang === 'JavaScript'
            ? 'const parsed = new URL(targetUrl);\nif (!ALLOWED_HOSTS.has(parsed.hostname)) throw new Error("Blocked target");'
            : 'from urllib.parse import urlparse\nif urlparse(TARGET).hostname not in ALLOWED_HOSTS:\n    raise ValueError("Unauthorized target host")',
        attackGoal: 'Redirect outbound requests to internal services or probe arbitrary third-party targets.',
        attackPath: [
          `Identify the outbound HTTP call on line ${lineNum} accepting an unvalidated target.`,
          'Substitute an internal IP (169.254.169.254 / 127.0.0.1) or arbitrary domain.',
        ],
        impact: 'Internal network probing, metadata exposure, or unauthorized external scanning.',
        likelihood: 'High',
        exploitability: 'Moderate',
        mitreAttack: 'T1190 — Exploit Public-Facing Application',
        riskIfUnfixed: 'Code can probe internal infrastructure or arbitrary unverified hosts.',
        safePocIdea: 'Validate hostnames against an explicit allowlist before issuing any network request.',
      });
    }
  }

  // M4. Reverse Shell / Remote Backdoor Detection (CWE-506)
  const hasSocket = /\bsocket\.socket\b|\bnet\.createConnection\b|\bSocket\s*\(/.test(code);
  const hasShellRef =
    /\/bin\/(sh|bash)\b|cmd\.exe\b|powershell(\.exe)?\b|os\.dup2\s*\(|pty\.spawn\s*\(|bash\s+-i\s+>&\s*\/dev\/tcp/i.test(
      code
    );
  if ((hasSocket && hasShellRef) || /bash\s+-i\s+>&\s*\/dev\/tcp|nc\s+-e\s+\/bin\/(sh|bash)/i.test(code)) {
    const matchIdx = code.search(
      /\/bin\/(sh|bash)|cmd\.exe|os\.dup2|pty\.spawn|bash\s+-i|nc\s+-e|\bsocket\.socket\b/i
    );
    const lineNum = getLineNumberAt(code, Math.max(0, matchIdx));
    pushFinding(`cwe-506-revshell-${lineNum}`, {
      id: `sast-revshell-${lineNum}`,
      line: lineNum,
      title: 'Reverse Shell / Remote Command Backdoor Pattern',
      severity: 'Critical',
      cweId: 'CWE-506',
      cweName: 'Embedded Malicious Code (Reverse Shell)',
      owaspCategory: 'Malware / Backdoor Detection',
      owaspUrl: '/learn#a08-integrity',
      status: 'Open',
      summary:
        'Code combines raw network socket connections with interactive OS shell spawning or stdio redirection.',
      defensiveExplanation:
        'Binding a socket directly to /bin/sh, cmd.exe, or pty.spawn creates an unauthenticated remote shell backdoor giving attackers full command execution on the host.',
      fixGuidance: 'Remove unauthorized socket-to-shell bindings; use authenticated SSH or managed RPC APIs.',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet: '# Remove reverse shell / raw stdio socket bindings immediately',
      attackGoal: 'Establish an outbound interactive command shell bypassing inbound firewall rules.',
      attackPath: [
        `Socket and shell execution primitives initialized near line ${lineNum}.`,
        'Standard input/output/error streams are piped over the network connection.',
        'Remote listener gains interactive OS shell control.',
      ],
      impact: 'Complete host compromise and persistent remote access.',
      likelihood: 'High',
      exploitability: 'Trivial',
      mitreAttack: 'T1059.004 — Unix Shell / Reverse Shell',
      riskIfUnfixed: 'Full remote takeover of the host operating system.',
      safePocIdea: 'Audit all subprocess and socket imports and eliminate interactive shell redirections.',
    });
  }

  // M5. Obfuscated / Encoded Payload Execution (base64 / zlib / atob + exec / eval)
  const hasDecode = /\b(base64\.b64decode|codecs\.decode|zlib\.decompress|atob|Buffer\.from\([^)]*base64)/i.test(
    code
  );
  const hasExecSink = /\b(exec|eval|Function|os\.system|subprocess)\b/.test(code);
  if (hasDecode && hasExecSink) {
    const matchIdx = code.search(/\b(base64\.b64decode|codecs\.decode|zlib\.decompress|atob|Buffer\.from)/i);
    const lineNum = getLineNumberAt(code, Math.max(0, matchIdx));
    pushFinding(`cwe-506-obf-${lineNum}`, {
      id: `sast-obf-${lineNum}`,
      line: lineNum,
      title: 'Obfuscated Payload Decoding & Dynamic Execution',
      severity: 'Critical',
      cweId: 'CWE-506',
      cweName: 'Embedded Malicious Code (Obfuscated Execution)',
      owaspCategory: 'Malware / Supply-Chain Obfuscation',
      owaspUrl: '/learn#a08-integrity',
      status: 'Open',
      summary:
        'Code decodes/decompresses obfuscated strings (e.g., Base64/zlib) in combination with dynamic code execution.',
      defensiveExplanation:
        'Hiding logic inside Base64 or compressed strings and passing it to eval()/exec() is a classic malware dropper and supply-chain backdoor evasion technique.',
      fixGuidance: 'Decode data strictly into inert structured formats (JSON) and eliminate eval()/exec().',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet: 'decoded_data = json.loads(base64.b64decode(encoded_str).decode("utf-8"))',
      attackGoal: 'Evade static inspection by decoding malicious instructions only at runtime.',
      attackPath: [
        `Encoded payload decoded near line ${lineNum}.`,
        'Decoded string is evaluated dynamically in memory without touching disk.',
      ],
      impact: 'Stealthy arbitrary code execution.',
      likelihood: 'High',
      exploitability: 'Trivial',
      mitreAttack: 'T1027 — Obfuscated Files or Information',
      riskIfUnfixed: 'Hidden instructions execute undetected on the host.',
      safePocIdea: 'Inspect decoded strings in plain text without calling exec() or eval().',
    });
  }

  // M6. Automated Port Scanner / Network Recon Loop
  const portScanMatch = /\.(connect_ex|connect)\s*\([^)]*\b(port|p)\b/i.exec(code);
  if (portScanMatch && /\bfor\s+\w+\s+in\b/i.test(code)) {
    const lineNum = getLineNumberAt(code, portScanMatch.index);
    pushFinding(`recon-portscan-${lineNum}`, {
      id: `sast-portscan-${lineNum}`,
      line: lineNum,
      title: 'Automated Network Port Scanning Loop Detected',
      severity: 'High',
      cweId: 'CWE-200',
      cweName: 'Active Network Service Enumeration',
      owaspCategory: 'Offensive Tooling — Network Reconnaissance',
      owaspUrl: '/learn#a05-misconfig',
      status: 'Open',
      summary: 'Loop iterates across network ports using raw socket connect/connect_ex probes.',
      defensiveExplanation:
        'Iterating socket connections over port ranges performs active reconnaissance. Scanning networks without explicit authorization violates acceptable-use policies and triggers IDS alerts.',
      fixGuidance: 'Restrict target hosts strictly to authorized local lab networks and document test scope.',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet: 'assert host in {"127.0.0.1", "localhost"}',
      attackGoal: 'Enumerate open TCP/UDP services to identify attack surface.',
      attackPath: [
        `Socket connection probe inside loop at line ${lineNum}.`,
        'Open ports respond with SYN-ACK, mapping running services.',
      ],
      impact: 'Reconnaissance exposure of internal/external services.',
      likelihood: 'High',
      exploitability: 'Trivial',
      mitreAttack: 'T1046 — Network Service Discovery',
      riskIfUnfixed: 'Unrestricted scanning can target unauthorized hosts.',
      safePocIdea: 'Use controlled local loopback tests only.',
    });
  }

  // M7. Automated Reconnaissance / Security Header Fingerprinting
  const headerAuditMatch =
    /for\s+\w+\s+in\s+\[[^\]]*(Content-Security-Policy|X-Frame-Options|Strict-Transport-Security)/i.exec(code);
  if (headerAuditMatch && /\b(TARGET|target_url)\b/.test(code)) {
    const lineNum = getLineNumberAt(code, headerAuditMatch.index);
    pushFinding(`recon-headers-${lineNum}`, {
      id: `sast-recon-headers-${lineNum}`,
      line: lineNum,
      title: 'Automated Target Security Header Fingerprinting',
      severity: 'Medium',
      cweId: 'CWE-200',
      cweName: 'Automated Reconnaissance & Posture Fingerprinting',
      owaspCategory: 'Offensive Tooling — Target Enumeration',
      owaspUrl: '/learn#a05-misconfig',
      status: 'Open',
      summary:
        'Script automatically probes an unvalidated target URL to enumerate missing HTTP defensive headers.',
      defensiveExplanation:
        'Automated reconnaissance scripts should verify authorization and scope before probing external domains, and should not run alongside active injection payload loops.',
      fixGuidance: 'Enforce explicit target ownership checks and separate passive header audits from fuzzing.',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet: '# Ensure target is explicitly authorized before automated reconnaissance',
      attackGoal: 'Identify missing defensive headers (CSP, HSTS, XFO) to find clickjacking or XSS weak spots.',
      attackPath: [
        `Header audit loop at line ${lineNum} inspects target response headers.`,
        'Missing CSP or X-Frame-Options indicates weaker browser-side exploit mitigation.',
      ],
      impact: 'Reveals defensive gaps on the probed target.',
      likelihood: 'Medium',
      exploitability: 'Trivial',
      mitreAttack: 'T1592 — Gather Victim Host Information',
      riskIfUnfixed: 'Target enumeration runs against arbitrary URLs without scope enforcement.',
      safePocIdea: 'Audit only applications you own or host locally.',
    });
  }

  // M8. Destructive File Wipe / Spyware / Credential Exfiltration
  const destructiveMatch =
    /\b(shutil\.rmtree\s*\(\s*["']\/|os\.system\s*\(\s*["']rm\s+-rf|pynput|keyboard\.on_press|browser_cookie3|\/etc\/shadow)/i.exec(
      code
    );
  if (destructiveMatch) {
    const lineNum = getLineNumberAt(code, destructiveMatch.index);
    pushFinding(`cwe-506-mal-${lineNum}`, {
      id: `sast-malware-${lineNum}`,
      line: lineNum,
      title: 'Potentially Malicious / Spyware or Destructive Operation',
      severity: 'Critical',
      cweId: 'CWE-506',
      cweName: 'Embedded Malicious Code',
      owaspCategory: 'Malware / Unauthorized Access',
      owaspUrl: '/learn#a08-integrity',
      status: 'Open',
      summary:
        'Detected APIs commonly associated with keylogging, credential harvesting, or destructive filesystem deletion.',
      defensiveExplanation:
        'References to keystroke hooks (pynput/keyboard), browser credential stores, /etc/shadow, or recursive root deletion pose severe integrity and privacy hazards.',
      fixGuidance: 'Remove unauthorized system access or destructive deletion calls immediately.',
      vulnerableSnippet: getTrimmedLine(lines, lineNum),
      fixedSnippet: '# Removed hazardous keystroke/credential/destructive operation',
      attackGoal: 'Harvest credentials, log keystrokes, or destroy host files.',
      attackPath: [
        `Malicious API call or sensitive path accessed on line ${lineNum}.`,
        'Executes with the privileges of the running user.',
      ],
      impact: 'Credential theft or irreversible data loss.',
      likelihood: 'High',
      exploitability: 'Trivial',
      mitreAttack: 'T1056.001 — Keylogging / Collection',
      riskIfUnfixed: 'System credentials or critical files may be compromised.',
      safePocIdea: 'Quarantine and inspect this snippet in an isolated VM only.',
    });
  }

  // Fallback check if code defined a payload dictionary but didn't match inline request pattern
  if (hasPayloadCollection && !results.some((r) => r.id.startsWith('sast-fuzz-'))) {
    pushFinding(`payload-collection-${payloadCollectionLine}`, {
      id: `sast-payload-dict-${payloadCollectionLine}`,
      line: payloadCollectionLine,
      title: 'Attack Payload Collection Defined in Code',
      severity: 'High',
      cweId: 'CWE-20',
      cweName: 'Attack Payload Set Definition',
      owaspCategory: 'Offensive Tooling — Payload Generation',
      owaspUrl: '/learn#a03-injection',
      status: 'Open',
      summary: 'A payload/exploit dictionary or wordlist is defined for automated testing.',
      defensiveExplanation:
        'Ensure payload sets are strictly confined to authorized test harnesses targeting isolated lab environments.',
      fixGuidance: 'Guard any automated payload usage with explicit localhost/staging scope checks.',
      vulnerableSnippet: getTrimmedLine(lines, payloadCollectionLine),
      fixedSnippet: '# Guard automated test payloads with an authorized target check',
      attackGoal: 'Stage multiple injection or exploit vectors for automated delivery.',
      attackPath: [
        `Payload list initialized on line ${payloadCollectionLine}.`,
        'Iterated across target endpoints or inputs.',
      ],
      impact: 'Automated vulnerability probing against targets.',
      likelihood: 'Medium',
      exploitability: 'Trivial',
      mitreAttack: 'T1595.002 — Active Scanning',
      riskIfUnfixed: 'Payloads may be executed against unintended systems.',
      safePocIdea: 'Verify target scope restrictions before executing.',
    });
  }

  // Sort findings by severity then line number
  const severityRank: Record<string, number> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
  };
  results.sort((a, b) => {
    const diff = (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
    return diff !== 0 ? diff : a.line - b.line;
  });

  return {
    language: detectedLang,
    findings: results,
  };
}
