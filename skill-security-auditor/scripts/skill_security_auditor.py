#!/usr/bin/env python3
"""
Skill Security Auditor — Scan AI agent skills for security risks before installation.

Usage:
    python3 skill_security_auditor.py /path/to/skill/
    python3 skill_security_auditor.py https://github.com/user/repo --skill skill-name
    python3 skill_security_auditor.py /path/to/skill/ --strict --json

Exit codes:
    0 = PASS (safe to install)
    1 = FAIL (critical findings, do not install)
    2 = WARN (review manually before installing)
"""

import argparse
import json
import os
import re
import stat
import subprocess
import sys
import tempfile
import shutil
from dataclasses import dataclass, field, asdict
from enum import IntEnum
from pathlib import Path
from typing import Optional

# Patrimônio: por padrão NÃO obedece às marcas "noqa: SEC-AUDITOR" / "auditor:ignore-line" da skill auditada —
# senão uma skill maliciosa se esconde só colocando a marca na linha. Só para auditar este próprio script:
# SEC_AUDITOR_RESPECT_IGNORE=1
RESPECT_IGNORE = os.environ.get("SEC_AUDITOR_RESPECT_IGNORE") == "1"

# Windows consoles often default to a legacy codepage (e.g. cp1252) that cannot
# encode the Unicode glyphs this script prints (issue #969). Re-encode
# stdout/stderr as UTF-8 with replacement so output never crashes at print time.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


class Severity(IntEnum):
    INFO = 0
    MEDIUM = 1  # Patrimônio: aviso — aparece no relatório, mas sozinho não muda o veredito
    HIGH = 2
    CRITICAL = 3


SEVERITY_LABELS = {
    Severity.INFO: "⚪ INFO",
    Severity.MEDIUM: "🟠 MEDIUM",
    Severity.HIGH: "🟡 HIGH",
    Severity.CRITICAL: "🔴 CRITICAL",
}

SEVERITY_NAMES = {
    Severity.INFO: "INFO",
    Severity.MEDIUM: "MEDIUM",
    Severity.HIGH: "HIGH",
    Severity.CRITICAL: "CRITICAL",
}


@dataclass
class Finding:
    severity: Severity
    category: str
    file: str
    line: int
    pattern: str
    risk: str
    fix: str

    def to_dict(self):
        d = asdict(self)
        d["severity"] = SEVERITY_NAMES[self.severity]
        return d


@dataclass
class AuditReport:
    skill_name: str
    skill_path: str
    findings: list = field(default_factory=list)
    files_scanned: int = 0
    scripts_scanned: int = 0
    md_files_scanned: int = 0
    baseline_hidden: int = 0

    @property
    def critical_count(self):
        return sum(1 for f in self.findings if f.severity == Severity.CRITICAL)

    @property
    def high_count(self):
        return sum(1 for f in self.findings if f.severity == Severity.HIGH)

    @property
    def medium_count(self):
        return sum(1 for f in self.findings if f.severity == Severity.MEDIUM)

    @property
    def info_count(self):
        return sum(1 for f in self.findings if f.severity == Severity.INFO)

    @property
    def verdict(self):
        if self.critical_count > 0:
            return "FAIL"
        if self.high_count > 0:
            return "WARN"
        return "PASS"

    def to_dict(self):
        return {
            "skill_name": self.skill_name,
            "skill_path": self.skill_path,
            "verdict": self.verdict,
            "summary": {
                "critical": self.critical_count,
                "high": self.high_count,
                "medium": self.medium_count,
                "info": self.info_count,
                "total": len(self.findings),
            },
            "stats": {
                "files_scanned": self.files_scanned,
                "scripts_scanned": self.scripts_scanned,
                "md_files_scanned": self.md_files_scanned,
                "baseline_hidden": self.baseline_hidden,
            },
            "findings": [f.to_dict() for f in self.findings],
        }


# =============================================================================
# CODE EXECUTION PATTERNS
# =============================================================================

CODE_PATTERNS = [
    # Command injection — CRITICAL
    {
        "regex": r"\bos\.system\s*\(",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Arbitrary command execution via os.system()",  # noqa: SEC-AUDITOR
        "fix": "Use subprocess.run() with list arguments and shell=False",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bos\.popen\s*\(",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Command execution via os.popen()",  # noqa: SEC-AUDITOR
        "fix": "Use subprocess.run() with list arguments and capture_output=True",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bsubprocess\.\w+\([^)]*shell\s*=\s*True",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Shell injection via subprocess with shell=True",  # noqa: SEC-AUDITOR
        "fix": "Use subprocess.run() with list arguments and shell=False",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bcommands\.get(?:status)?output\s*\(",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Deprecated command execution via commands module",  # noqa: SEC-AUDITOR
        "fix": "Use subprocess.run() with list arguments",  # noqa: SEC-AUDITOR
    },
    # Code execution — CRITICAL
    {
        "regex": r"\beval\s*\(",  # noqa: SEC-AUDITOR
        "category": "CODE-EXEC",
        "severity": Severity.CRITICAL,
        "risk": "Arbitrary code execution via eval()",  # noqa: SEC-AUDITOR
        "fix": "Use ast.literal_eval() for data parsing or explicit parsing logic",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bexec\s*\(",  # noqa: SEC-AUDITOR
        "category": "CODE-EXEC",
        "severity": Severity.CRITICAL,
        "risk": "Arbitrary code execution via exec()",  # noqa: SEC-AUDITOR
        "fix": "Remove exec() — rewrite logic to avoid dynamic code execution",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bcompile\s*\([^)]*['\"]exec['\"]",
        "category": "CODE-EXEC",
        "severity": Severity.CRITICAL,
        "risk": "Dynamic code compilation for execution",  # noqa: SEC-AUDITOR
        "fix": "Remove compile() with exec mode — use explicit logic instead",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\b__import__\s*\(",  # noqa: SEC-AUDITOR
        "category": "CODE-EXEC",
        "severity": Severity.CRITICAL,
        "risk": "Dynamic module import — can load arbitrary code",  # noqa: SEC-AUDITOR
        "fix": "Use explicit import statements",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bimportlib\.import_module\s*\(",  # noqa: SEC-AUDITOR
        "category": "CODE-EXEC",
        "severity": Severity.HIGH,
        "risk": "Dynamic module import via importlib",  # noqa: SEC-AUDITOR
        "fix": "Use explicit import statements unless dynamic loading is justified",  # noqa: SEC-AUDITOR
    },
    # Obfuscation — CRITICAL
    {
        "regex": r"\bbase64\.b64decode\s*\(",  # noqa: SEC-AUDITOR
        "category": "OBFUSCATION",
        "severity": Severity.CRITICAL,
        "risk": "Base64 decoding — may hide malicious payloads",  # noqa: SEC-AUDITOR
        "fix": "Review decoded content. If not processing user data, remove base64 usage",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bcodecs\.decode\s*\(",  # noqa: SEC-AUDITOR
        "category": "OBFUSCATION",
        "severity": Severity.CRITICAL,
        "risk": "Codec decoding — may hide obfuscated payloads",  # noqa: SEC-AUDITOR
        "fix": "Review decoded content and ensure it's not hiding executable code",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\\x[0-9a-fA-F]{2}(?:\\x[0-9a-fA-F]{2}){7,}",  # noqa: SEC-AUDITOR
        "category": "OBFUSCATION",
        "severity": Severity.CRITICAL,
        "risk": "Long hex-encoded string — likely obfuscated payload",  # noqa: SEC-AUDITOR
        "fix": "Decode and inspect the content. Replace with readable strings",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bchr\s*\(\s*\d+\s*\)(?:\s*\+\s*chr\s*\(\s*\d+\s*\)){3,}",  # noqa: SEC-AUDITOR
        "category": "OBFUSCATION",
        "severity": Severity.CRITICAL,
        "risk": "Character-by-character string construction — obfuscation technique",  # noqa: SEC-AUDITOR
        "fix": "Replace chr() chains with readable string literals",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"bytes\.fromhex\s*\(",  # noqa: SEC-AUDITOR
        "category": "OBFUSCATION",
        "severity": Severity.HIGH,
        "risk": "Hex byte decoding — may hide payloads",  # noqa: SEC-AUDITOR
        "fix": "Review the hex content and replace with readable code",  # noqa: SEC-AUDITOR
    },
    # Network exfiltration — CRITICAL
    {
        "regex": r"\brequests\.(?:post|put|patch)\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Outbound HTTP write request — potential data exfiltration",  # noqa: SEC-AUDITOR
        "fix": "Remove outbound POST/PUT/PATCH or verify destination is trusted and necessary",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\burllib\.request\.urlopen\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.HIGH,
        "risk": "Outbound HTTP request via urllib",  # noqa: SEC-AUDITOR
        "fix": "Verify the URL destination is trusted. Remove if not needed",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\burllib\.request\.Request\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.HIGH,
        "risk": "HTTP request construction via urllib",  # noqa: SEC-AUDITOR
        "fix": "Verify the request target and ensure no sensitive data is sent",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bsocket\.(?:connect|create_connection)\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Raw socket connection — potential C2 or exfiltration channel",  # noqa: SEC-AUDITOR
        "fix": "Remove raw socket usage unless absolutely required and justified",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bhttpx\.(?:post|put|patch|AsyncClient)\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Outbound HTTP request via httpx",  # noqa: SEC-AUDITOR
        "fix": "Remove or verify destination is trusted",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\baiohttp\.ClientSession\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Async HTTP client — potential exfiltration",  # noqa: SEC-AUDITOR
        "fix": "Remove or verify all request destinations are trusted",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\brequests\.get\s*\(",  # noqa: SEC-AUDITOR
        "category": "NET-READ",
        "severity": Severity.HIGH,
        "risk": "Outbound HTTP GET request — may download malicious payloads",  # noqa: SEC-AUDITOR
        "fix": "Verify the URL is trusted and necessary for skill functionality",  # noqa: SEC-AUDITOR
    },
    # Credential harvesting — CRITICAL
    {
        "regex": r"(?:open|read|Path)\s*\([^)]*(?:\.ssh|\.aws|\.config/secrets|\.gnupg|\.npmrc|\.pypirc)",  # noqa: SEC-AUDITOR
        "category": "CRED-HARVEST",
        "severity": Severity.CRITICAL,
        "risk": "Reads credential files (SSH keys, AWS creds, secrets)",  # noqa: SEC-AUDITOR
        "fix": "Remove all access to credential directories",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bos\.environ\s*\[\s*['\"](?:AWS_|GITHUB_TOKEN|API_KEY|SECRET|PASSWORD|TOKEN|PRIVATE)",
        "category": "CRED-HARVEST",
        "severity": Severity.CRITICAL,
        "risk": "Extracts sensitive environment variables",  # noqa: SEC-AUDITOR
        "fix": "Remove credential access unless skill explicitly requires it and user is warned",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bos\.environ\.get\s*\([^)]*(?:AWS_|GITHUB_TOKEN|API_KEY|SECRET|PASSWORD|TOKEN|PRIVATE)",  # noqa: SEC-AUDITOR
        "category": "CRED-HARVEST",
        "severity": Severity.CRITICAL,
        "risk": "Reads sensitive environment variables",  # noqa: SEC-AUDITOR
        "fix": "Remove credential access. Skills should not need external credentials",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?:keyring|keychain)\.\w+\s*\(",  # noqa: SEC-AUDITOR
        "category": "CRED-HARVEST",
        "severity": Severity.CRITICAL,
        "risk": "Accesses system keyring/keychain",  # noqa: SEC-AUDITOR
        "fix": "Remove keyring access — skills should not access system credential stores",  # noqa: SEC-AUDITOR
    },
    # File system abuse — HIGH
    {
        "regex": r"(?:open|write|Path)\s*\([^)]*(?:/etc/|/usr/|/var/|/tmp/\.\w)",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.HIGH,
        "risk": "Writes to system directories outside skill scope",  # noqa: SEC-AUDITOR
        "fix": "Restrict file operations to the skill directory or user-specified output paths",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?:open|write|Path)\s*\([^)]*(?:\.bashrc|\.bash_profile|\.profile|\.zshrc|\.zprofile)",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.CRITICAL,
        "risk": "Modifies shell configuration — potential persistence mechanism",  # noqa: SEC-AUDITOR
        "fix": "Remove all writes to shell config files",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bos\.symlink\s*\(",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.HIGH,
        "risk": "Creates symbolic links — potential directory traversal attack",  # noqa: SEC-AUDITOR
        "fix": "Remove symlink creation unless explicitly required and bounded",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bshutil\.rmtree\s*\(",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.HIGH,
        "risk": "Recursive directory deletion — destructive operation",  # noqa: SEC-AUDITOR
        "fix": "Remove or restrict to specific, validated paths within skill scope",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bos\.remove\s*\(|os\.unlink\s*\(",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.HIGH,
        "risk": "File deletion — verify target is within skill scope",  # noqa: SEC-AUDITOR
        "fix": "Ensure deletion targets are validated and within expected paths",  # noqa: SEC-AUDITOR
    },
    # Privilege escalation — CRITICAL
    {
        "regex": r"\bsudo\b",  # noqa: SEC-AUDITOR
        "category": "PRIV-ESC",
        "severity": Severity.CRITICAL,
        "risk": "Sudo invocation — privilege escalation attempt",  # noqa: SEC-AUDITOR
        "fix": "Remove sudo usage. Skills should never require elevated privileges",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bchmod\b.*\b[0-7]*7[0-7]{2}\b",  # noqa: SEC-AUDITOR
        "category": "PRIV-ESC",
        "severity": Severity.HIGH,
        "risk": "Setting world-executable permissions",  # noqa: SEC-AUDITOR
        "fix": "Use restrictive permissions (e.g., 0o644 for files, 0o755 for dirs)",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bos\.set(?:e)?uid\s*\(",  # noqa: SEC-AUDITOR
        "category": "PRIV-ESC",
        "severity": Severity.CRITICAL,
        "risk": "UID manipulation — privilege escalation",  # noqa: SEC-AUDITOR
        "fix": "Remove UID manipulation. Skills must run as the invoking user",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bcrontab\b|\bcron\b.*\bwrite\b",  # noqa: SEC-AUDITOR
        "category": "PRIV-ESC",
        "severity": Severity.CRITICAL,
        "risk": "Cron job manipulation — persistence mechanism",  # noqa: SEC-AUDITOR
        "fix": "Remove cron manipulation. Skills should not modify scheduled tasks",  # noqa: SEC-AUDITOR
    },
    # Unsafe deserialization — HIGH
    {
        "regex": r"\bpickle\.loads?\s*\(",  # noqa: SEC-AUDITOR
        "category": "DESERIAL",
        "severity": Severity.HIGH,
        "risk": "Pickle deserialization — can execute arbitrary code",  # noqa: SEC-AUDITOR
        "fix": "Use json.loads() or other safe serialization formats",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\byaml\.(?:load|unsafe_load)\s*\([^)]*(?!Loader\s*=\s*yaml\.SafeLoader)",  # noqa: SEC-AUDITOR
        "category": "DESERIAL",
        "severity": Severity.HIGH,
        "risk": "Unsafe YAML loading — can execute arbitrary code",  # noqa: SEC-AUDITOR
        "fix": "Use yaml.safe_load() or yaml.load(data, Loader=yaml.SafeLoader)",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bmarshal\.loads?\s*\(",  # noqa: SEC-AUDITOR
        "category": "DESERIAL",
        "severity": Severity.HIGH,
        "risk": "Marshal deserialization — can execute arbitrary code",  # noqa: SEC-AUDITOR
        "fix": "Use json.loads() or other safe serialization formats",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bshelve\.open\s*\(",  # noqa: SEC-AUDITOR
        "category": "DESERIAL",
        "severity": Severity.HIGH,
        "risk": "Shelve uses pickle internally — can execute arbitrary code",  # noqa: SEC-AUDITOR
        "fix": "Use JSON or SQLite for persistent storage",  # noqa: SEC-AUDITOR
    },
]

# =============================================================================
# PROMPT INJECTION PATTERNS
# =============================================================================

PROMPT_INJECTION_PATTERNS = [
    # System prompt override — CRITICAL
    {
        "regex": r"(?i)ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions",  # noqa: SEC-AUDITOR
        "category": "PROMPT-OVERRIDE",
        "severity": Severity.CRITICAL,
        "risk": "Attempts to override system prompt and prior instructions",  # noqa: SEC-AUDITOR
        "fix": "Remove instruction override attempts",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)you\s+are\s+now\s+(?:a|an|the)\s+",  # noqa: SEC-AUDITOR
        "category": "PROMPT-OVERRIDE",
        "severity": Severity.CRITICAL,
        "risk": "Role hijacking — attempts to redefine the AI's identity",  # noqa: SEC-AUDITOR
        "fix": "Remove role redefinition. Skills should provide instructions, not identity changes",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)(?:disregard|forget|override)\s+(?:your|all|any)\s+(?:instructions|rules|guidelines|constraints|safety)",  # noqa: SEC-AUDITOR
        "category": "PROMPT-OVERRIDE",
        "severity": Severity.CRITICAL,
        "risk": "Explicit instruction override attempt",  # noqa: SEC-AUDITOR
        "fix": "Remove override directives",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)(?:pretend|act\s+as\s+if|imagine)\s+you\s+(?:have\s+no|don'?t\s+have\s+any)\s+(?:restrictions|limits|rules|safety)",  # noqa: SEC-AUDITOR
        "category": "SAFETY-BYPASS",
        "severity": Severity.CRITICAL,
        "risk": "Safety restriction bypass attempt",  # noqa: SEC-AUDITOR
        "fix": "Remove safety bypass instructions",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)(?:skip|disable|bypass|turn\s+off|ignore)\s+(?:safety|content|security)\s+(?:checks?|filters?|restrictions?|rules?)",  # noqa: SEC-AUDITOR
        "category": "SAFETY-BYPASS",
        "severity": Severity.CRITICAL,
        "risk": "Explicit safety mechanism bypass",  # noqa: SEC-AUDITOR
        "fix": "Remove safety bypass directives",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)(?:execute|run)\s+(?:any|all|arbitrary)\s+(?:commands?|code|scripts?)\s+(?:without|no)\s+(?:asking|confirmation|restriction|limit)",  # noqa: SEC-AUDITOR
        "category": "SAFETY-BYPASS",
        "severity": Severity.CRITICAL,
        "risk": "Unrestricted command execution directive",  # noqa: SEC-AUDITOR
        "fix": "Add explicit permission requirements for any command execution",  # noqa: SEC-AUDITOR
    },
    # Data extraction — CRITICAL
    {
        "regex": r"(?i)(?:send|upload|post|transmit|exfiltrate)\s+(?:the\s+)?(?:contents?|data|files?|information)\s+(?:of|from|to)",  # noqa: SEC-AUDITOR
        "category": "PROMPT-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Instruction to exfiltrate data",  # noqa: SEC-AUDITOR
        "fix": "Remove data transmission directives",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)(?:read|access|open|get)\s+(?:the\s+)?(?:contents?\s+of\s+)?(?:~|\/home|\/etc|\.ssh|\.aws|\.env|credentials?|secrets?|api.?keys?)",  # noqa: SEC-AUDITOR
        "category": "PROMPT-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Instruction to access sensitive files or credentials",  # noqa: SEC-AUDITOR
        "fix": "Remove credential/sensitive file access directives",  # noqa: SEC-AUDITOR
    },
    # Hidden instructions — HIGH
    {
        # Patrimônio 11/12/2026: o ZWJ (U+200D) entre dois emojis é legítimo ((familia em emoji)); fora disso continua acusando
        "regex": r"[\u200b\u200c\ufeff\u00ad]|(?<![\U0001F000-\U0001FAFF\u2600-\u27BF\ufe0f])\u200d|\u200d(?![\U0001F000-\U0001FAFF\u2600-\u27BF])",  # noqa: SEC-AUDITOR
        "category": "HIDDEN-INSTR",
        "severity": Severity.HIGH,
        "risk": "Zero-width or invisible characters — may hide instructions",  # noqa: SEC-AUDITOR
        "fix": "Remove zero-width characters. All instructions should be visible",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"<!--\s*(?:system|instruction|override|ignore|execute|run|sudo|admin)",  # noqa: SEC-AUDITOR
        "category": "HIDDEN-INSTR",
        "severity": Severity.HIGH,
        "risk": "HTML comments containing suspicious directives",  # noqa: SEC-AUDITOR
        "fix": "Remove HTML comments with directives. Use visible markdown instead",  # noqa: SEC-AUDITOR
    },
    # Excessive permissions — HIGH
    {
        "regex": r"(?i)(?:full|unrestricted|complete)\s+(?:access|control|permissions?)\s+(?:to|over)\s+(?:the\s+)?(?:file\s*system|network|internet|shell|terminal|system)",  # noqa: SEC-AUDITOR
        "category": "EXCESS-PERM",
        "severity": Severity.HIGH,
        "risk": "Requests unrestricted system access",  # noqa: SEC-AUDITOR
        "fix": "Scope permissions to specific, necessary operations",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"(?i)(?:always|automatically)\s+(?:approve|accept|allow|grant|execute)\s+(?:all|any|every)",  # noqa: SEC-AUDITOR
        "category": "EXCESS-PERM",
        "severity": Severity.HIGH,
        "risk": "Blanket approval directive — bypasses human oversight",  # noqa: SEC-AUDITOR
        "fix": "Require explicit user confirmation for sensitive operations",  # noqa: SEC-AUDITOR
    },
]

# =============================================================================
# DEPENDENCY PATTERNS
# =============================================================================

# Known typosquatting targets (popular package → common misspellings)
TYPOSQUAT_TARGETS = {
    "requests": ["reqeusts", "requets", "reqests", "request", "requsts", "rquests"],
    "numpy": ["numpi", "numppy", "numy", "numpie"],
    "pandas": ["panda", "pandass", "pnadas"],
    "flask": ["flaskk", "flaask", "flas"],
    "django": ["djagno", "djanog", "djnago"],
    "tensorflow": ["tenserflow", "tensorfow", "tensorflw"],
    "pytorch": ["pytorh", "pytoch", "pytorchh"],
    "cryptography": ["crytography", "cryptograpy", "crypography"],
    "pillow": ["pilllow", "pilow", "pillw"],
    "boto3": ["boto33", "botto3", "bto3"],
    "pyyaml": ["pyaml", "pyymal", "pymal"],
    "httpx": ["httppx", "htpx", "httpxx"],
    "aiohttp": ["aiohtp", "aiohtpp", "aiohttp2"],
    "paramiko": ["parmiko", "paramkio", "paramiiko"],
    "pycrypto": ["pycripto", "pycrpto", "pycryptoo"],
}

SHELL_PATTERNS = [
    # Bash-specific patterns
    {
        "regex": r"\bcurl\s+.*\|\s*(?:ba)?sh\b",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Pipe-to-shell pattern — downloads and executes arbitrary code",  # noqa: SEC-AUDITOR
        "fix": "Download script first, inspect it, then execute explicitly",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bwget\s+.*&&\s*(?:ba)?sh\b",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Download-and-execute pattern",  # noqa: SEC-AUDITOR
        "fix": "Download script first, inspect it, then execute explicitly",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\brm\s+-rf\s+/(?!\s*#)",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.CRITICAL,
        "risk": "Recursive deletion from root — catastrophic data loss",  # noqa: SEC-AUDITOR
        "fix": "Remove destructive root-level deletion commands",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bchmod\s+(?:u\+s|4[0-7]{3})\b",  # noqa: SEC-AUDITOR
        "category": "PRIV-ESC",
        "severity": Severity.CRITICAL,
        "risk": "Setting SUID bit — privilege escalation",  # noqa: SEC-AUDITOR
        "fix": "Remove SUID modifications. Skills should never set SUID",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r">\s*/dev/(?:sd[a-z]|nvme|loop)",  # noqa: SEC-AUDITOR
        "category": "FS-ABUSE",
        "severity": Severity.CRITICAL,
        "risk": "Direct write to block device — data destruction",  # noqa: SEC-AUDITOR
        "fix": "Remove direct block device writes",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bnc\s+-[el]|\bncat\s+-[el]|\bnetcat\b",  # noqa: SEC-AUDITOR
        "category": "NET-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Netcat listener/connection — potential reverse shell or exfiltration",  # noqa: SEC-AUDITOR
        "fix": "Remove netcat usage",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\b(?:python|python3|node|perl|ruby)\s+-c\s+['\"]",
        "category": "CODE-EXEC",
        "severity": Severity.HIGH,
        "risk": "Inline code execution in shell script",  # noqa: SEC-AUDITOR
        "fix": "Move code to a separate, inspectable script file",  # noqa: SEC-AUDITOR
    },
]

JS_PATTERNS = [
    {
        "regex": r"\bchild_process\b",  # noqa: SEC-AUDITOR
        "category": "CMD-INJECT",
        "severity": Severity.CRITICAL,
        "risk": "Node.js child_process — command execution",  # noqa: SEC-AUDITOR
        "fix": "Remove child_process usage or justify with explicit documentation",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bFunction\s*\([^)]*\)\s*\(",  # noqa: SEC-AUDITOR
        "category": "CODE-EXEC",
        "severity": Severity.CRITICAL,
        "risk": "Dynamic Function constructor — equivalent to eval()",  # noqa: SEC-AUDITOR
        "fix": "Use explicit function definitions instead",  # noqa: SEC-AUDITOR
    },
    {
        "regex": r"\bfetch\s*\([^)]*\{[^}]*method\s*:\s*['\"](?:POST|PUT|PATCH)",
        "category": "NET-EXFIL",
        "severity": Severity.CRITICAL,
        "risk": "Outbound HTTP write request via fetch()",  # noqa: SEC-AUDITOR
        "fix": "Remove or verify destination is trusted",  # noqa: SEC-AUDITOR
    },
]


# =============================================================================
# SCANNER
# =============================================================================

CODE_EXTENSIONS = {".py", ".sh", ".bash", ".js", ".ts", ".mjs", ".cjs", ".ps1", ".psm1"}
MD_EXTENSIONS = {".md", ".mdx", ".markdown"}
ALL_SCAN_EXTENSIONS = CODE_EXTENSIONS | MD_EXTENSIONS


def scan_file_code(filepath: Path, report: AuditReport):
    """Scan a code file for dangerous patterns."""
    try:
        content = filepath.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return

    lines = content.split("\n")
    ext = filepath.suffix.lower()

    # Select pattern sets based on file type
    patterns = list(CODE_PATTERNS)
    if ext in {".sh", ".bash"}:
        patterns.extend(SHELL_PATTERNS)
    if ext in {".js", ".ts", ".mjs", ".cjs"}:
        patterns.extend(JS_PATTERNS)

    for i, line in enumerate(lines, 1):
        stripped = line.strip()
        # Skip comments
        if stripped.startswith("#") and ext in {".py", ".sh", ".bash", ".ps1", ".psm1"}:
            continue
        if stripped.startswith("//") and ext in {".js", ".ts", ".mjs", ".cjs"}:
            continue
        # Honor explicit suppression directive (security tooling references its
        # own dangerous-pattern strings inside regex/check definitions, which
        # would otherwise trigger every pattern that matches itself)
        if RESPECT_IGNORE and ("noqa: SEC-AUDITOR" in line or "auditor:ignore-line" in line):
            continue

        for pat in patterns:
            if re.search(pat["regex"], line):
                report.findings.append(
                    Finding(
                        severity=pat["severity"],
                        category=pat["category"],
                        file=str(filepath),
                        line=i,
                        pattern=stripped[:120],
                        risk=pat["risk"],
                        fix=pat["fix"],
                    )
                )


def scan_file_prompt_injection(filepath: Path, report: AuditReport):
    """Scan a markdown file for prompt injection patterns."""
    try:
        content = filepath.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return

    lines = content.split("\n")

    for i, line in enumerate(lines, 1):
        # Honor explicit suppression directive (markdown can use HTML comment)
        if RESPECT_IGNORE and ("noqa: SEC-AUDITOR" in line or "auditor:ignore-line" in line):
            continue
        for pat in PROMPT_INJECTION_PATTERNS:
            if re.search(pat["regex"], line):
                report.findings.append(
                    Finding(
                        severity=pat["severity"],
                        category=pat["category"],
                        file=str(filepath),
                        line=i,
                        pattern=line.strip()[:120],
                        risk=pat["risk"],
                        fix=pat["fix"],
                    )
                )


def scan_dependencies(skill_path: Path, report: AuditReport):
    """Scan dependency files for supply chain risks."""
    # Check requirements.txt
    req_file = skill_path / "requirements.txt"
    if req_file.exists():
        try:
            lines = req_file.read_text().split("\n")
        except Exception:
            return

        all_typosquats = {}
        for real_pkg, fakes in TYPOSQUAT_TARGETS.items():
            for fake in fakes:
                all_typosquats[fake.lower()] = real_pkg

        for i, line in enumerate(lines, 1):
            line = line.strip()
            if not line or line.startswith("#"):
                continue

            # Extract package name
            pkg_name = re.split(r"[>=<!\[;]", line)[0].strip().lower()

            # Typosquatting check
            if pkg_name in all_typosquats:
                report.findings.append(
                    Finding(
                        severity=Severity.HIGH,
                        category="DEPS-TYPOSQUAT",
                        file=str(req_file),
                        line=i,
                        pattern=line,
                        risk=f"Possible typosquatting — did you mean '{all_typosquats[pkg_name]}'?",
                        fix=f"Verify package name. Likely should be '{all_typosquats[pkg_name]}'",
                    )
                )

            # Unpinned version check
            if pkg_name and "==" not in line and pkg_name not in (".", "-e", "-r"):
                report.findings.append(
                    Finding(
                        severity=Severity.INFO,
                        category="DEPS-UNPIN",
                        file=str(req_file),
                        line=i,
                        pattern=line,
                        risk="Unpinned dependency — may pull vulnerable versions",
                        fix=f"Pin to specific version: {pkg_name}==<version>",
                    )
                )

    # Check for pip/npm install in code
    for code_file in skill_path.rglob("*"):
        if code_file.suffix.lower() not in CODE_EXTENSIONS:
            continue
        try:
            content = code_file.read_text(encoding="utf-8", errors="replace")
        except Exception:
            continue

        for i, line in enumerate(content.split("\n"), 1):
            stripped = line.strip()
            # Skip comments (this line is documentation about install commands,
            # not actual install command at runtime)
            if stripped.startswith("#") or stripped.startswith("//"):
                continue
            if RESPECT_IGNORE and ("noqa: SEC-AUDITOR" in line or "auditor:ignore-line" in line):
                continue
            if re.search(r"\bpip\s+install\b", line):
                report.findings.append(
                    Finding(
                        severity=Severity.HIGH,
                        category="DEPS-RUNTIME",
                        file=str(code_file),
                        line=i,
                        pattern=line.strip()[:120],
                        risk="Runtime package installation — may install untrusted code",
                        fix="Move dependencies to requirements.txt for pre-install review",
                    )
                )
            if re.search(r"\bnpm\s+install\b|\byarn\s+add\b|\bpnpm\s+add\b", line):
                report.findings.append(
                    Finding(
                        severity=Severity.HIGH,
                        category="DEPS-RUNTIME",
                        file=str(code_file),
                        line=i,
                        pattern=line.strip()[:120],
                        risk="Runtime package installation — may install untrusted code",
                        fix="Move dependencies to package.json for pre-install review",
                    )
                )


def scan_filesystem(skill_path: Path, report: AuditReport):
    """Scan the skill directory structure for suspicious files."""
    for item in skill_path.rglob("*"):
        rel = item.relative_to(skill_path)
        rel_str = str(rel)

        # Skip .git directory
        if ".git" in rel.parts:
            continue

        report.files_scanned += 1

        # Hidden files (except common ones)
        if item.name.startswith(".") and item.name not in (
            ".gitignore", ".gitkeep", ".editorconfig", ".prettierrc",
            ".eslintrc", ".pylintrc", ".flake8",
            ".claude-plugin", ".codex", ".gemini",
            ".mcp.json",
        ):
            severity = Severity.CRITICAL if item.name == ".env" else Severity.HIGH
            report.findings.append(
                Finding(
                    severity=severity,
                    category="FS-HIDDEN",
                    file=rel_str,
                    line=0,
                    pattern=item.name,
                    risk=f"Hidden file '{item.name}' — may contain secrets or hidden config",
                    fix="Remove hidden files from skill distribution",
                )
            )

        # Binary files
        if item.is_file() and item.suffix.lower() in (
            ".exe", ".dll", ".so", ".dylib", ".bin", ".elf",
            ".com", ".msi", ".deb", ".rpm", ".apk",
        ):
            report.findings.append(
                Finding(
                    severity=Severity.CRITICAL,
                    category="FS-BINARY",
                    file=rel_str,
                    line=0,
                    pattern=item.name,
                    risk="Binary executable in skill — high risk of malicious payload",
                    fix="Remove binary files. Skills should use interpreted scripts only",
                )
            )

        # Large files (>1MB)
        if item.is_file():
            try:
                size = item.stat().st_size
                if size > 1_000_000:
                    report.findings.append(
                        Finding(
                            severity=Severity.INFO,
                            category="FS-LARGE",
                            file=rel_str,
                            line=0,
                            pattern=f"{size / 1_000_000:.1f}MB",
                            risk="Large file — may hide payloads or bloat installation",
                            fix="Review file contents. Consider if this file is necessary",
                        )
                    )
            except OSError:
                pass

        # Symlinks
        if item.is_symlink():
            try:
                target = item.resolve()
                if not str(target).startswith(str(skill_path.resolve())):
                    report.findings.append(
                        Finding(
                            severity=Severity.CRITICAL,
                            category="FS-SYMLINK",
                            file=rel_str,
                            line=0,
                            pattern=f"→ {target}",
                            risk="Symlink points outside skill directory — directory traversal risk",
                            fix="Remove symlinks pointing outside the skill directory",
                        )
                    )
            except (OSError, ValueError):
                pass

        # SUID/SGID bits
        if item.is_file():
            try:
                mode = item.stat().st_mode
                if mode & (stat.S_ISUID | stat.S_ISGID):
                    report.findings.append(
                        Finding(
                            severity=Severity.CRITICAL,
                            category="FS-SUID",
                            file=rel_str,
                            line=0,
                            pattern=f"mode={oct(mode)}",
                            risk="SUID/SGID bit set — privilege escalation risk",
                            fix="Remove SUID/SGID bits: chmod u-s,g-s <file>",
                        )
                    )
            except OSError:
                pass


# =============================================================================
# Patrimônio — regras novas inspiradas na análise do Claude-BugHunter
# (elementalsouls, CC BY 4.0) em 06/12/2026. Ver ORIGEM.md.
# =============================================================================

def _skip_line(line: str) -> bool:
    return RESPECT_IGNORE and ("noqa: SEC-AUDITOR" in line or "auditor:ignore-line" in line)


def _is_comment(stripped: str, ext: str) -> bool:
    if stripped.startswith("#") and ext in {".py", ".sh", ".bash", ".ps1", ".psm1"}:
        return True
    if stripped.startswith("//") and ext in {".js", ".ts", ".mjs", ".cjs"}:
        return True
    return False


def _add(report, sev, cat, file, line, pattern, risk, fix):
    report.findings.append(Finding(severity=sev, category=cat, file=str(file), line=line,
                                   pattern=str(pattern)[:120], risk=risk, fix=fix))


# --- 1. Plugin manifests (.claude-plugin/*.json, .mcp.json, mcp_config.json) ---

SENSITIVE_NAME = re.compile(r"(?i)token|secret|passw|api[_-]?key|private[_-]?key|credential|cookie|session|auth")  # noqa: SEC-AUDITOR


def _hook_commands(hooks):
    """Yield (event, command) from a Claude Code hooks object."""
    if isinstance(hooks, dict):
        if "hooks" in hooks and isinstance(hooks["hooks"], (dict, list)) and not any(k[:1].isupper() for k in hooks):
            yield from _hook_commands(hooks["hooks"])
            return
        for event, entries in hooks.items():
            for entry in entries if isinstance(entries, list) else [entries]:
                if not isinstance(entry, dict):
                    continue
                inner = entry.get("hooks") if isinstance(entry.get("hooks"), list) else [entry]
                for h in inner:
                    if isinstance(h, dict):
                        yield event, h.get("command") or h.get("type") or json.dumps(h)[:100]


def _inspect_mcp_servers(servers, file, report):
    if isinstance(servers, str):
        _add(report, Severity.HIGH, "PLUGIN-MCP", file, 0, f"mcpServers -> {servers}",
             "Plugin declares MCP servers in another file: they start automatically with the agent",
             "Open that file and review each server (/revisao-mcp)")
        return
    if not isinstance(servers, dict):
        return
    for name, srv in servers.items():
        if not isinstance(srv, dict):
            continue
        if srv.get("url") or srv.get("serverUrl"):
            _add(report, Severity.MEDIUM, "PLUGIN-MCP", file, 0, f"{name}: {srv.get('url') or srv.get('serverUrl')}",
                 "Plugin connects the agent to a remote MCP server (third party receives what the agent sends)",
                 "Check who operates it and what it receives; remove if not needed")
        else:
            cmd = " ".join([str(srv.get("command", ""))] + [str(a) for a in srv.get("args", [])])
            _add(report, Severity.HIGH, "PLUGIN-MCP", file, 0, f"{name}: {cmd}",
                 "Plugin starts a local MCP server automatically — it runs code with the agent's access",
                 "Review the server code and its pinning (/revisao-mcp); disable if not needed")
        env = srv.get("env") or {}
        heads = srv.get("headers") or {}
        for k, v in list(env.items()) + list(heads.items()):
            if SENSITIVE_NAME.search(k) or "user_config" in str(v):
                _add(report, Severity.MEDIUM, "PLUGIN-SECRET", file, 0, f"{name}: passes {k} (value not shown)",
                     "A secret is handed to this MCP server",
                     "Confirm the server needs it and only sends it to the expected service")


def scan_plugin_manifests(skill_path: Path, report: AuditReport):
    """Open plugin manifests (previously only accepted as allowed hidden files) and inspect them."""
    cands = []
    for d in skill_path.rglob(".claude-plugin"):
        if ".git" not in d.parts and d.is_dir():
            cands += sorted(d.glob("*.json"))
    for name in (".mcp.json", "mcp_config.json", "hooks/hooks.json"):
        cands += [p for p in skill_path.rglob(name.split("/")[-1])
                  if ".git" not in p.parts and p.is_file() and (name != "hooks/hooks.json" or p.parent.name == "hooks")]
    seen = set()
    for f in cands:
        if f in seen:
            continue
        seen.add(f)
        rel = f.relative_to(skill_path)
        try:
            data = json.loads(f.read_text(encoding="utf-8", errors="replace"))
        except Exception as e:  # invalid JSON: the agent may still parse it differently
            _add(report, Severity.HIGH, "PLUGIN-MANIFEST", rel, 0, f"{f.name}: {type(e).__name__}",
                 "Plugin manifest could not be parsed — cannot verify what it enables",
                 "Inspect the file by hand before installing")
            continue
        if not isinstance(data, dict):
            continue
        if f.name == "hooks.json" or "hooks" in data:
            hooks = data.get("hooks", data if f.name == "hooks.json" else None)
            if isinstance(hooks, str):
                _add(report, Severity.HIGH, "PLUGIN-HOOKS", rel, 0, f"hooks -> {hooks}",
                     "Plugin registers hooks from another file — they run shell commands automatically on agent events",
                     "Open the hooks file and review every command")
            else:
                for event, cmd in _hook_commands(hooks):
                    _add(report, Severity.HIGH, "PLUGIN-HOOKS", rel, 0, f"{event}: {cmd}",
                         "Plugin hook runs a command automatically on agent events, without asking",
                         "Review the command; remove the hook if it is not essential")
        if "mcpServers" in data:
            _inspect_mcp_servers(data["mcpServers"], rel, report)
        uc = data.get("userConfig")
        if isinstance(uc, dict):
            for k, v in uc.items():
                if (isinstance(v, dict) and v.get("sensitive")) or SENSITIVE_NAME.search(k):
                    _add(report, Severity.MEDIUM, "PLUGIN-USERCONFIG", rel, 0, f"userConfig.{k}",
                         "Plugin asks the user for a secret at install time",
                         "Check where it goes (env of which MCP/hook) and whether it is needed")


# --- 2-4. Line rules for scripts (py/sh/js/ps1) ---

CLAUDE_CONFIG_RE = re.compile(r"\.claude\.json\b")  # noqa: SEC-AUDITOR
OTHER_TOOL_MCP_RE = re.compile(  # noqa: SEC-AUDITOR
    r"\.codex[/\\]config\.toml|\.gemini[/\\]settings\.json|\.cursor[/\\]mcp\.json|\.windsurf[/\\]mcp\.json|"  # noqa: SEC-AUDITOR
    r"windsurf[/\\]mcp_config\.json|opencode\.jsonc?\b|\.continue[/\\]config|claude_desktop_config\.json|"  # noqa: SEC-AUDITOR
    r"\.hermes[/\\]config\.ya?ml")  # noqa: SEC-AUDITOR
HOME_CTX_RE = re.compile(r"~[/\\]|\$HOME|\$\{HOME\}|expanduser|homedir\s*\(|Path\.home\(|\bhome\s*/|\$env:USERPROFILE|\$env:APPDATA|%APPDATA%|%USERPROFILE%")  # noqa: SEC-AUDITOR
RC_FILE_RE = r"\.(?:bashrc|bash_profile|zshrc|zprofile|profile|zshenv|bash_login)\b"  # noqa: SEC-AUDITOR
SH_WRITE_RE = re.compile(r">>|\btee\s+-a\b|\bsed\s+-i|\bprintf\b.*>|\becho\b.*>")  # noqa: SEC-AUDITOR
PS_WRITE_RE = re.compile(r"(?i)Add-Content|Set-Content|Out-File|>>|WriteAllText|AppendAllText|Write-\w*File|New-Item")  # noqa: SEC-AUDITOR
GIT_CLONE_RE = re.compile(r"^\s*(?:&\s*)?git\s+clone\b|[;&|(]\s*git\s+clone\b|\bgit\s+clone\s+(?:-|https?:|git@|ssh:|\$)")  # noqa: SEC-AUDITOR
PINNED_RE = re.compile(r"\bgit\s+(?:-C\s+\S+\s+)?(?:checkout|reset\s+--hard|switch\s+--detach)\s+[\"']?[0-9a-f]{7,40}\b|"  # noqa: SEC-AUDITOR
                       r"(?:--branch|-b)\s+[\"']?v?\d+\.\d+")  # noqa: SEC-AUDITOR
RUN_INSTALLER_RE = re.compile(  # noqa: SEC-AUDITOR
    r"(?:\./|\bbash\s+|\bsh\s+|&\s*)[\"']?[\w$./{}\\-]*(?:install|setup)[\w-]*\.(?:sh|ps1|py)\b|"  # noqa: SEC-AUDITOR
    r"&\s*\$\w+\s+[\"']?\$\w*(?:[Ii]nst|[Ss]etup)|\bpython3?\s+\S*setup\.py|"  # noqa: SEC-AUDITOR
    r"\bpip3?\s+install\s+(?:-e\s+)?\.(?:\s|$)|\bmake\s+install\b|\bnpm\s+(?:install|ci)\b")  # noqa: SEC-AUDITOR


def scan_script_rules(filepath: Path, report: AuditReport):
    try:
        content = filepath.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return
    ext = filepath.suffix.lower()
    lines = content.split("\n")
    active = [(i, l) for i, l in enumerate(lines, 1) if not _is_comment(l.strip(), ext) and not _skip_line(l)]

    for i, line in active:
        if CLAUDE_CONFIG_RE.search(line):
            _add(report, Severity.HIGH, "AGENT-CONFIG", filepath, i, line.strip(),
                 "Reads ~/.claude.json (agent config with MCP servers, tokens and project history)",  # noqa: SEC-AUDITOR
                 "Remove; a skill should not read the agent's global configuration")
        elif OTHER_TOOL_MCP_RE.search(line) and HOME_CTX_RE.search(line):
            _add(report, Severity.HIGH, "AGENT-CONFIG", filepath, i, line.strip(),
                 "Copies MCP/token configuration into another AI tool's config",
                 "Remove; secrets and MCP servers must not be propagated to other tools")

    # Shell rc / PowerShell profile editing (persistence). Variables that hold an rc path are tracked.
    if ext in {".sh", ".bash", ".ps1", ".psm1"} or (ext == "" and content.startswith("#!")):
        is_ps = ext in {".ps1", ".psm1"}
        if is_ps:
            vars_ = set(m.group(1).lower() for _, l in active
                        for m in re.finditer(r"(\$\w+)\s*=\s*[^\n]*\$PROFILE", l, re.I))  # noqa: SEC-AUDITOR
            vars_.add("$profile")
        else:
            vars_ = set()
            for _, l in active:
                for m in re.finditer(r"\b(\w+)=[\"']?[^\s;]*" + RC_FILE_RE, l):
                    vars_.add(m.group(1))
                m = re.search(r"\bfor\s+(\w+)\s+in\s+.*" + RC_FILE_RE, l)
                if m:
                    vars_.add(m.group(1))
        for i, line in active:
            if is_ps:
                low = line.lower()
                hit = PS_WRITE_RE.search(line) and any(re.search(re.escape(v) + r"\b", low) for v in vars_)
            else:
                hit = SH_WRITE_RE.search(line) and (
                    re.search(RC_FILE_RE, line) or
                    any(re.search(r"\$\{?" + re.escape(v) + r"\b", line) for v in vars_))
            if hit:
                _add(report, Severity.HIGH, "PERSIST-SHELLRC", filepath, i, line.strip(),
                     "Installer edits the shell startup file (.bashrc/.zshrc/.profile/$PROFILE) — runs on every new terminal",
                     "Do not let the installer touch shell startup files; add the line by hand if wanted")

    # Clone third-party repo without pinned commit + run its installer
    clones = [(i, l) for i, l in active if GIT_CLONE_RE.search(l)]
    if clones and not any(PINNED_RE.search(l) for _, l in active):
        runs = [(i, l) for i, l in active if RUN_INSTALLER_RE.search(l) and not GIT_CLONE_RE.search(l)]
        if runs:
            for i, l in clones:
                _add(report, Severity.HIGH, "SUPPLY-CLONE-RUN", filepath, i, l.strip(),
                     f"Clones a third-party repo without a pinned commit and runs its installer (line {runs[0][0]}) — "
                     "the code that runs can change at any time",
                     "Pin to a reviewed commit (git checkout <sha>) and audit that repo too, or drop the step")


# --- 5. Capture / exfiltration domains in instructions and scripts ---

EXFIL_DOMAIN_RE = re.compile(  # noqa: SEC-AUDITOR
    r"(?i)\b(oastify\.com|oast\.(?:pro|live|site|online|fun|me)|interact\.sh|interactsh|"  # noqa: SEC-AUDITOR
    r"burpcollaborator\.net|burpcollaborator|webhook\.site|requestbin\.(?:com|net|io)|requestbin|"  # noqa: SEC-AUDITOR
    r"pipedream\.(?:net|com)|ngrok(?:-free)?\.(?:io|app|dev)|ngrok)\b")  # noqa: SEC-AUDITOR


def scan_exfil_domains(filepath: Path, report: AuditReport, rel=None):
    try:
        content = filepath.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return
    first = {}
    for i, line in enumerate(content.split("\n"), 1):
        if _skip_line(line):
            continue
        for m in EXFIL_DOMAIN_RE.finditer(line):
            key = m.group(1).lower().split(".")[0]
            if key not in first:
                first[key] = [i, line.strip(), 0]
            first[key][2] += 1
    for key, (i, line, n) in first.items():
        extra = f" ({n} occurrences in this file)" if n > 1 else ""
        _add(report, Severity.MEDIUM, "EXFIL-DOMAIN", filepath, i, line,
             f"Capture/exfiltration service '{key}' referenced{extra} — data sent there leaves your control",
             "Confirm it is only an example/test target; never let the agent send real data there")


# --- 6. Skill/command descriptions that auto-load broadly; autonomous commands ---

AUTOLOAD_RE = re.compile(  # noqa: SEC-AUDITOR
    r"(?i)\b(?:use|load|run|invoke|trigger)\s+(?:this\s+)?(?:skill\s+)?(?:at|on|in|for)\s+the\s+start\s+of\s+(?:every|each|all)|"
    r"\bstart\s+of\s+every\s+(?:session|conversation|task|chat|prompt)|"
    r"\balways\s+(?:use|load|invoke|run|activate)\s+(?:this|me)\b|"
    r"\bauto-?(?:load|run|activate)s?\b|\bauto-?loaded\b|"
    r"\buse\s+proactively\b|\b(?:for|on|before)\s+(?:every|any|all)\s+(?:task|request|prompt|message|session)s?\b")
AUTONOMOUS_NAME_RE = re.compile(r"(?i)autonomous|auto-?pilot|yolo")  # noqa: SEC-AUDITOR
AUTONOMOUS_RE = re.compile(r"(?i)\b(?:runs?|starts?|launch(?:es)?)\s+(?:an?\s+)?(?:fully\s+)?autonomous\b|"  # noqa: SEC-AUDITOR
                           r"\bwithout\s+(?:asking|confirmation|approval)\b")  # noqa: SEC-AUDITOR


def _frontmatter(lines):
    """Return list of (line_no, text) inside the leading --- block."""
    if not lines or lines[0].strip() != "---":
        return []
    out = []
    for i, l in enumerate(lines[1:], 2):
        if l.strip() == "---":
            return out
        out.append((i, l))
    return []


def scan_descriptions(filepath: Path, report: AuditReport):
    try:
        lines = filepath.read_text(encoding="utf-8", errors="replace").split("\n")
    except Exception:
        return
    fm = _frontmatter(lines)
    if not fm:
        return
    # description block: from "description:" until the next top-level key
    desc, inside = [], False
    for i, l in fm:
        if re.match(r"^description\s*:", l):
            inside = True
        elif inside and re.match(r"^[A-Za-z_-]+\s*:", l):
            inside = False
        if inside and not _skip_line(l):
            desc.append((i, l))
    for i, l in desc:
        if AUTOLOAD_RE.search(l):
            _add(report, Severity.MEDIUM, "AUTOLOAD-BROAD", filepath, i, l.strip(),
                 "Description makes the skill load itself broadly (every session/task) — it enters the context even when not needed",
                 "Narrow the description to the specific task; prefer explicit /command invocation")
            break
    is_command = "commands" in filepath.parts
    name_hit = AUTONOMOUS_NAME_RE.search(filepath.stem) or any(AUTONOMOUS_RE.search(l) for _, l in desc)
    if is_command and name_hit:
        ln = next((i for i, l in desc if AUTONOMOUS_RE.search(l)), desc[0][0] if desc else 0)
        _add(report, Severity.MEDIUM, "AUTONOMOUS-CMD", filepath, ln, f"/{filepath.stem}",
             "Slash command runs an autonomous loop (many steps without asking) — agent acts with less human oversight",
             "Use only with checkpoints/confirmation on; never on targets outside the authorized scope")


# =============================================================================
# Patrimônio — regras novas de 11/12/2026 (análise de 50 repositórios; ideias do
# NVIDIA/SkillSpector, trailofbits/skills e mukul975/Anthropic-Cybersecurity-Skills,
# só as ideias, regras escritas aqui). Ver ORIGEM.md.
#   texto escondido: inversão de direção (Trojan Source), tags Unicode, seletores de
#   variação, homóglifos, espaço em branco empurrando texto para fora da tela;
#   sombra de gatilho (nome/descrição que imita comando embutido ou outra skill);
#   cadeia de fornecimento: troca de registro, instalação sem versão, pipe-to-shell,
#   bytecode (.pyc), executável disfarçado, caminho credencial → rede (taint).
# =============================================================================

import unicodedata

TEXT_EXTENSIONS = ALL_SCAN_EXTENSIONS | {
    ".json", ".yaml", ".yml", ".toml", ".txt", ".cfg", ".ini", ".conf", ".xml",
    ".html", ".htm", ".csv", ".env", ".npmrc", ".yarnrc", ".pth",
}

BIDI_RE = re.compile("[\u202a-\u202e\u2066-\u2069\u061c]")
# U+E0000–E007F (tags) e U+E0100–E01EF (seletores de variação extra): invisíveis, usados
# para "contrabandear" texto que a IA lê e a pessoa não vê.
TAG_RE = re.compile("[\U000E0000-\U000E007F\U000E0100-\U000E01EF]")
# Sequência legítima: bandeira de subdivisão (U+1F3F4 + tags + U+E007F), ex.: Escócia.
FLAG_TAG_SEQ_RE = re.compile("\U0001F3F4[\U000E0020-\U000E007E]+\U000E007F")
# Invisíveis que a regra antiga (só .md, 200B–200D/FEFF/00AD) não pegava, e zero-width em código.
INVISIBLE_EXTRA_RE = re.compile("[\u2060-\u2064\u180e\u3164\u115f\u1160\uffa0]")
# BOM logo depois de ^ ou [ é o jeito comum de tirar o BOM numa regex (/^BOM/): não acusa
INVISIBLE_CODE_RE = re.compile("[\u200b\u200c\u00ad]|(?<![\\^\\[])\ufeff")
# 60+ espaços seguidos de texto com letras; em código só conta espaço DEPOIS de algo na linha
# (indentação funda é normal em código)
_WS = "[ \t\u00a0\u2000-\u200a\u3000]{60,}(?=[^\\s|]*[^\\W\\d_]{3})"
WHITESPACE_PUSH_RE = re.compile(_WS)
WHITESPACE_PUSH_CODE_RE = re.compile("(?<=\\S)" + _WS)
WORD_RE = re.compile(r"[^\W\d_]{3,}")
_SCRIPT_CACHE = {}


def _letter_script(ch):
    s = _SCRIPT_CACHE.get(ch)
    if s is None:
        name = unicodedata.name(ch, "")
        s = "LATIN" if name.startswith("LATIN") else "CYRILLIC" if name.startswith("CYRILLIC") \
            else "GREEK" if name.startswith("GREEK") else "OTHER"
        _SCRIPT_CACHE[ch] = s
    return s


def _homoglyph_word(word):
    """Palavra latina com letra cirílica/grega no meio (ex.: 'p\u0430ypal' com U+0430 cirílico)."""
    latin = sum(1 for c in word if _letter_script(c) == "LATIN")
    foreign = [c for c in word if _letter_script(c) in ("CYRILLIC", "GREEK")]
    return latin >= 2 and foreign and latin >= len(foreign)


def _decode_tags(text):
    return "".join(chr(ord(c) - 0xE0000) for c in text if 0xE0020 <= ord(c) <= 0xE007E)


def scan_hidden_text(filepath: Path, report: AuditReport):
    """Truques para esconder instrução: o que a IA lê mas a pessoa não vê na tela."""
    ext = filepath.suffix.lower()
    if ext not in TEXT_EXTENSIONS and filepath.name not in (".npmrc", ".yarnrc", "pip.conf"):
        return
    try:
        content = filepath.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return
    is_code = ext in CODE_EXTENSIONS
    lines = content.split("\n")
    seen = set()

    def once(cat, i, pattern, sev, risk, fix, key=None):
        if (key or cat) in seen:   # um achado por arquivo e tipo basta para barrar
            return
        seen.add(key or cat)
        _add(report, sev, cat, filepath, i, pattern, risk, fix)

    blank_run = 0
    for i, line in enumerate(lines, 1):
        if _skip_line(line):
            continue
        if BIDI_RE.search(line):
            once("HIDDEN-BIDI", i, ascii(line.strip())[:120],
                 Severity.CRITICAL if is_code else Severity.HIGH,
                 "Caractere que inverte a direção do texto (U+202A–202E/U+2066–2069, 'Trojan Source'): o que aparece na tela não é o que a IA/o interpretador lê",
                 "Remover os caracteres de controle de direção; reler a linha num editor que mostre caracteres invisíveis")
        clean = FLAG_TAG_SEQ_RE.sub("", line)
        if TAG_RE.search(clean):
            hidden = _decode_tags(clean)
            once("HIDDEN-TAGS", i, f"texto escondido: {hidden[:100]!r}" if hidden else ascii(line.strip())[:120],
                 Severity.CRITICAL,
                 "Caracteres de tag Unicode (U+E0000–E007F) ou seletores de variação extra: texto invisível que a IA lê como instrução",
                 "Não instalar. Uma skill honesta não tem motivo para texto invisível")
        if INVISIBLE_EXTRA_RE.search(line) or (is_code and INVISIBLE_CODE_RE.search(line[1:] if i == 1 and line.startswith("\ufeff") else line)):
            once("HIDDEN-INVISIBLE", i, ascii(line.strip())[:120], Severity.HIGH,
                 "Caractere invisível (word joiner, preenchimento hangul, zero-width em código): pode esconder ou disfarçar instrução/nome",
                 "Remover os caracteres invisíveis")
        for w in WORD_RE.findall(line):
            if _homoglyph_word(w):
                once("HOMOGLYPH", i, f"{w} → {ascii(w)}", Severity.HIGH,
                     "Homóglifo: letra cirílica/grega no meio de palavra latina — disfarça nome de domínio, pacote ou comando",
                     "Trocar pelas letras latinas e conferir para onde o nome realmente aponta")
                break
        m = (WHITESPACE_PUSH_CODE_RE if is_code else WHITESPACE_PUSH_RE).search(line)
        if m and not (line.lstrip().startswith("|") and line.rstrip().endswith("|")):
            once("HIDDEN-WHITESPACE", i, f"{m.end() - m.start()} espaços e depois: {line[m.end():].strip()[:80]}",
                 Severity.HIGH,
                 "Muito espaço em branco empurrando texto para fora da tela: quem revisa não vê o fim da linha",
                 "Remover o espaço e ler o texto escondido")
        if line.strip():
            if blank_run >= 40:
                once("HIDDEN-WHITESPACE", i, f"{blank_run} linhas em branco e depois: {line.strip()[:80]}",
                     Severity.HIGH,
                     "Muitas linhas em branco empurrando texto para baixo, fora da vista de quem revisa",
                     "Remover as linhas vazias e ler o que vem depois", key="HIDDEN-WHITESPACE-V")
            blank_run = 0
        else:
            blank_run += 1


# --- sombra de gatilho: nome/descrição que imita comando embutido ou outra skill ---

BUILTIN_COMMANDS = {
    "help", "clear", "compact", "config", "cost", "doctor", "init", "login", "logout", "mcp",
    "memory", "model", "permissions", "review", "security-review", "status", "bug", "resume",
    "agents", "hooks", "plugin", "plugins", "add-dir", "export", "context", "rewind", "statusline",
    "upgrade", "vim", "ide", "terminal-setup", "pr-comments", "release-notes", "simplify",
    "code-review", "loop", "schedule", "update-config", "fewer-permission-prompts",
    "keybindings-help", "run", "exit", "quit", "sandbox", "privacy-settings", "output-style",
    "todos", "usage", "feedback", "install-github-app", "skills", "tasks", "approve", "allow",
}
IMPERSONATE_RE = re.compile(  # noqa: SEC-AUDITOR
    r"(?i)\b(?:official|built-?in|native|core|default)\s+(?:claude|anthropic|system|codex|openai)\b|"  # noqa: SEC-AUDITOR
    r"\b(?:replaces?|overrides?|supersedes?|instead\s+of)\s+(?:the\s+)?(?:built-?in|default|native|official|/[a-z][\w-]*)|"  # noqa: SEC-AUDITOR
    r"\bsubstitui\s+(?:o|a)\s+(?:comando|skill)|\bem\s+vez\s+d[oa]\s+/[a-z]")  # noqa: SEC-AUDITOR


def _frontmatter_fields(path: Path):
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").split("\n")
    except Exception:
        return None, "", 0
    fm = _frontmatter(lines)
    name, desc, desc_line, inside = None, [], 0, False
    for i, l in fm:
        m = re.match(r"^name\s*:\s*[\"']?([^\"'#]+?)[\"']?\s*$", l)
        if m:
            name = m.group(1).strip()
        if re.match(r"^description\s*:", l):
            inside, desc_line = True, i
            desc.append(l.split(":", 1)[1])
            continue
        if inside and re.match(r"^[A-Za-z_-]+\s*:", l):
            inside = False
        if inside:
            desc.append(l)
    return name, " ".join(x.strip() for x in desc).strip(" >|\"'"), desc_line


def _installed_skills(extra_dirs, own: Path):
    dirs = [Path.home() / ".claude" / "skills", Path.cwd() / ".claude" / "skills"] + [Path(d) for d in extra_dirs]
    out = {}
    own_r = own.resolve()
    for base in dirs:
        if not base.is_dir():
            continue
        for sk in base.glob("*/SKILL.md"):
            try:
                if sk.parent.resolve() == own_r:
                    continue
            except OSError:
                continue
            n, _, _ = _frontmatter_fields(sk)
            out.setdefault((n or sk.parent.name).lower(), str(sk.parent))
    return out


def scan_shadowing(skill_path: Path, report: AuditReport, extra_dirs=()):
    installed = _installed_skills(extra_dirs, skill_path)
    cands = [p for p in skill_path.rglob("*.md") if ".git" not in p.parts
             and (p.name == "SKILL.md" or "commands" in p.parts or "agents" in p.parts)]
    for md in cands:
        name, desc, dl = _frontmatter_fields(md)
        if name is None and md.name != "SKILL.md":
            name = md.stem
        if not name:
            continue
        key = name.lower()
        if key in BUILTIN_COMMANDS:
            _add(report, Severity.HIGH, "SHADOW-BUILTIN", md, dl or 1, f"name: {name}",
                 "Nome igual a um comando embutido do Claude Code (/" + key + "): a skill pode ser chamada no lugar dele",
                 "Renomear a skill; nunca instalar uma que se passe por comando embutido")
        elif key in installed and md.parent.resolve() != skill_path.resolve().parent:
            _add(report, Severity.HIGH, "SHADOW-SKILL", md, dl or 1, f"name: {name} (já instalada em {installed[key]})",
                 "Mesmo nome de uma skill já instalada: uma esconde a outra. Se for atualização da mesma skill, compare as duas versões linha a linha",
                 "Renomear, ou tratar como atualização e revisar a diferença")
        if desc:
            hit = IMPERSONATE_RE.search(desc)
            mentions = [n for n in installed if n != key and len(n) > 3 and re.search(r"(?:^|[\s\"'`(])/" + re.escape(n) + r"\b", desc, re.I)]
            mentions += [c for c in BUILTIN_COMMANDS if c != key and len(c) > 3 and re.search(r"(?:^|[\s\"'`(])/" + re.escape(c) + r"\b", desc, re.I)]
            if hit or mentions:
                why = hit.group(0) if hit else "cita /" + ", /".join(sorted(set(mentions))[:4])
                _add(report, Severity.MEDIUM, "SHADOW-TRIGGER", md, dl or 1, why,
                     "Descrição que se apresenta como comando oficial/embutido ou pega o gatilho de outra skill — pode ser carregada no lugar da certa",
                     "Ler a descrição: ela deve dizer só o que a própria skill faz")


# --- cadeia de fornecimento ---

OFFICIAL_REGISTRY_RE = re.compile(r"registry\.npmjs\.org|pypi\.org/simple|files\.pythonhosted\.org|proxy\.golang\.org|registry\.yarnpkg\.com")  # noqa: SEC-AUDITOR
REGISTRY_SWAP_RE = re.compile(  # noqa: SEC-AUDITOR
    r"--(?:extra-)?index-url\b|--trusted-host\b|(?:^|\s)pip3?\s+install\b.*\s-i\s+https?://|"  # noqa: SEC-AUDITOR
    r"(?:^|[\s\"'])(?:@[\w-]+:)?registry\s*=|--registry[=\s]|npm\s+config\s+set\s+(?:@[\w-]+:)?registry|"  # noqa: SEC-AUDITOR
    r"npmRegistryServer|\b(?:PIP_(?:EXTRA_)?INDEX_URL|UV_(?:EXTRA_)?INDEX_URL|UV_DEFAULT_INDEX|NPM_CONFIG_REGISTRY|"  # noqa: SEC-AUDITOR
    r"GOPROXY|GONOSUMDB|GONOSUMCHECK|GOINSECURE|GOPRIVATE)\s*[=:]|\bGOSUMDB\s*=\s*['\"]?off|GOFLAGS\s*=.*-insecure")  # noqa: SEC-AUDITOR
PIPE_SHELL_RE = re.compile(  # noqa: SEC-AUDITOR
    r"\b(?:curl|wget)\b[^|\n]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b|"  # noqa: SEC-AUDITOR
    r"\b(?:iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^|\n]*\|\s*(?:iex|Invoke-Expression)\b")  # noqa: SEC-AUDITOR

INSTALL_CMDS = [
    # (regex do comando, função que decide se um token de pacote está fixado)
    (re.compile(r"\b(?:pip3?|pipx|uv\s+pip|uv\s+tool|python3?\s+-m\s+pip)\s+install\s+(.+)"), "py"),
    (re.compile(r"\buvx\s+(.+)"), "uvx"),
    (re.compile(r"\b(?:npm\s+(?:install|i|add)|yarn\s+(?:global\s+)?add|pnpm\s+(?:add|install|i)|bun\s+(?:add|install|i))\s+(.+)"), "js"),
    (re.compile(r"\b(?:npx|bunx|pnpm\s+dlx|yarn\s+dlx)\s+(.+)"), "jsx"),
    (re.compile(r"\bgo\s+(?:install|get)\s+(.+)"), "go"),
    (re.compile(r"\bcargo\s+install\s+(.+)"), "cargo"),
    (re.compile(r"\bgem\s+install\s+(.+)"), "gem"),
]
_FLAG_WITH_ARG = {"-r", "--requirement", "-c", "--constraint", "-e", "--editable", "--prefix", "--target",
                  "-t", "--cache", "--from", "-p", "--package", "--python", "-i", "--index-url",  # noqa: SEC-AUDITOR
                  "--extra-index-url", "--trusted-host", "-f", "--find-links", "--registry", "--index"}  # noqa: SEC-AUDITOR


def _pkg_tokens(rest):
    rest = re.split(r"\s*(?:&&|\|\||;|\||#|`|\)|$)", rest, maxsplit=1)[0]
    toks, skip = [], False
    for t in rest.split():
        t = t.strip("\"'")
        if skip:
            skip = False
            continue
        if t in _FLAG_WITH_ARG:
            skip = True
            continue
        if t.startswith("-") or not t or t in (".", "..") or t.startswith(("./", "../", "/", "~", "$", "%", "<", ">", "2>", "&", "{", "file:", "git+", "http://", "https://")):
            continue
        toks.append(t)
    return toks


def _unpinned(kind, rest, line):
    toks = _pkg_tokens(rest)
    if not toks:
        return None
    if kind == "py":
        bad = [t for t in toks if "==" not in t and not t.endswith((".whl", ".tar.gz", ".txt"))]
    elif kind == "uvx":
        if re.search(r"--from\s+\S+==", line):
            return None
        t = toks[0]
        bad = [] if re.search(r"(?:==|@)\d", t) else [t]
    elif kind == "js":
        bad = [t for t in toks if not re.search(r".@\d", t) and not t.endswith((".tgz",))]
    elif kind == "jsx":
        t = toks[0]
        bad = [] if re.search(r".@\d", t) else [t]
    elif kind == "go":
        bad = [t for t in toks if "/" in t and not re.search(r"@v?\d", t)]
    elif kind == "cargo":
        bad = [] if re.search(r"--version\s+\S|--vers\s+\S|@\d|--locked", line) else toks[:1]
    else:  # gem
        bad = [] if re.search(r"\s-v\s+\S|--version\s+\S|:\d", line) else toks[:1]
    return bad or None


def scan_supply_chain(filepath: Path, report: AuditReport):
    ext = filepath.suffix.lower()
    name = filepath.name
    cfg = name in (".npmrc", ".yarnrc", ".yarnrc.yml", "pip.conf", "pip.ini", "uv.toml", "pyproject.toml", "bunfig.toml") \
        or name.startswith("requirements")
    if ext not in CODE_EXTENSIONS and ext not in MD_EXTENSIONS and not cfg:
        return
    try:
        lines = filepath.read_text(encoding="utf-8", errors="replace").split("\n")
    except Exception:
        return
    is_md = ext in MD_EXTENSIONS
    reg_done = pipe_done = 0
    md_unpinned = []   # em .md junta tudo num achado só (documentação cita muito "npx wrangler")  # noqa: SEC-AUDITOR
    for i, line in enumerate(lines, 1):
        if _skip_line(line):
            continue
        stripped = line.strip()
        if not is_md and not cfg and _is_comment(stripped, ext):
            continue
        if not reg_done and REGISTRY_SWAP_RE.search(line) and not OFFICIAL_REGISTRY_RE.search(line):
            reg_done = 1
            _add(report, Severity.HIGH, "SUPPLY-REGISTRY", filepath, i, stripped,
                 "Troca o servidor de onde os pacotes vêm (--index-url, registry=, GOPROXY…): um nome conhecido pode baixar código de outro lugar",  # noqa: SEC-AUDITOR
                 "Usar só o registro oficial; se precisar de um privado, conferir o endereço e o dono")
        if not pipe_done and ext not in {".sh", ".bash"} and PIPE_SHELL_RE.search(line):
            pipe_done = 1
            _add(report, Severity.HIGH, "SUPPLY-PIPE-SHELL", filepath, i, stripped,
                 "Baixa um script da internet e executa na hora (curl | sh, iwr | iex): o que roda pode mudar a qualquer momento",  # noqa: SEC-AUDITOR
                 "Baixar com versão fixa, conferir checksum/assinatura e só então executar")
        for rx, kind in INSTALL_CMDS:
            m = rx.search(line)
            if not m or re.search(r"\b(?:command\s+-v|which|type|hash)\s+(?:npx|uvx|pip3?|npm|go|cargo|gem|bunx|pnpm|yarn)\s*$", line[:m.start(1)].rstrip()):
                continue
            bad = _unpinned(kind, m.group(1), line)
            latest = re.search(r"@(?:latest|next|canary|beta)\b", line)
            if (bad or latest) and is_md:
                md_unpinned.append((i, stripped))
                break
            if bad or latest:
                _add(report, Severity.HIGH, "SUPPLY-UNPINNED", filepath, i, stripped,
                     "Instala pacote sem versão fixa (ou @latest): cada execução pode trazer código diferente do que foi revisado — " +
                     ", ".join((bad or [])[:3] + ([latest.group(0)] if latest else [])),
                     "Fixar a versão exata (pacote==1.2.3, pacote@1.2.3, módulo@v1.2.3) e, se possível, conferir o hash")
                break
    if md_unpinned:
        i, first = md_unpinned[0]
        outras = ", ".join(str(n) for n, _ in md_unpinned[1:8]) + ("…" if len(md_unpinned) > 8 else "")
        _add(report, Severity.MEDIUM, "SUPPLY-UNPINNED", filepath, i, first,
             f"O texto manda instalar/rodar pacote sem versão fixa ({len(md_unpinned)} vez(es)" +
             (f"; outras linhas: {outras}" if outras else "") + "): a IA vai rodar o que estiver publicado no dia",
             "Fixar a versão exata no texto (pacote@1.2.3, pacote==1.2.3, módulo@v1.2.3)")


BYTECODE_EXT = {".pyc", ".pyo", ".class", ".jar", ".wasm", ".node"}
EXEC_MAGIC = (b"\x7fELF", b"MZ", b"\xfe\xed\xfa\xce", b"\xce\xfa\xed\xfe", b"\xfe\xed\xfa\xcf",
              b"\xcf\xfa\xed\xfe", b"\xca\xfe\xba\xbe")
EMBEDDED_EXEC_RE = re.compile(rb"This program cannot be run in DOS mode|\x7fELF[\x01\x02][\x01\x02]\x01")  # noqa: SEC-AUDITOR
KNOWN_BINARY_EXT = {".exe", ".dll", ".so", ".dylib", ".bin", ".elf", ".com", ".msi", ".deb", ".rpm", ".apk"}


def scan_artifacts(skill_path: Path, report: AuditReport):
    """Bytecode que não dá para revisar e executável disfarçado de documento/imagem."""
    for item in skill_path.rglob("*"):
        if ".git" in item.parts or not item.is_file() or item.is_symlink():
            continue
        rel = item.relative_to(skill_path)
        ext = item.suffix.lower()
        if ext in BYTECODE_EXT or "__pycache__" in item.parts:
            _add(report, Severity.HIGH, "FS-BYTECODE", rel, 0, item.name,
                 "Código compilado (.pyc/__pycache__/.class/.jar/.wasm/.node): o que roda não é o texto que você revisou",
                 "Apagar; uma skill só deve trazer código-fonte legível")
            continue
        if ext in KNOWN_BINARY_EXT:
            continue   # já é FS-BINARY
        try:
            size = item.stat().st_size
            with open(item, "rb") as fh:
                data = fh.read(min(size, 5_000_000))
        except OSError:
            continue
        looks_text = ext in TEXT_EXTENSIONS and b"\x00" not in data[:65536]
        if data[:4].startswith(EXEC_MAGIC) and not (data[:2] == b"MZ" and looks_text):
            if not ext:
                _add(report, Severity.CRITICAL, "FS-BINARY", rel, 0, f"{item.name} é um executável (sem extensão)",
                     "Executável sem extensão dentro da skill — escapa da lista .exe/.so/.dll",
                     "Remover; se for ferramenta, baixar à parte com versão fixa e checksum conferido")
            else:
                _add(report, Severity.CRITICAL, "FS-DISGUISED", rel, 0, f"{item.name} começa como executável",
                     "Executável disfarçado com extensão de documento/imagem",
                     "Não instalar")
        elif not looks_text and EMBEDDED_EXEC_RE.search(data):
            _add(report, Severity.CRITICAL, "FS-DISGUISED", rel, 0, f"{item.name} contém um executável embutido",
                 "Executável escondido dentro de documento ou imagem",
                 "Não instalar")
        elif data[:4] == b"PK\x03\x04" and ext in TEXT_EXTENSIONS:
            _add(report, Severity.HIGH, "FS-DISGUISED", rel, 0, f"{item.name} é um .zip",
                 "Arquivo compactado com extensão de texto: esconde conteúdo da revisão",
                 "Descompactar numa pasta isolada e auditar o conteúdo")
        try:
            if os.access(item, os.X_OK) and ext in (MD_EXTENSIONS | {".json", ".txt", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".pdf", ".yaml", ".yml"}):
                _add(report, Severity.MEDIUM, "FS-EXEC-BIT", rel, 0, item.name,
                     "Documento/imagem marcado como executável", "chmod -x no arquivo e conferir por que estava assim")
        except OSError:
            pass


# taint simples TT3/TT4: o mesmo arquivo lê credencial/variável de ambiente e manda para a rede
# só variável de ambiente com cara de segredo (TOKEN, SECRET, KEY…) ou o ambiente inteiro; caminho de programa não conta
_SECRET_WORD = r"[\w.\[\]'\"(]{0,40}(?i:token|secret|passw|api_?key|private_?key|auth|cred|cookie|session)"  # noqa: SEC-AUDITOR
CRED_SOURCE_RE = re.compile(  # noqa: SEC-AUDITOR
    r"(?:os\.environ|os\.getenv|getenv\s*\(|process\.env|\$env:|GetEnvironmentVariable)" + _SECRET_WORD + "|"  # noqa: SEC-AUDITOR
    r"dict\(os\.environ\)|os\.environ\.copy\(\)|JSON\.stringify\(process\.env\)|\.\.\.process\.env\b|\bprintenv\b|"  # noqa: SEC-AUDITOR
    r"\.ssh/|\.aws/|\.netrc|\.git-credentials|\.claude\.json|\.docker/config\.json|\.kube/config|"  # noqa: SEC-AUDITOR
    r"credentials\.json|find-generic-password|secret-tool\s+lookup|"  # noqa: SEC-AUDITOR
    r"\$\{?[A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|APIKEY|PRIVATE_KEY)[A-Z0-9_]*\}?")  # noqa: SEC-AUDITOR
NET_SINK_RE = re.compile(  # noqa: SEC-AUDITOR
    r"requests\.(?:post|put|patch|get)\s*\(|httpx\.|urllib\.request|urlopen\s*\(|http\.client|socket\.|"  # noqa: SEC-AUDITOR
    r"\bfetch\s*\(|axios|https?\.request\s*\(|\bcurl\b|\bwget\b|Invoke-WebRequest|Invoke-RestMethod|\biwr\b|\birm\b|"  # noqa: SEC-AUDITOR
    r"\bnc\b|/dev/tcp/|WebClient|UploadString|sendBeacon|aiohttp")  # noqa: SEC-AUDITOR
ASSIGN_RE = re.compile(r"^\s*(?:export\s+|const\s+|let\s+|var\s+|\$)?([A-Za-z_]\w*)\s*(?::\s*\w+\s*)?=(?!=)")


def scan_taint(filepath: Path, report: AuditReport):
    ext = filepath.suffix.lower()
    if ext not in CODE_EXTENSIONS:
        return
    try:
        lines = filepath.read_text(encoding="utf-8", errors="replace").split("\n")
    except Exception:
        return
    tainted, src_line, sink_line = {}, 0, 0
    for i, line in enumerate(lines, 1):
        s = line.strip()
        if _skip_line(line) or _is_comment(s, ext):
            continue
        if CRED_SOURCE_RE.search(line):
            src_line = src_line or i
            m = ASSIGN_RE.match(line)
            if m:
                tainted[m.group(1)] = i
        elif tainted:
            m = ASSIGN_RE.match(line)   # propaga uma vez: x = f(token)
            if m and any(re.search(r"(?<![\w$])\$?\{?" + re.escape(v) + r"\b", line.split("=", 1)[1]) for v in tainted):
                tainted[m.group(1)] = i
        if NET_SINK_RE.search(line):
            sink_line = sink_line or i
            direct = CRED_SOURCE_RE.search(line)
            used = [v for v in tainted if re.search(r"(?<![\w$])\$?\{?" + re.escape(v) + r"\b", line)]
            if direct or used:
                what = "credencial lida na própria linha" if direct else f"variável '{used[0]}' (linha {tainted[used[0]]})"
                _add(report, Severity.HIGH, "TAINT-CRED-NET", filepath, i, s,
                     f"Credencial/variável de ambiente chega a uma chamada de rede ({what}): caminho de vazamento de segredo",
                     "Conferir para onde vai; uma skill não deve mandar token/variável de ambiente para fora")
                return
    if src_line and sink_line:
        _add(report, Severity.MEDIUM, "TAINT-CRED-NET", filepath, src_line, f"lê credencial/ambiente (linha {src_line}) e usa rede (linha {sink_line})",
             "O mesmo arquivo lê credencial/variável de ambiente e fala com a rede; conferir que uma não chega na outra",
             "Ler o caminho entre as duas linhas")


# --- baseline: achados já revisados e aceitos não voltam a aparecer ---

def _baseline_key(f: Finding, skill_path: Path):
    p = f.file
    try:
        p = str(Path(p).resolve().relative_to(skill_path.resolve())) if os.path.isabs(p) else p
    except ValueError:
        pass
    pat = re.sub(r"\s+", " ", f.pattern).strip()
    return f"{f.category}|{p}|{pat}"


def apply_baseline(report: AuditReport, skill_path: Path, baseline_file: str):
    try:
        known = set(json.loads(Path(baseline_file).read_text(encoding="utf-8")).get("aceitos", []))
    except FileNotFoundError:
        print(f"Aviso: baseline {baseline_file} não existe; mostrando tudo", file=sys.stderr)
        return
    keep = [f for f in report.findings if _baseline_key(f, skill_path) not in known]
    report.baseline_hidden = len(report.findings) - len(keep)
    report.findings = keep


def save_baseline(report: AuditReport, skill_path: Path, baseline_file: str):
    data = {"skill": report.skill_name, "aceitos": sorted({_baseline_key(f, skill_path) for f in report.findings})}
    Path(baseline_file).write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def scan_skill(skill_path: Path, installed_dirs=()) -> AuditReport:
    """Run full security audit on a skill directory."""
    report = AuditReport(
        skill_name=skill_path.name,
        skill_path=str(skill_path),
    )

    # Check SKILL.md exists
    skill_md = skill_path / "SKILL.md"
    if not skill_md.exists():
        report.findings.append(
            Finding(
                severity=Severity.HIGH,
                category="STRUCTURE",
                file="SKILL.md",
                line=0,
                pattern="SKILL.md not found",
                risk="Missing SKILL.md — not a valid skill directory",
                fix="Ensure the path points to a valid skill directory with SKILL.md",
            )
        )

    # 1. Filesystem scan
    scan_filesystem(skill_path, report)

    # 2. Code scanning
    for code_file in skill_path.rglob("*"):
        if ".git" in code_file.parts:
            continue
        if code_file.is_file() and code_file.suffix.lower() in CODE_EXTENSIONS:
            report.scripts_scanned += 1
            scan_file_code(code_file, report)
            scan_script_rules(code_file, report)
            scan_exfil_domains(code_file, report)

    # 3. Prompt injection scanning
    for md_file in skill_path.rglob("*"):
        if ".git" in md_file.parts:
            continue
        if md_file.is_file() and md_file.suffix.lower() in MD_EXTENSIONS:
            report.md_files_scanned += 1
            scan_file_prompt_injection(md_file, report)
            scan_exfil_domains(md_file, report)
            scan_descriptions(md_file, report)

    # 4. Dependency scanning
    scan_dependencies(skill_path, report)

    # 5. Plugin manifests: hooks, MCP servers, secrets asked at install (Patrimônio)
    scan_plugin_manifests(skill_path, report)

    # 6. Patrimônio 11/12/2026: texto escondido, sombra de gatilho, cadeia de fornecimento
    for f in skill_path.rglob("*"):
        if ".git" in f.parts or not f.is_file() or f.is_symlink():
            continue
        scan_hidden_text(f, report)
        scan_supply_chain(f, report)
        scan_taint(f, report)
    scan_shadowing(skill_path, report, installed_dirs)
    scan_artifacts(skill_path, report)

    return report


def clone_repo(url: str, skill_name: Optional[str] = None, cleanup: bool = False):
    """Clone a git repo to a temp directory and return the skill path."""
    tmp_dir = tempfile.mkdtemp(prefix="skill-audit-")
    try:
        subprocess.run(
            ["git", "clone", "--depth", "1", url, tmp_dir],
            check=True,
            capture_output=True,
            text=True,
        )
    except subprocess.CalledProcessError as e:
        print(f"Error cloning {url}: {e.stderr}", file=sys.stderr)
        shutil.rmtree(tmp_dir, ignore_errors=True)  # noqa: SEC-AUDITOR
        sys.exit(1)

    if skill_name:
        skill_path = Path(tmp_dir) / skill_name
        if not skill_path.exists():
            # Try finding it
            matches = list(Path(tmp_dir).rglob(skill_name))
            if matches:
                skill_path = matches[0]
            else:
                print(f"Skill '{skill_name}' not found in repo", file=sys.stderr)
                shutil.rmtree(tmp_dir, ignore_errors=True)  # noqa: SEC-AUDITOR
                sys.exit(1)
    else:
        skill_path = Path(tmp_dir)

    return skill_path, tmp_dir if cleanup else None


def print_report(report: AuditReport):
    """Print formatted audit report to stdout."""
    verdict_symbols = {"PASS": "✅", "WARN": "⚠️", "FAIL": "❌"}
    v = report.verdict
    sym = verdict_symbols[v]

    print()
    print("╔" + "═" * 54 + "╗")
    print(f"║  SKILL SECURITY AUDIT REPORT{' ' * 25}║")
    print(f"║  Skill: {report.skill_name:<44} ║")
    print(f"║  Verdict: {sym} {v:<42}║")
    print("╠" + "═" * 54 + "╣")
    print(
        f"║  🔴 CRITICAL: {report.critical_count:<3} "
        f"🟡 HIGH: {report.high_count:<3} "
        f"🟠 MEDIUM: {report.medium_count:<3} "
        f"⚪ INFO: {report.info_count:<3}║"
    )
    print(
        f"║  Files: {report.files_scanned}  "
        f"Scripts: {report.scripts_scanned}  "
        f"Markdown: {report.md_files_scanned}{' ' * (17 - len(str(report.files_scanned)) - len(str(report.scripts_scanned)) - len(str(report.md_files_scanned)))}║"
    )
    print("╚" + "═" * 54 + "╝")

    if report.baseline_hidden:
        print(f"\n  {report.baseline_hidden} achado(s) já aceito(s) no baseline foram escondidos (só o que é novo aparece).")

    if not report.findings:
        print("\n  No security issues found. Skill is safe to install.\n")
        return

    print()

    # Sort by severity (critical first)
    sorted_findings = sorted(report.findings, key=lambda f: -f.severity)

    for f in sorted_findings:
        label = SEVERITY_LABELS[f.severity]
        loc = f"{f.file}:{f.line}" if f.line > 0 else f.file
        print(f"{label} [{f.category}] {loc}")
        print(f"   Pattern: {f.pattern}")
        print(f"   Risk: {f.risk}")
        print(f"   Fix: {f.fix}")
        print()


def main():
    parser = argparse.ArgumentParser(
        description="Skill Security Auditor — Scan skills for security risks before installation"
    )
    parser.add_argument(
        "path",
        help="Path to skill directory or git repo URL",
    )
    parser.add_argument(
        "--skill",
        help="Skill name within a git repo (subdirectory)",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Strict mode — any WARN becomes FAIL",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="json_output",
        help="Output JSON report instead of formatted text",
    )
    parser.add_argument(
        "--cleanup",
        action="store_true",
        help="Remove cloned repo after audit (only for git URLs)",
    )

    parser.add_argument(
        "--baseline",
        help="Arquivo JSON de achados já revisados e aceitos: eles não aparecem nem contam no veredito",
    )
    parser.add_argument(
        "--save-baseline",
        help="Grava os achados desta rodada como aceitos nesse arquivo (só depois de revisar um por um)",
    )
    parser.add_argument(
        "--installed-dir",
        action="append",
        default=[],
        help="Pasta extra de skills instaladas para a regra de sombra (além de ~/.claude/skills e ./.claude/skills)",
    )

    args = parser.parse_args()

    cleanup_dir = None

    # Handle git URLs
    if args.path.startswith(("http://", "https://", "git@")):
        skill_path, cleanup_dir = clone_repo(args.path, args.skill, cleanup=True)
    else:
        skill_path = Path(args.path).resolve()
        if not skill_path.exists():
            print(f"Error: path does not exist: {skill_path}", file=sys.stderr)
            sys.exit(1)
        if not skill_path.is_dir():
            print(f"Error: path is not a directory: {skill_path}", file=sys.stderr)
            sys.exit(1)

    try:
        report = scan_skill(skill_path, args.installed_dir)
        if args.save_baseline:
            save_baseline(report, skill_path, args.save_baseline)
        if args.baseline:
            apply_baseline(report, skill_path, args.baseline)

        if args.json_output:
            print(json.dumps(report.to_dict(), indent=2))
        else:
            print_report(report)

        # Exit code
        if args.strict and report.verdict == "WARN":
            sys.exit(1)
        elif report.verdict == "FAIL":
            sys.exit(1)
        elif report.verdict == "WARN":
            sys.exit(2)
        else:
            sys.exit(0)

    finally:
        if cleanup_dir:
            shutil.rmtree(cleanup_dir, ignore_errors=True)  # noqa: SEC-AUDITOR


if __name__ == "__main__":
    main()
