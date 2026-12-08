// Meta Bind button (daily note): plan today's superset workout.
//  1. Pick a grouping (chest + upper back, …). Superset pairs per grouping are fixed in the config.
//  2. Heavy/light flips per group from its last session (periodisation), one heavy per superset.
//  3. Each slot trains a different focus muscle of the group (e.g. triceps long / lateral / medial
//     head). The same exercises run for a heavy and a light session, then all of them rotate.
//     Imports one from the free-exercise-db only when the library has nothing for the group.
//  4. Writes workout_split, workout_load, workout_plan, planned_exercises and stretch_plan to the
//     note's frontmatter. Scripts/workoutPlan.js and Scripts/stretchPlan.js render them.
// Settings: Scripts/trainingConfig.json.

const { Modal, Setting, SuggestModal, Notice } = obsidian;
const run = async (script, a) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, a); };

const file = args?.path ? app.vault.getAbstractFileByPath(args.path) : app.workspace.getActiveFile();
if (!file || !/^\d{4}-\d{2}-\d{2}$/.test(file.basename)) {
	new Notice("Open a daily note first.");
	return;
}
const today = file.basename;
const data = await run("Scripts/lib/trainingData.js", { today, withDb: true });
const { config, P, lib, inc, sessions, library, dbCandidates, logs } = data;
const meta = (f) => app.metadataCache.getFileCache(f)?.frontmatter ?? {};
const list = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
const fm = meta(file);

// ── Ask: grouping and loads (pairs are fixed per grouping in the config) ───
const label = (g) => config.groups[g].label;
const loadText = (loads, split) => split.groups.filter((g) => loads?.[g]).map((g) => `${config.loads[loads[g]].icon} ${label(g)} ${loads[g]}`).join(" · ");
const shape = (split) => P.supersetsOf(config, split).map((s) => `${s.pairs}× ${s.groups.map(label).join(" + ")}`).join(", then ");
const suggested = P.suggestSplit(config, sessions);
const fmtDate = (d) => window.moment(d, "YYYY-MM-DD").format("ddd D MMM");

const split = await new Promise((resolve) => {
	class SplitModal extends SuggestModal {
		getSuggestions(q) {
			const items = [suggested, ...config.splits.filter((s) => s !== suggested)];
			return items.filter((s) => s.label.toLowerCase().includes(q.toLowerCase()));
		}
		renderSuggestion(s, el) {
			const { loads, last } = P.nextLoads(config, s, sessions);
			el.createDiv({ text: `${s === suggested ? "⭐ " : ""}${s.label}` });
			el.createEl("small", { cls: "mod-muted", text: `${last ? `Last ${fmtDate(last.date)}` : "First time"} → today ${loadText(loads, s)}` });
		}
		onChooseSuggestion(s) { resolve(s); }
		onClose() { setTimeout(() => resolve(null), 0); }
	}
	const m = new SplitModal(app);
	m.setPlaceholder("Which superset day?");
	m.open();
});
if (!split) return;

const supersets = P.supersetsOf(config, split);
const { loads: flipped, last } = P.nextLoads(config, split, sessions);
const loads = await new Promise((resolve) => {
	const m = new Modal(app);
	const chosen = { ...flipped };
	let ok = false;
	m.titleEl.setText(split.label);
	m.contentEl.createEl("p", { text: `Superset pairs: ${shape(split)}.` });
	if (last) m.contentEl.createEl("p", { cls: "mod-muted", text: `Last time (${fmtDate(last.date)}): ${loadText(last.loads, split)}` });
	for (const { groups: [a, b] } of supersets) {
		new Setting(m.contentEl).setName(`Heavy today: ${label(a)} or ${label(b)}`).setDesc("The other one goes light")
			.addDropdown((d) => {
				[a, b].forEach((g) => d.addOption(g, `${label(g)}${flipped[g] === "heavy" ? " (flipped from last time)" : ""}`));
				d.setValue(flipped[a] === "heavy" ? a : b).onChange((v) => {
					chosen[a] = v === a ? "heavy" : "light";
					chosen[b] = v === b ? "heavy" : "light";
				});
			});
	}
	new Setting(m.contentEl).addButton((b) => b.setButtonText("Plan workout").setCta().onClick(() => { ok = true; m.close(); }));
	m.onClose = () => resolve(ok ? chosen : null);
	m.open();
});
if (!loads) return;

if (list(fm.workout_plan).length) {
	const replace = await new Promise((resolve) => {
		const m = new Modal(app);
		let ok = false;
		m.titleEl.setText("Replace today's plan?");
		m.contentEl.createEl("p", { text: "Sets you already logged stay in the log." });
		new Setting(m.contentEl)
			.addButton((b) => b.setButtonText("Replace").setWarning().onClick(() => { ok = true; m.close(); }))
			.addButton((b) => b.setButtonText("Cancel").onClick(() => m.close()));
		m.onClose = () => resolve(ok);
		m.open();
	});
	if (!replace) return;
}

// ── Plan ───────────────────────────────────────────────────────────────────
const picks = {};
for (const { groups, pairs } of supersets) {
	for (const g of groups) {
		picks[g] = P.pickExercises({ config, split, groupKey: g, load: loads[g], count: pairs, library, dbCandidates, logs, sessions, today }).exercises;
	}
}
const imported = [];
for (const g of split.groups) {
	for (const e of picks[g] ?? []) {
		if (!e.fromDb) continue;
		const { file: f } = await lib.createNote(e.entry);
		e.name = f.basename;
		imported.push(f.basename);
	}
}
const plan = P.buildPlan({ config, split, loads, picks, logs, today, inc });
const stretches = P.pickStretches(config, split.groups, sessions);

await ensureBlocks(file);
await app.fileManager.processFrontMatter(file, (f) => {
	f.workout_split = split.id;
	f.workout_load = loads;
	f.workout_plan = plan;
	f.planned_exercises = plan.map((p) => `[[${p.exercise}]]`);
	f.stretch_plan = stretches;
});
new Notice(`${split.label}: ${plan.length} exercises planned${imported.length ? `. Imported ${imported.join(", ")}` : ""}`, 6000);

// Older daily notes don't have the plan/stretching blocks yet: add them.
async function ensureBlocks(f) {
	const loader = 'const run = async (script, args) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, args); };';
	const planBlock = ["```js-engine", loader, 'return await run("Scripts/workoutPlan.js", { path: context.file.path, component });', "```", ""].join("\n");
	const stretchBlock = ["## 🧘 Stretching", "", "```js-engine", loader, 'return await run("Scripts/stretchPlan.js", { path: context.file.path, component });', "```", "", ""].join("\n");
	await app.vault.process(f, (text) => {
		if (!text.includes("Scripts/workoutPlan.js")) {
			text = /^## 🏋️ Training\n\n?/m.test(text) ? text.replace(/^## 🏋️ Training\n\n?/m, (h) => `## 🏋️ Training\n\n${planBlock}\n`) : `${text}\n## 🏋️ Training\n\n${planBlock}`;
		}
		if (!text.includes("Scripts/stretchPlan.js")) {
			text = /^## Notes$/m.test(text) ? text.replace(/^## Notes$/m, `${stretchBlock}## Notes`) : `${text}\n${stretchBlock}`;
		}
		return text;
	});
}
