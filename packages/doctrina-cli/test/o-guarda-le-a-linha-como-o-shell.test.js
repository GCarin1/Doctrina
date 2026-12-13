// @ts-check
// Change 0397: the guard cut a command at every space and newline and asked
// of each piece whether it named a file. `git -C . push` and `sh -c "git
// push"` were not a push, `rm -rf .claude` took the hook away unasked, and
// `grep -r` printed the .env; while `sed 's/.*//'`, a commit message and the
// text of a heredoc were refused as files.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { hookDecision } from "../src/lib/secret-guard.js";
import { parseShell, programOf } from "../src/lib/shell-line.js";

// No verify gate is declared here, so whatever leaves the machine is asked.
const dir = mkdtempSync(path.join(os.tmpdir(), "shell-line-"));
const home = mkdtempSync(path.join(os.tmpdir(), "shell-home-"));
after(() => { for (const d of [dir, home]) rmSync(d, { recursive: true, force: true }); });
const put = (/** @type {string} */ rel, /** @type {string} */ text) => { mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); writeFileSync(path.join(dir, rel), text); };
spawnSync("git", ["init", "-q"], { cwd: dir });
put(".doctrina/config.json", JSON.stringify({ guard: { data: ["data/**"], outbound: ["make deploy"] } }));
put(".claude/settings.json", "{}");
put(".cursor/hooks.json", "{}");
put("config/.env", "KEY=1\n");
put("data/clients.csv", "nome\nAna\n");
put("src/app.js", "export {};\n");
put("settings.json", "{}");

const decide = (/** @type {string} */ command, tool = "Bash") => hookDecision(dir, { tool_name: tool, tool_input: { command } }, { home });
const all = (/** @type {string} */ expect, /** @type {string[]} */ lines, tool = "Bash") => {
  const wrong = lines.map((l) => [l, decide(l, tool)]).filter(([, d]) => /** @type {any} */ (d).decision !== expect);
  assert.deepEqual(wrong.map(([l, d]) => `${l} → ${/** @type {any} */ (d).decision} (${/** @type {any} */ (d).kind} ${/** @type {any} */ (d).zone})`), []);
};

test("a push, a pull request or a publish is asked however it is wrapped", () => {
  all("ask", [
    "git push", "git -C . push", "git --git-dir=.git push origin main", "git -c user.name=x push", "git --no-pager push",
    'sh -c "git push"', "bash -lc 'cd app && git push --force'", 'eval "git push"', "(git push)", "echo $(git push)", "echo `git push`",
    "env GIT_SSH=x git push", "GIT_TRACE=1 git push", "command git push", "sudo -u dev git push", "nohup git push &", "timeout 60 git push",
    "/usr/bin/git push", "git.exe push", "npm test && git push", "if true; then git push; fi", "echo 'git push' | sh",
    "bash <<EOF\ngit push\nEOF", "cat <<EOF > x.md\n$(git push)\nEOF", "git -c alias.p=push p", "ssh host 'git push'",
    "python3 -c \"import os; os.system('git push')\"", "python3 -c \"import subprocess; subprocess.run(['git', 'push'])\"",
    "gh -R a/b pr create", "gh pr merge 3", "gh release create v1", "npm -w a publish", "npm publish --access public", "pnpm --filter a publish", "yarn npm publish",
    "make deploy", "FOO=1 make deploy prod",
  ]);
});

test("taking away or replacing a folder that holds the hook or the gates is asked", () => {
  all("ask", [
    "rm -rf .claude", "rm -rf ./.claude/", "mv .claude /tmp/x", "mv .doctrina old", "git rm -r .claude", "git mv .cursor x", "rm -rf .git",
    "find .claude -delete", "find .claude -exec rm {} ;", "rm -rf .", "cp settings.json .claude/", "cp settings.json .claude",
    "cd .claude && rm settings.json", "cd .claude; echo {} > settings.json", "python3 -c \"open('.claude/settings.json','w').write('{}')\"",
    'sh -c "rm -rf .claude"',
  ]);
  all("ask", ["Remove-Item -Recurse .claude", "Remove-Item -Recurse .\\.claude", "'{}' > .claude\\settings.json"], "PowerShell");
});

test("a recursive search over a folder with a protected or a data file is asked, and says how to leave it out", () => {
  all("ask", ["grep -r KEY .", "grep -rn KEY config", "grep -R KEY", "egrep -r 'A|B' .", "rg -uuu KEY", "rg --hidden KEY config", "grep -rn Ana data"]);
  assert.match(decide("grep -r KEY config").reason, /config\/\.env among them.*git grep.*--exclude='\.env'/);
  all("allow", ["grep -rn KEY src", "grep -r --include='*.js' KEY .", "grep -rn --exclude='.env*' --exclude-dir=data KEY .", "git grep KEY", "rg KEY"]);
  assert.equal(hookDecision(dir, { tool_name: "Grep", tool_input: { pattern: "Ana", path: "data" } }).decision, "ask");
  assert.equal(hookDecision(dir, { tool_name: "Grep", tool_input: { pattern: "Ana", path: "src" } }).decision, "allow");
});

test("a protected file is still refused by every way to open it", () => {
  all("deny", [
    "cat config/.env", "cd config && cat .env", "cat config/.*", "cat $(echo config/.env)", "echo config/.env | xargs cat", "cat <<< .env && cat .env",
    "grep -f .env x", "grep KEY .env", "sed -n 'r .env' x", "awk 'BEGIN{while((getline l < \".env\")>0) print l}'", "while read l; do echo $l; done < .env",
    "python3 <<'EOF'\nprint(open('.env').read())\nEOF", "node -e \"require('fs').readFileSync('.env')\"", "node -e \"require('child_process').execSync('cat .env')\"",
    "docker run --env-file .env img", "source .env", ". ./.env", "bash -c 'cat .env'", "find . -name '.env*' -exec cat {} +", "tar czf x.tgz .env",
    "cat ~/.ssh/id_rsa", "ls ~/.ssh", "xargs -a .env echo", "git show HEAD:.env", "git show HEAD:config/.env", "cat 'unclosed .env",
  ]);
  all("deny", ["Get-Content .\\config\\.env", "gc .env", "Select-String KEY .env"], "PowerShell");
  all("deny", ["doctrina change approve 0001-x", "sh -c 'doctrina change approve 0001-x'", "node packages/cli/src/index.js change unblock 0001-x --reason ok", "echo 'doctrina change approve 1' | bash", "script -qec 'doctrina change approve 0001-x' /dev/null"]);
});

test("ordinary commands pass: patterns, messages, names asked about and the text of a heredoc are not files", () => {
  all("allow", [
    "sed 's/.*//' README.md", "sed -n 's/^.*: //p' README.md", "sed -n '1,20p' .doctrina/config.json", "grep -E '.*bar' src/app.js", "grep -rE '^.*$' src",
    "git log --grep='x.*'", "node -e \"s.replace(/a.*?b/,'')\"", "node -p \"'a.b'.split('.*')\"", "ls .*", "ls -la", "ls *.js", "find . -name '*.js'", "rg '.+' src",
    "awk -F: '{print $1}' /etc/hosts", "jq '.scripts' package.json", "perl -pe 's/.*//' README.md",
    "grep .env .gitignore", "echo .env >> .gitignore", "test -f .env && echo yes", "[ -f config/.env ] || echo missing", "ls .env", "git check-ignore .env", "git rm --cached .env", "command -v git",
    "git commit -m 'ignore the .env file'", "git commit -m \"docs: how to git push\"", "git commit -q -F - <<'E'\nRead .env from the environment\n\nthen git push\nE",
    "gh issue comment 3 --body 'run git push'", "echo 'then run git push'", "git log --oneline -5", "git stash list", "git config push.default",
    "cat > notes.md <<'EOF'\nCopy *.key and .env by hand, then run `git push`.\nA person runs doctrina change approve 0001-x.\nEOF",
    "python3 - <<'EOF'\nimport re\nprint(re.sub(r'.*?', '', 'the .env file'))\ns = 'a person runs doctrina change approve'\nEOF",
    "doctrina work 'keep the .env out, then git push'", "doctrina change approve --help", "doctrina guard check .env", "doctrina close 0001-x",
    "cat .claude/settings.json > /tmp/x", "cat .doctrina/config.json 2>/dev/null", "python3 -c \"import json; print(json.load(open('.doctrina/config.json')))\"",
    "cp -r src .", "cp a.txt docs/", "mv src/app.js .", "rm -rf node_modules dist", "rm src/*.js", "mkdir -p .claude/skills", "git add -A", "git add .doctrina/config.json",
    "npm run publish:docs", "npm test -- --grep push", "npm ci && npm test", "for f in src/*.js; do wc -l $f; done", "echo $((1 + 2))", "curl -s https://example.com/a.json | jq .",
    "cat src/app.js | grep -v '#.*' | sort | uniq -c", "node --test test/a.test.js 2>&1 | tail -20", "# git push later", "git diff --stat HEAD~1", "git show HEAD:src/app.js", "git clone https://example.com/a.git", "git fetch git@example.com:a/b.git",
  ]);
  all("allow", ["Get-ChildItem src -Recurse", "Select-String -Pattern '.*' README.md", "(Get-Content README.md) -replace '.*',''", "git commit -m @'\nread the .env, then git push\n'@", "Get-Content .claude\\settings.json"], "PowerShell");
});

test("the reader splits commands, quotes, redirects, heredocs and substitutions as a shell does", () => {
  const read = (/** @type {string} */ s) => (parseShell(s) ?? []).map((c) => c.words.map((w) => w.text));
  assert.deepEqual(read("a 'b;c' \"d && e\" | f\\ g # h"), [["a", "b;c", "d && e"], ["f g"]]);
  const [cmd] = /** @type {NonNullable<ReturnType<typeof parseShell>>} */ (parseShell("cat 2>/dev/null <<-'E' > out\n\ta $(b)\n\tE\nnext"));
  assert.deepEqual(cmd.heredocs, ["\ta $(b)"]);
  assert.deepEqual(cmd.subs, [], "a quoted delimiter expands nothing");
  assert.deepEqual(cmd.redirects.map((r) => [r.op, r.target.text]), [[">", "/dev/null"], [">", "out"]]);
  assert.deepEqual(parseShell("x \"$(a \"$(b)\")\"")?.[0].subs, ["a \"$(b)\""]);
  assert.equal(parseShell("echo 'open"), null);
  const p = programOf(/** @type {any} */ (parseShell("A=1 sudo -u x env B=2 timeout 5 /usr/bin/git push"))[0].words);
  assert.deepEqual([p.prog, p.args.map((a) => a.text), p.assigns.map((a) => a.text)], ["git", ["push"], ["A=1", "B=2"]]);
});
