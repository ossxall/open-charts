# Installing the Open Charts Agent Skills

The canonical, portable Agent Skills are stored in:

```text
.agents/skills/open-charts-generator/
.agents/skills/open-charts-client/
```

Each skill is a directory containing a standard `SKILL.md` and any supporting
`references/` files. Keep the whole directory together; copying only
`SKILL.md` breaks its relative reference links.

## Load in an agent

1. Check the agent's documentation for its project-level skill discovery paths
   or for a way to register a skill directory.
2. If it discovers `.agents/skills/`, no copy is needed.
3. Otherwise, copy the complete skill directory into the agent's documented
   project-level skill location, preserving its directory name and contents.
4. If the agent supports registering an external skill directory, register the
   canonical directory instead of making a copy.

Use the `open-charts-generator` skill for `ChartGenerator` and primitive work.
Use `open-charts-client` for `ChartClient` rendering, updates, events, and
cleanup. Load both only when a task crosses the generator/client boundary.

Treat `.agents/skills/` as the source of truth. If a tool requires a copied
installation, refresh that copy whenever the canonical skill or its references
change. Do not add agent-specific metadata or edit copies independently.
