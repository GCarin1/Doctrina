# Design — Change 0204-a-arvore-se-le-por-ferramentas

## Approach

The MCP server owns no logic: each tool maps its arguments to a CLI argv
and runs the CLI as a child process in the project, so the tool's answer
is the command's answer. Workspace references resolve through one
function that `validate` and `contract pin` share, and the pin check runs
inside the structural contract check that `contract check`, the close
and `doctor` already share.

## Alternatives considered

- Calling the command modules in-process from the server: rejected,
  every command writes to the console and hands its exit code to
  the entrypoint; a child process keeps them isolated.
- Pins in a separate JSON file: rejected, the pin belongs to the contract
  that depends on it and is reviewed with it.

## Trade-offs and risks

A child process per tool call costs a Node start each time. A workspace
absent from a CI runner leaves its references unchecked there, by design.

## Decisions to record as ADRs

- Agents read the tree through read-only tools; external files a contract
  depends on are pinned by hash.
