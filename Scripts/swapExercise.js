// "Swap" button in the plan view (Scripts/workoutPlan.js): replaces one planned exercise with the
// next similar one. Order: same focus muscle first, then exercises that also train it, then the rest
// of the group; not-recently-done and compound exercises first. Clicking again keeps walking the list
// (and wraps around), so you can step through every option. Exercises already in today's plan are skipped.
// Sets, reps and load stay; the target weight is recalculated for the new exercise.
//
// args = { path: daily note path, slot: "B2" }

const { Notice } = obsidian;
const run = async (script, a) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, a); };
const list = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);

const file = app.vault.getAbstractFileByPath(args.path);
const fm = app.metadataCache.getFileCache(file)?.frontmatter ?? {};
const plan = list(fm.workout_plan);
const i = plan.findIndex((p) => p.slot === args.slot);
if (i < 0) { new Notice(`Slot ${args.slot} isn't in today's plan.`); return; }
const current = plan[i];

const { config, P, inc, today, sessions, library, logs } = await run("Scripts/lib/trainingData.js", { today: file.basename });
const split = config.splits.find((s) => s.id === fm.workout_split) ?? { id: fm.workout_split, groups: Object.keys(fm.workout_load ?? {}) };
// The focus muscle the slot was planned for stays the reference while you keep swapping.
const slotFocus = String(current.slot_focus ?? current.focus ?? "").toLowerCase();

const options = P.swapOptions({ config, split, groupKey: current.group, focus: slotFocus, current: current.exercise, plan, library, logs, sessions, today });
// The exercise the planner originally put in this slot anchors the walk through the options.
const original = current.slot_original ?? current.exercise;
const next = P.nextSwap(options, current.exercise, original);
if (!next || next.name.toLowerCase() === String(current.exercise).toLowerCase()) {
	new Notice(`No other ${config.groups[current.group]?.label ?? current.group} exercise to swap to.`);
	return;
}

const focus = list(next.focus).map((f) => String(f).toLowerCase());
const entry = P.planEntry({
	config, slot: current.slot, group: current.group, load: current.load, logs, today, inc,
	exercise: { ...next, target: slotFocus && focus.includes(slotFocus) ? slotFocus : focus[0] },
});
if (slotFocus) entry.slot_focus = slotFocus;
entry.slot_original = original;

await app.fileManager.processFrontMatter(file, (f) => {
	const p = list(f.workout_plan);
	const j = p.findIndex((x) => x.slot === args.slot);
	if (j < 0) return;
	p[j] = entry;
	f.workout_plan = p;
	f.planned_exercises = p.map((x) => `[[${x.exercise}]]`);
});
new Notice(`${current.slot}: ${current.exercise} → ${next.name}`);
