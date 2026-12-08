// Training dashboard: how many exercises in the pool (in_plan not false) train each focus muscle of each group.
// The planner needs 2+ per focus muscle so every slot has a substitute when the block rotates.
// Focus muscles: Scripts/trainingConfig.json (groups.*.focus); exercises: focus_muscles in each note.

const run = async (script, a) => { const code = await app.vault.adapter.read(script); const F = Object.getPrototypeOf(async function () {}).constructor; return new F("app", "obsidian", "args", code)(app, obsidian, a); };
const config = JSON.parse(await app.vault.adapter.read("Scripts/trainingConfig.json"));
const P = await run("Scripts/lib/planner.js");
const folder = app.plugins.plugins["workout-planner"]?.settings?.exerciseFolderPath ?? "Training/Exercises";
const list = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
const excluded = new Set((config.excludeExercises ?? []).map((n) => n.toLowerCase()));

const library = app.vault.getMarkdownFiles()
	.filter((f) => f.path.startsWith(`${folder}/`) && !f.path.startsWith(`${folder}/Archive/`) && !excluded.has(f.basename.toLowerCase()))
	.filter((f) => app.metadataCache.getFileCache(f)?.frontmatter?.in_plan !== false)
	.map((f) => {
		const m = app.metadataCache.getFileCache(f)?.frontmatter ?? {};
		return { name: f.basename, primary: list(m.primary_muscles), focus: list(m.focus_muscles), category: String(m.category ?? "strength").toLowerCase() };
	})
	.filter((e) => !config.excludeCategories.includes(e.category));

const link = (n) => `[[${n}]]`;
const rows = ["| Group | Focus muscle | # | Exercises (★ main focus) |", "|---|---|---|---|"];
const untagged = [];
for (const [key, g] of Object.entries(config.groups)) {
	const mine = library.filter((e) => P.belongsTo(config, key, e));
	for (const region of g.focus ?? []) {
		const main = mine.filter((e) => String(e.focus[0] ?? "").toLowerCase() === region);
		const also = mine.filter((e) => !main.includes(e) && e.focus.map((x) => String(x).toLowerCase()).includes(region));
		const n = main.length;
		const flag = g.coverFocus === false ? "" : n < 2 ? " 🔸" : " ✅";
		rows.push(`| ${g.label} | ${region} | ${n}${flag} | ${[...main.map((e) => `★ ${link(e.name)}`), ...also.map((e) => link(e.name))].join(", ")} |`);
	}
	untagged.push(...mine.filter((e) => !e.focus.length).map((e) => `${link(e.name)} (${g.label})`));
}
let out = rows.join("\n");
out += untagged.length
	? `\n\n🔸 **No focus muscle yet** (only used when a group has nothing else): ${untagged.join(", ")}. Add \`focus_muscles\` in the note.`
	: "\n\nEvery exercise has a focus muscle.";
return out;
