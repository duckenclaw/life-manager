// Exercise Pool dashboard (Dashboards/Exercise Pool.md): every exercise the planner can choose from,
// by split → muscle group → focus muscle, with a checkbox per exercise. Unticking sets `in_plan: false`
// in the exercise note, so Plan workout and Swap skip it; ticking removes the property again.
// Grouping follows the planner exactly (Scripts/lib/planner.js groupOf), so what you see is what it picks from.
//
// Called from a js-engine block with args = { component }. Returns an HTMLElement.

const { Notice } = obsidian;
const run = async (script, a) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, a); };
const P = await run("Scripts/lib/planner.js");
const FOLDER = app.plugins.plugins["workout-planner"]?.settings?.exerciseFolderPath ?? "Training/Exercises";
const list = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
const lower = (s) => String(s ?? "").toLowerCase();
const small = (el) => { el.style.fontSize = "var(--font-ui-smaller)"; return el; };

const root = createDiv({ cls: "exercise-pool" });
root.style.cssText = "display:flex;flex-direction:column;gap:6px;";

// Last logged date per exercise (loaded once; the pool view doesn't need live updates for it).
const lastDone = new Map();
try {
	const logs = (await window.WorkoutPlannerAPI?.getWorkoutLogs({})) ?? [];
	for (const l of logs) {
		const d = window.moment(l.timestamp ? Number(l.timestamp) : l.date).format("YYYY-MM-DD");
		const k = lower(l.exercise);
		if (!lastDone.has(k) || lastDone.get(k) < d) lastDone.set(k, d);
	}
} catch (e) { console.error(e); }

async function setInPlan(file, on) {
	await app.fileManager.processFrontMatter(file, (f) => { if (on) delete f.in_plan; else f.in_plan = false; });
}

async function render() {
	const config = JSON.parse(await app.vault.adapter.read("Scripts/trainingConfig.json"));
	const excludedNames = new Set((config.excludeExercises ?? []).map(lower));
	const today = window.moment().format("YYYY-MM-DD");
	const todayFile = app.vault.getAbstractFileByPath(`Daily/${today}.md`);
	const todayPlan = new Set(list(todayFile && app.metadataCache.getFileCache(todayFile)?.frontmatter?.workout_plan).map((p) => lower(p.exercise)));

	const exercises = app.vault.getMarkdownFiles()
		.filter((f) => f.path.startsWith(`${FOLDER}/`) && !f.path.startsWith(`${FOLDER}/Archive/`) && !excludedNames.has(lower(f.basename)))
		.map((file) => {
			const m = app.metadataCache.getFileCache(file)?.frontmatter ?? {};
			return { file, name: file.basename, primary: list(m.primary_muscles), focus: list(m.focus_muscles).map(lower), equipment: list(m.equipment), category: lower(m.category ?? "strength"), on: m.in_plan !== false };
		})
		.filter((e) => !config.excludeCategories.includes(e.category))
		.sort((a, b) => a.name.localeCompare(b.name));

	root.empty();
	const inPool = exercises.filter((e) => e.on).length;
	small(root.createDiv({ cls: "mod-muted", text: `${inPool} of ${exercises.length} exercises in the pool. Untick an exercise to keep it out of Plan workout and Swap; tick it to bring it back.` }));

	const placed = new Set();
	const row = (parent, e, region) => {
		const r = parent.createDiv();
		r.style.cssText = `display:flex;align-items:baseline;gap:8px;padding:2px 0;${e.on ? "" : "opacity:0.55;"}`;
		const box = r.createEl("input", { type: "checkbox", attr: { "aria-label": `${e.name} in plan` } });
		box.checked = e.on;
		box.onchange = async () => {
			box.disabled = true;
			try {
				await setInPlan(e.file, box.checked);
				// Taking out the last exercise of a focus muscle: the planner fills that slot from the group's other ones.
				if (!box.checked && region && !exercises.some((x) => x !== e && x.on && x.focus[0] === region && placed.has(x))) {
					new Notice(`No ${region} exercise left in the pool: that slot will use another focus muscle of the group.`);
				}
			} finally { box.disabled = false; }
		};
		const a = r.createEl("a", { text: e.name, cls: "internal-link", href: e.name });
		a.onclick = (ev) => { ev.preventDefault(); app.workspace.openLinkText(e.name, "", ev.ctrlKey || ev.metaKey); };
		const also = e.focus.slice(1).filter((f) => f !== region);
		const last = lastDone.get(lower(e.name));
		const meta = [e.equipment.join(", "), also.length ? `also ${also.join(", ")}` : "", last ? `last ${last}` : "never logged", todayPlan.has(lower(e.name)) ? "📅 in today's plan" : ""].filter(Boolean).join(" · ");
		small(r.createSpan({ cls: "mod-muted", text: meta }));
	};

	for (const split of config.splits) {
		const supersets = P.supersetsOf(config, split);
		const pairsOf = (g) => supersets.find((s) => s.groups.includes(g))?.pairs ?? 0;
		root.createEl("h2", { text: split.label });
		small(root.createDiv({ cls: "mod-muted", text: supersets.map((s) => `${s.pairs} pairs: ${s.groups.map((g) => config.groups[g]?.label ?? g).join(" + ")}`).join(" · ") }));

		for (const key of split.groups) {
			const group = config.groups[key];
			const banned = (group.excludeWords ?? []).map(lower);
			const mine = exercises.filter((e) => P.groupOf(config, split, e) === key && !banned.some((w) => lower(e.name).includes(w)));
			mine.forEach((e) => placed.add(e));
			const on = mine.filter((e) => e.on).length;
			const pairs = pairsOf(key);
			// A block runs `pairs` exercises for a fortnight, then all of them change: 2 × pairs rotates without repeats.
			const need = pairs * 2;
			const card = root.createDiv();
			card.style.cssText = "border:1px solid var(--background-modifier-border);border-radius:8px;padding:8px 10px;margin-bottom:6px;";
			const head = card.createDiv();
			head.createEl("strong", { text: `${group.label} ` });
			small(head.createSpan({ cls: "mod-muted", text: `${on} in pool · ${pairs} per session · ${on >= need ? `✅ rotates fully every fortnight` : on >= pairs ? `🔸 ${need} needed to swap every exercise each fortnight; some will repeat` : `⚠️ fewer than ${pairs}: sessions will be short or import from the database`}` }));

			const regions = (group.focus ?? []).map(lower);
			for (const region of regions) {
				const here = mine.filter((e) => e.focus[0] === region);
				const n = here.filter((e) => e.on).length;
				const sec = card.createDiv();
				sec.style.cssText = "margin-top:6px;";
				const title = sec.createDiv();
				title.createSpan({ text: `🎯 ${region} ` });
				const flag = group.coverFocus === false ? "" : n === 0 ? " ⚠️ none" : n < 2 ? " 🔸 no substitute" : " ✅";
				small(title.createSpan({ cls: "mod-muted", text: `${n}/${here.length}${flag}${config.focusInfo?.[region] ? ` · ${config.focusInfo[region]}` : ""}` }));
				const body = sec.createDiv();
				body.style.cssText = "padding-left:14px;";
				if (!here.length) small(body.createDiv({ cls: "mod-muted", text: "No exercise has this as its main focus yet." }));
				for (const e of here) row(body, e, region);
			}
			const untagged = mine.filter((e) => !regions.includes(e.focus[0]));
			if (untagged.length) {
				const sec = card.createDiv();
				sec.style.cssText = "margin-top:6px;";
				sec.createDiv({ text: "No focus muscle (used only when the group has nothing else; add focus_muscles in the note)" });
				const body = sec.createDiv();
				body.style.cssText = "padding-left:14px;";
				for (const e of untagged) row(body, e, null);
			}
		}
	}

	const loose = exercises.filter((e) => !placed.has(e));
	if (loose.length) {
		root.createEl("h2", { text: "Not in any group" });
		small(root.createDiv({ cls: "mod-muted", text: "The planner never picks these: their muscles or focus muscles don't match a group in Scripts/trainingConfig.json." }));
		for (const e of loose) {
			const r = root.createDiv();
			const a = r.createEl("a", { text: e.name, cls: "internal-link", href: e.name });
			a.onclick = (ev) => { ev.preventDefault(); app.workspace.openLinkText(e.name, "", ev.ctrlKey || ev.metaKey); };
			small(r.createSpan({ cls: "mod-muted", text: ` · ${[...e.focus, ...e.primary].join(", ") || "no muscles"}` }));
		}
	}
}

await render();
let pending = null;
const refresh = () => { clearTimeout(pending); pending = setTimeout(() => render().catch(console.error), 150); };
args.component?.registerEvent(app.metadataCache.on("changed", (f) => { if (f.path.startsWith(`${FOLDER}/`) || f.path.startsWith("Daily/")) refresh(); }));
args.component?.registerEvent(app.vault.on("rename", refresh));
args.component?.registerEvent(app.vault.on("delete", refresh));
args.component?.registerEvent(app.vault.on("modify", (f) => { if (f.path === "Scripts/trainingConfig.json") refresh(); }));
return root;
