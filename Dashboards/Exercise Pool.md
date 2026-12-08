# 📋 Exercise Pool

Every exercise **🏋️ Plan workout** and **🔄 Swap** can choose from, by split, muscle group and focus muscle. Untick an exercise to take it out of your plans (it gets `in_plan: false` in its note; logs and history stay). Tick it to bring it back. Today's actual plan is in the daily note under **Plan**; back to [[Training]].

- ✅ enough exercises · 🔸 works, but some exercises repeat or a focus muscle has no substitute · ⚠️ too few
- A session uses each group's pairs for a fortnight (heavy + light), then swaps all of them, so 2 × pairs per group rotates without repeats.
- With too few ticked, the planner repeats your own exercises first. It only imports from the exercise database when a group has nothing left at all.

```js-engine
const run = async (script, args) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, args); };
return await run("Scripts/exercisePool.js", { component });
```
