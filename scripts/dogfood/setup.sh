#!/bin/sh
# Lay out isolated dogfood workspaces for smaller models (skill:
# dogfood-with-smaller-models). Each <model>-<scenario> gets its own project
# and DOCTRINA_HOME, and `bin/doctrina` runs THIS checkout's CLI.
#
#   sh scripts/dogfood/setup.sh <out-dir> "<models>" "<scenarios>"
#   sh scripts/dogfood/setup.sh "$SCRATCH/dogfood" "haiku sonnet" "qa code workspace"
set -eu
out=$1; models=$2; scenarios=$3
here=$(cd "$(dirname "$0")" && pwd)
cli=$(cd "$here/../.." && pwd)/packages/doctrina-cli/src/index.js
mkdir -p "$out/bin"
printf '#!/bin/sh\nexec node %s "$@"\n' "$cli" > "$out/bin/doctrina"
chmod +x "$out/bin/doctrina"
repo() { mkdir -p "$1" && (cd "$1" && git init -q && git config user.email dogfood@example.com && git config user.name dogfood); }
commit() { (cd "$1" && git add -A && git commit -qm "$2"); }
node_app() {
  mkdir -p "$1/src" "$1/test"
  printf '{ "name": "%s", "version": "1.0.0", "type": "module", "scripts": { "test": "node --test" } }\n' "$2" > "$1/package.json"
  printf 'export function total(itens) {\n  return itens.reduce((soma, i) => soma + i.preco * i.quantidade, 0);\n}\n' > "$1/src/carrinho.js"
  printf 'import { test } from "node:test";\nimport assert from "node:assert/strict";\nimport { total } from "../src/carrinho.js";\ntest("soma", () => { assert.equal(total([{ preco: 10, quantidade: 2 }]), 20); });\n' > "$1/test/carrinho.test.js"
}
for m in $models; do
  for s in $scenarios; do
    d="$out/$m-$s"
    rm -rf "$d"; mkdir -p "$d/home"
    case "$s" in
      qa) repo "$d/proj"; cp "$here/scenarios/descricao-assinatura.md" "$d/" ;;
      code) repo "$d/proj"; node_app "$d/proj" carrinho; commit "$d/proj" "carrinho inicial" ;;
      workspace)
        mkdir -p "$d/proj"
        repo "$d/proj/api"; node_app "$d/proj/api" api; commit "$d/proj/api" "api inicial"
        repo "$d/proj/web"; mkdir -p "$d/proj/web/src"
        printf '{ "name": "web", "version": "1.0.0", "type": "module", "scripts": { "test": "node --test" } }\n' > "$d/proj/web/package.json"
        printf 'export function precoNaTela(total) {\n  return `R$ ${total.toFixed(2)}`;\n}\n' > "$d/proj/web/src/tela.js"
        commit "$d/proj/web" "web inicial" ;;
      *) echo "unknown scenario $s" >&2; exit 2 ;;
    esac
  done
done
echo "dogfood workspaces under $out; CLI: $out/bin/doctrina ($("$out/bin/doctrina" --version))"
