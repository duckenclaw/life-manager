// Loads everything the training planner works from, shared by Scripts/planWorkout.js and
// Scripts/swapExercise.js:
//   config     Scripts/trainingConfig.json
//   library    exercise notes in Training/Exercises (not Archive/, not config.excludeExercises,
//              not notes with in_plan: false, set from Dashboards/Exercise Pool.md)
//   dbCandidates  free-exercise-db entries that could be auto-imported (only with { withDb: true })
//   sessions   earlier daily notes with a plan (before `today`)
//   logs       logged sets from Workout Planner, with local dates
//
//   const data = await run("Scripts/lib/trainingData.js", { today: "2026-12-08", withDb: true });

const { Notice } = obsidian;
const run = async (script, a) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, a); };
const DAILY = "Daily";
const today = args?.today ?? window.moment().format("YYYY-MM-DD");
const meta = (f) => app.metadataCache.getFileCache(f)?.frontmatter ?? {};
const list = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);

const config = JSON.parse(await app.vault.adapter.read("Scripts/trainingConfig.json"));
const P = await run("Scripts/lib/planner.js");
const lib = await run("Scripts/lib/exerciseDb.js");
const inc = Number(app.plugins.plugins["workout-planner"]?.settings?.weightIncrement) || 2.5;

// ── History: earlier daily notes with a plan ───────────────────────────────
const sessions = app.vault.getMarkdownFiles()
	.filter((f) => f.path.startsWith(`${DAILY}/`) && /^\d{4}-\d{2}-\d{2}$/.test(f.basename) && f.basename < today)
	.map((f) => ({ f, m: meta(f) }))
	.filter(({ m }) => m.workout_split || m.stretch_plan)
	.map(({ f, m }) => ({
		date: f.basename,
		split: m.workout_split ?? null,
		loads: m.workout_load ?? null,
		exercises: list(m.workout_plan).map((p) => ({ exercise: p.exercise, group: p.group, focus: p.focus ?? null })),
		stretches: list(m.stretch_plan),
	}));

// ── Exercise library (+ database candidates) ──────────────────────────────
let db = [];
try { db = await lib.load(); } catch (e) { new Notice(`Exercise database unavailable (${e.message}); using your library only.`); }
const dbById = new Map(db.map((x) => [x.id, x]));
const dbByName = new Map(db.map((x) => [lib.safeName(x.name).toLowerCase(), x]));
const excludedNames = new Set((config.excludeExercises ?? []).map((n) => n.toLowerCase()));
// Training/Exercises/Archive holds replaced exercises that still have logged history: never planned.
const notes = app.vault.getMarkdownFiles()
	.filter((f) => f.path.startsWith(`${lib.FOLDER}/`) && !f.path.startsWith(`${lib.FOLDER}/Archive/`) && !excludedNames.has(f.basename.toLowerCase()));
// in_plan: false (toggled on the Exercise Pool dashboard) keeps a note out of plans and swaps.
const library = notes
	.filter((f) => meta(f).in_plan !== false)
	.map((f) => {
		const m = meta(f);
		const src = String(m.source ?? "");
		const entry = (src.startsWith("free-exercise-db/") && dbById.get(src.slice(17))) || dbByName.get(f.basename.toLowerCase());
		return {
			name: f.basename, primary: list(m.primary_muscles), focus: list(m.focus_muscles), equipment: list(m.equipment),
			category: m.category ?? entry?.category ?? "strength", mechanic: entry?.mechanic ?? null, force: entry?.force ?? null,
		};
	});
// Every note counts here, so an exercise you took out of the pool is never re-imported from the database.
const inLibrary = new Set(notes.map((f) => f.basename.toLowerCase()));
const dbCandidates = !args?.withDb ? [] : db
	.filter((x) => !inLibrary.has(lib.safeName(x.name).toLowerCase()) && !excludedNames.has(lib.safeName(x.name).toLowerCase()))
	.filter((x) => config.autoImportEquipment.includes(x.equipment ?? "body only") && config.autoImportLevels.includes(x.level))
	.filter((x) => !(config.autoImportExcludeWords ?? []).some((w) => x.name.toLowerCase().includes(w)))
	.map((x) => ({ name: lib.safeName(x.name), primary: x.primaryMuscles, equipment: x.equipment ? [x.equipment] : [], category: x.category, mechanic: x.mechanic, force: x.force, fromDb: true, entry: x }));

// ── Logged sets (local dates) ──────────────────────────────────────────────
const api = window.WorkoutPlannerAPI;
const logs = ((api && (await api.getWorkoutLogs({}).catch(() => []))) ?? []).map((l) => ({
	exercise: l.exercise, reps: Number(l.reps) || 0, weight: Number(l.weight) || 0,
	date: window.moment(l.timestamp ? Number(l.timestamp) : l.date).format("YYYY-MM-DD"),
}));

return { config, P, lib, inc, today, sessions, library, dbCandidates, logs };
