#!/usr/bin/env python3
"""Drive `doctrina ui` through a real pseudo-terminal and check what a person sees.

The console's tests drive its model and an in-process screen. This drives
the real thing: a pty, raw mode, resizes, control keys, the agent process —
the way change 0264's audit found seven defects the tests never showed.

    python3 -m pip install pyte          # once: the terminal emulator
    python3 scripts/console-audit.py     # the scenarios, with checks
    python3 scripts/console-audit.py --real-agent   # also one request to the real Claude Code
    python3 scripts/console-audit.py --frames DIR   # also write every frame to DIR

It builds a throwaway project, workspace and fake agent under a temporary
directory, runs each scenario, prints the checks that failed, and exits 1
when any did. A frame worth a look is printed with `--show <scenario>`.
Development tooling only: not shipped, not a runtime dependency.
"""
import argparse, fcntl, os, pty, re, select, shutil, signal, struct, subprocess, sys, tempfile, termios, time

try:
    import pyte
except ImportError:
    sys.exit("console-audit needs pyte: python3 -m pip install pyte")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLI = os.path.join(ROOT, "packages", "doctrina-cli", "src", "index.js")
VERSION = __import__("json").load(open(os.path.join(ROOT, "packages", "doctrina-cli", "package.json")))["version"]

FAKE_AGENT = r"""#!/usr/bin/env node
let prompt = "";
process.stdin.on("data", (d) => { prompt += d; });
process.stdin.on("end", () => {
  const say = (o) => console.log(JSON.stringify(o));
  const { spawnSync } = require("node:child_process");
  say({ type: "system", subtype: "init", session_id: "audit-1", model: "audit-model" });
  if (prompt.includes("wait forever")) { setInterval(() => {}, 1000); return; }
  if (prompt.includes("crash")) { process.stderr.write("boom: agent crashed\n"); process.exit(3); }
  if (prompt.includes("run the tests") || prompt.includes("approved in the console")) {
    const allowed = process.argv.includes("Bash(npm test)");
    if (allowed) say({ type: "assistant", message: { content: [{ type: "text", text: "ran npm test: 12 passing" }] } });
    say({ type: "result", subtype: "success", is_error: false, num_turns: 1, duration_ms: 10, session_id: "audit-1",
      permission_denials: allowed ? [] : [{ tool_name: "Bash", tool_input: { command: "npm test" } }] });
    return;
  }
  if (prompt.includes("flood")) {
    for (let i = 0; i < 4000; i++) say({ type: "assistant", message: { content: [{ type: "text", text: "flood line " + i + " of a long session with the agent" }] } });
  }
  if (prompt.includes("which doctrina")) {
    const r = spawnSync("doctrina", ["--version"], { encoding: "utf8" });
    say({ type: "assistant", message: { content: [{ type: "text", text: "doctrina answered: " + (r.error ? "NOT FOUND" : r.stdout.trim()) }] } });
  } else {
    say({ type: "assistant", message: { content: [{ type: "tool_use", name: "Bash", input: { command: "doctrina next" } }] } });
    say({ type: "assistant", message: { content: [{ type: "text", text: "heard: " + prompt.split("\n")[0] }] } });
  }
  say({ type: "result", subtype: "success", is_error: false, num_turns: 1, duration_ms: 10, session_id: "audit-1", permission_denials: [] });
});
"""


class Term:
    """A process on a pty, its screen kept by pyte."""

    def __init__(self, argv, cwd, env, cols, rows):
        self.screen = pyte.Screen(cols, rows)
        self.stream = pyte.ByteStream(self.screen)
        self.raw = b""
        self.status = None
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(cwd)
            os.execvpe(argv[0], argv, env)
        self.pid, self.fd = pid, fd
        self.resize(cols, rows, signal_child=False)

    def resize(self, cols, rows, signal_child=True):
        self.cols, self.rows = cols, rows
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
        self.screen.resize(rows, cols)
        if signal_child:
            os.kill(self.pid, signal.SIGWINCH)
        self.pump(0.8)

    def pump(self, secs=0.3):
        end = time.time() + secs
        while (left := end - time.time()) > 0:
            r, _, _ = select.select([self.fd], [], [], left)
            if not r:
                continue
            try:
                data = os.read(self.fd, 65536)
            except OSError:
                break
            if not data:
                break
            self.raw += data
            self.stream.feed(data)
        if self.status is None:
            try:
                p, st = os.waitpid(self.pid, os.WNOHANG)
                if p:
                    self.status = os.waitstatus_to_exitcode(st)
            except ChildProcessError:
                pass

    def send(self, keys, pause=0.4):
        os.write(self.fd, keys.encode())
        self.pump(pause)

    def text(self):
        return "\n".join(line.rstrip() for line in self.screen.display)

    def until(self, pattern, timeout=10):
        end = time.time() + timeout
        while time.time() < end and self.status is None:
            self.pump(0.2)
            if re.search(pattern, self.text()):
                return True
        return bool(re.search(pattern, self.text()))

    def conversation(self):
        """The conversation column: what is left of the panel's bar, under the header, above the input box."""
        rows = self.text().split("\n")[3:]
        box = next((i for i, l in enumerate(rows) if l.startswith("╭")), len(rows))
        return [l.split("│")[0].rstrip() if "│" in l else l for l in rows[:box]]

    def close(self):
        if self.status is None:
            try:
                os.kill(self.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass


class Audit:
    def __init__(self, args):
        self.args = args
        self.dir = tempfile.mkdtemp(prefix="doctrina-console-audit-")
        self.failures = []
        self.frames = {}
        self.env = {k: v for k, v in os.environ.items() if k not in ("NO_COLOR", "FORCE_COLOR", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "TERM_PROGRAM", "DOCTRINA_AGENT", "DOCTRINA_WORKSPACE")}
        bin_dir = os.path.join(self.dir, "bin")
        os.makedirs(bin_dir)
        with open(os.path.join(bin_dir, "claude"), "w") as f:
            f.write(FAKE_AGENT)
        os.chmod(os.path.join(bin_dir, "claude"), 0o755)
        # PATH: the fake agent and node, never a `doctrina` of the machine's own.
        node_dir = os.path.dirname(shutil.which("node"))
        self.env.update({"DOCTRINA_HOME": os.path.join(self.dir, "home"), "TERM": "xterm-256color",
                         "PATH": os.pathsep.join([bin_dir, node_dir, "/usr/bin", "/bin"])})
        self.real_path = os.environ["PATH"]
        self.project = os.path.join(self.dir, "loja")
        self.workspace = os.path.join(self.dir, "ws")
        self.nowhere = os.path.join(self.dir, "nowhere")
        for d in (self.project, self.workspace, self.nowhere):
            os.makedirs(d)
        subprocess.run(["git", "init", "-q"], cwd=self.project, check=True)
        self.cli(["init", "--non-interactive", "--project-name", "loja"], self.project)
        self.cli(["spec", "new", "auth"], self.project)
        self.cli(["work", "add password reset by email", "--title", "Password reset", "--capability", "auth", "--quiet"], self.project)
        self.cli(["workspace", "init", ".", "--name", "lojaws", "--no-git"], self.workspace)
        self.cli(["workspace", "add", self.project, "--name", "loja"], self.workspace)

    def cli(self, argv, cwd):
        return subprocess.run(["node", CLI, *argv], cwd=cwd, env=self.env, capture_output=True, text=True)

    def open(self, cwd=None, cols=100, rows=28, agent="claude", argv=None, path=None):
        env = dict(self.env)
        if agent:
            env["DOCTRINA_AGENT"] = agent
        if path:
            env["PATH"] = path
        t = Term(["node", CLI, *(argv if argv is not None else ["ui"])], cwd or self.project, env, cols, rows)
        t.until(r"0001-password-reset|lojaws|NO PROJECT|not a Doctrina project", 12)
        return t

    def check(self, scenario, ok, what, t=None):
        mark = "ok  " if ok else "FAIL"
        print(f"  {mark} {what}")
        if not ok:
            self.failures.append(f"{scenario}: {what}")
        if t is not None:
            self.frames[scenario] = t.text()

    def orphans(self, t):
        """Lines of one or two words inside a paragraph: after a line that filled the
        column and before more text at the same indent. A re-wrap leaves them; the
        last line of a paragraph is short by nature and is not one."""
        conv = t.conversation()
        width = max((len(l) for l in conv), default=0)
        indent = lambda l: len(l) - len(l.lstrip())
        found = []
        for prev, line, after in zip(conv, conv[1:], conv[2:]):
            words = line.split()
            if (0 < len(words) <= 2 and len(prev.rstrip()) >= width - 12 and after.strip() and indent(after) == indent(line)
                    and not re.match(r"^\s*([│└✓✗›◆↔•\-*\d]|doctrina\b)", line)):
                found.append(line.strip())
        return found

    def run(self):
        S = self.scenario
        S("opens and leaves cleanly", self.opens_and_leaves)
        S("the agent runs the console's own doctrina", self.agent_finds_doctrina)
        S("requests: answer, crash, interrupt", self.requests)
        S("output the CLI wrapped is not re-wrapped into orphans", self.no_orphans)
        S("lists continue under their text", self.hanging)
        S("unknown command starts nothing", self.unknown)
        S("notices stand apart from the hints", self.notice)
        S("sizes: wide, narrow, tiny", self.sizes)
        S("keys: unicode, editing, paste, history", self.keys)
        S("the mouse wheel scrolls the conversation", self.wheel)
        S("a refused call is approved from the console", self.approve)
        S("flags are offered, and a line typed as in the terminal runs", self.flags)
        S("a request that starts with the word doctrina stays a request", self.doctrina_request)
        S("a long conversation keeps typing fast", self.long_session)
        S("workspace root and no project offer what works there", self.kinds)
        S("no agent says why", self.no_agent)
        if self.args.real_agent:
            S("the real Claude Code answers through the console", self.real_agent)
        if self.args.frames:
            os.makedirs(self.args.frames, exist_ok=True)
            for name, frame in self.frames.items():
                with open(os.path.join(self.args.frames, re.sub(r"\W+", "-", name).strip("-") + ".txt"), "w") as f:
                    f.write(frame + "\n")
        if self.args.show and self.args.show in self.frames:
            print(f"\n===== {self.args.show}\n{self.frames[self.args.show]}")
        print(f"\n{len(self.failures)} check(s) failed" if self.failures else "\nevery check passed")
        for f in self.failures:
            print(f"  - {f}")
        shutil.rmtree(self.dir, ignore_errors=True)
        return 1 if self.failures else 0

    def scenario(self, name, fn):
        print(f"\n{name}")
        try:
            fn(name)
        except Exception as e:  # a scenario that crashes is a finding, not the end of the audit
            self.check(name, False, f"the scenario raised {e!r}")

    # --- scenarios ---------------------------------------------------------

    def opens_and_leaves(self, n):
        t = self.open()
        self.check(n, b"\x1b[?1049h" in t.raw, "the console takes the alternate screen")
        self.check(n, "0001-password-reset" in t.text(), "the panel shows the open change", t)
        t.send("/quit\r", 1.5)
        self.check(n, t.status == 0, f"/quit exits 0 (got {t.status})")
        self.check(n, t.raw.rstrip().endswith(b"\x1b[?1049l"), "the terminal is given back")

    def agent_finds_doctrina(self, n):
        t = self.open()
        t.send("which doctrina do you run?\r")
        t.until(r"doctrina answered:", 10)
        self.check(n, f"doctrina answered: {VERSION}" in t.text(), f"the agent runs doctrina {VERSION}, with none on the machine's PATH", t)
        t.send("/quit\r", 1)

    def requests(self, n):
        t = self.open()
        t.send("ola agente\r")
        self.check(n, t.until(r"heard: ola agente", 10), "the answer and the tool call land in the conversation")
        t.send("crash please\r", 2)
        self.check(n, "boom: agent crashed" in t.text() and "exited 3" in t.text(), "a crashed agent shows its stderr and exit code")
        t.send("wait forever\r", 1.5)
        t.send("typed while busy")
        t.send("\x1b", 1.5)
        self.check(n, "interrupted" in t.text(), "esc interrupts the agent")
        self.check(n, "typed while busy" in t.text(), "what was typed meanwhile is kept", t)
        t.send("/quit\r", 1)

    def no_orphans(self, n):
        t = self.open(cols=100, rows=44)
        t.send("/work --resume 0001-password-reset\r", 4)
        found = self.orphans(t)
        self.check(n, not found, f"no line of one or two words after a full one{': ' + repr(found[:4]) if found else ''}", t)
        t.send("/quit\r", 1)

    def hanging(self, n):
        t = self.open(cols=90, rows=44)
        t.send("/help\r", 1.5)
        conv = t.conversation()
        at = next((i for i, l in enumerate(conv) if re.search(r"/peers {3,}the consoles", l)), None)
        ok = at is not None and conv[at + 1][: conv[at].index("the consoles")].strip() == "" and conv[at + 1][conv[at].index("the consoles")] != " "
        self.check(n, ok, "a wrapped description continues under its column", t)
        t.send("/quit\r", 1)

    def unknown(self, n):
        t = self.open()
        t.send("/stauts\r", 1.5)
        self.check(n, "did you mean /status" in t.text(), "a typo names the closest command")
        self.check(n, "doctrina --help" not in t.text(), "and not a command the console does not take", t)
        t.send("/quit\r", 1)

    def notice(self, n):
        t = self.open()
        t.send("\x03", 0.6)
        bottom = t.text().split("\n")[-1]
        self.check(n, "press ctrl+c again" in bottom and "…press" not in bottom, f"the ctrl+c notice is whole and apart: {bottom.strip()!r}", t)
        t.send("\x03", 1.5)
        self.check(n, t.status == 0, "a second ctrl+c leaves with exit 0")

    def sizes(self, n):
        t = self.open(cols=120, rows=34)
        self.check(n, "OPEN WORK" in t.text(), "wide: the panel is a column")
        t.resize(70, 20)
        self.check(n, "OPEN WORK" not in t.text() and "0001-password-reset" in t.text(), "under 84 columns the panel folds into a strip", t)
        t.resize(40, 12)
        self.check(n, t.status is None, "40×12 still runs")
        t.resize(20, 6)
        self.check(n, "window is too small" in " ".join(t.text().split()), "20×6 says the window is too small, in whole words")
        t.resize(100, 28)
        self.check(n, "0001-password-reset" in t.text(), "back to 100×28 the console redraws")
        t.send("/quit\r", 1)

    def keys(self, n):
        t = self.open()
        t.send("ação 🚀 café")
        t.send("\x1b[D" * 4 + "X")
        self.check(n, "ação 🚀 Xcafé" in t.text(), "the cursor moves over accents and emoji")
        t.send("\x01Y\x05Z")
        self.check(n, "Yação 🚀 XcaféZ" in t.text(), "ctrl+a and ctrl+e go to the ends")
        t.send("\x15\x1b[200~line one\nline two\x1b[201~")
        self.check(n, "line one line two" in t.text(), "a pasted block arrives as one line")
        t.send("\x15/status\r", 2)
        t.send("\x1b[A")
        self.check(n, "› /status" in t.text().split("\n")[-3], "↑ brings the last input back", t)
        t.send("\x15/quit\r", 1)

    def wheel(self, n):
        t = self.open(cols=100, rows=26)
        self.check(n, b"\x1b[?1000h" in t.raw and b"\x1b[?1006h" in t.raw, "the console asks the terminal to report the wheel")
        t.send("/work --resume 0001-password-reset\r", 4)
        t.send("\x1b[<64;10;10M" * 3, 0.8)
        self.check(n, "more lines below" in t.text(), "the wheel scrolls the conversation up", t)
        t.send("\x1b[<64;10;10M" * 200, 1.0)
        t.send("\x1b[<65;10;10M", 0.6)
        first = next((l for l in t.conversation() if l.strip()), "")
        self.check(n, "Doctrina" not in first, "spun past the top, one turn down leaves the top")
        t.send("\x1b[A", 0.4)
        self.check(n, "› /work --resume" in t.text().split("\n")[-3], "↑ still brings back the last input")
        t.send("\x15/quit\r", 1)
        self.check(n, b"\x1b[?1000l" in t.raw, "leaving gives the mouse back to the terminal")

    def approve(self, n):
        prefs = os.path.join(self.env["DOCTRINA_HOME"], "console.json")
        if os.path.exists(prefs):
            os.remove(prefs)
        t = self.open()
        t.send("run the tests\r", 2)
        self.check(n, re.search(r"refused\s+1\s+Bash\(npm test\)", t.text()) is not None, "the refused call is numbered as a rule", t)
        t.send("/allow 1\r", 2.5)
        self.check(n, "ran npm test: 12 passing" in t.text(), "/allow 1 approves it and the agent goes on", t)
        t.send("/quit\r", 1)
        kept = open(prefs).read() if os.path.exists(prefs) else ""
        self.check(n, "Bash(npm test)" in kept, "the approval is kept for the directory, under $DOCTRINA_HOME")

    def flags(self, n):
        t = self.open()
        t.send("/status --j", 2)
        self.check(n, "flags" in t.text() and "--json" in t.text().split("╭")[0], "typing a flag lists the command's flags", t)
        t.send("\t", 0.4)
        self.check(n, "› /status --json" in t.text(), "tab completes the flag")
        t.send("\x15doctrina --version\r", 2)
        self.check(n, VERSION in "\n".join(t.conversation()), "doctrina --version typed as in the terminal runs")
        t.send("--help\r", 2)
        conv = " ".join(" ".join(t.conversation()).split())
        self.check(n, "Exit codes" in conv and "heard:" not in conv, "--help runs as the command, not a request", t)
        t.send("/quit\r", 1)

    def doctrina_request(self, n):
        t = self.open()
        t.send("doctrina me ajude a criar o login\r", 2)
        self.check(n, "heard: doctrina me ajude" in t.text() and "unknown command" not in t.text(), "it goes to the agent, not to a command /me", t)
        t.send("doctrina next\r", 2)
        self.check(n, "heard: doctrina next" not in t.text(), "doctrina and a command is still the command")
        t.send("/quit\r", 1)

    def long_session(self, n):
        t = self.open()
        t.send("flood\r")
        t.until(r"heard: flood", 60)
        started = time.time()
        t.send("z", 0)
        t.until(r"› z", 5)
        took = time.time() - started
        self.check(n, took < 0.5, f"a key after 4,000 lines of answer shows in {took:.2f}s", t)
        t.send("\x15/quit\r", 1)

    def kinds(self, n):
        t = self.open(cwd=self.workspace)
        conv = "\n".join(t.conversation())
        self.check(n, "/delivery new" in conv and '/work "…"' not in conv and "@spec:" not in conv, "a workspace root offers deliveries, not a project's commands", t)
        t.send('/work "x"\r', 3)
        self.check(n, "doctrina init" not in t.text(), "a project's command at a workspace root never advises doctrina init")
        t.send("/quit\r", 1)
        t = self.open(cwd=self.nowhere, argv=[])
        self.check(n, "/init" in t.text() and "/onboard" in t.text(), "`doctrina` alone where there is no project opens on /init and /onboard", t)
        t.send("/quit\r", 1)

    def no_agent(self, n):
        t = self.open(agent="none")
        t.send("do the login\r", 1.5)
        txt = " ".join(t.text().split())
        self.check(n, "DOCTRINA_AGENT turns them off" in txt and "found on PATH" not in txt, "switched off while installed is said so, not blamed on PATH", t)
        t.send("/quit\r", 1)

    def real_agent(self, n):
        if not shutil.which("claude", path=self.real_path):
            self.check(n, False, "claude is not installed: --real-agent needs Claude Code on PATH")
            return
        t = self.open(cols=110, rows=34, agent=None, path=os.pathsep.join([p for p in self.real_path.split(os.pathsep) if p != os.path.join(self.dir, "bin")]))
        t.send("In one short sentence: how many changes are open? Find out with doctrina next.\r")
        done = t.until(r"✓ \d+ turn|✗ ", 180)
        self.check(n, done, "the real agent finishes a turn", t)
        self.check(n, "command not found" not in t.text() and "not installed" not in t.text().lower(), "and could run doctrina")
        t.send("/quit\r", 1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--real-agent", action="store_true", help="also send one request to the real Claude Code")
    ap.add_argument("--frames", metavar="DIR", help="write every scenario's last frame to DIR")
    ap.add_argument("--show", metavar="SCENARIO", help="print one scenario's last frame")
    sys.exit(Audit(ap.parse_args()).run())
