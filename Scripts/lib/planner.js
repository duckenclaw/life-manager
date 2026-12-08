// Pure planning logic for Scripts/planWorkout.js (no Obsidian calls, so it can be tested on its own).
// Returns an object of functions. All dates are local "YYYY-MM-DD" strings.
//
// Data shapes:
//   exercise  { name, primary: [muscle], focus: [focus muscle, main first], equipment: [..], category, mechanic, force, fromDb?, entry? }
//   log       { exercise, date, reps, weight }
//   session   { date, split, loads: {group: "heavy"|"light"}, exercises: [{ exercise, group, focus }], stretches: [name] }
//
// Focus muscles (config.groups[g].focus, exercise notes' focus_muscles) are the parts of a group an
// exercise emphasises, e.g. "triceps lateral head". Each superset slot gets a different one.

const lower = (s) => String(s ?? "").toLowerCase();
const list = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
const focusOf = (e) => list(e?.focus).map(lower);
const mainFocus = (e) => focusOf(e)[0] ?? null;
const groupFocus = (config, g) => (config.groups[g].focus ?? []).map(lower);

// Does the exercise belong to this group? By main focus muscle when tagged, else by primary muscle.
function belongsTo(config, groupKey, exercise) {
	const f = mainFocus(exercise);
	if (f && Object.keys(config.groups).some((g) => groupFocus(config, g).includes(f))) return groupFocus(config, groupKey).includes(f);
	const prim = list(exercise.primary).map(lower);
	return config.groups[groupKey].muscles.some((m) => prim.includes(m));
}

// Which of the split's groups an exercise trains, or null.
function groupOf(config, split, exercise) {
	return split.groups.find((g) => belongsTo(config, g, exercise)) ?? null;
}

// The grouping after the one trained most recently, cycling through config.splits.
function suggestSplit(config, sessions) {
	const last = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).find((s) => s.split);
	const i = last ? config.splits.findIndex((s) => s.id === last.split) : -1;
	return config.splits[(i + 1) % config.splits.length];
}

// The split's superset pairings: [{ groups: [a, b], pairs }]. Older configs without `supersets`
// pair the split's two groups.
function supersetsOf(config, split) {
	return split.supersets ?? [{ groups: split.groups, pairs: split.pairs ?? config.defaultPairs ?? 3 }];
}

// Heavy/light for today, per group: the opposite of that group's last planned load (from any
// grouping, so groups that moved to another day keep alternating). Within a superset one group goes
// heavy and the other light; a group never trained before takes the opposite of its partner.
function nextLoads(config, split, sessions) {
	const byDate = [...sessions].filter((s) => s.loads).sort((a, b) => b.date.localeCompare(a.date));
	const last = byDate.find((s) => s.split === split.id) ?? null;
	const flip = (l) => (l === "heavy" ? "light" : "heavy");
	const loads = {};
	for (const { groups: [a, b] } of supersetsOf(config, split)) {
		const la = byDate.find((s) => s.loads[a])?.loads[a];
		const lb = byDate.find((s) => s.loads[b])?.loads[b];
		loads[a] = la ? flip(la) : lb ? lb : "heavy";
		// Both the same (first time, or edited by hand): alternate from the first group.
		loads[b] = lb && flip(lb) !== loads[a] ? flip(lb) : flip(loads[a]);
	}
	return { loads, last };
}

// Past sessions of one muscle group, newest first:
//   [{ date, exercises: Set(lowercase names, planned + logged), planned: Set | null, focusPlan }]
// `planned` is the group's part of that day's plan; `focusPlan` is true when the plan was made by the
// focus-muscle planner (its entries carry `focus`), which is what block rotation counts.
function groupHistory(config, groupKey, logs, sessions, byName, beforeDate) {
	const inGroup = (name) => {
		const ex = byName.get(lower(name));
		return ex && belongsTo(config, groupKey, ex);
	};
	const byDate = new Map();
	const day = (date) => {
		if (!byDate.has(date)) byDate.set(date, { date, exercises: new Set(), planned: null, focusPlan: false });
		return byDate.get(date);
	};
	for (const l of logs) if (l.date && l.date < beforeDate && inGroup(l.exercise)) day(l.date).exercises.add(lower(l.exercise));
	for (const s of sessions) {
		if (!s.date || s.date >= beforeDate) continue;
		const mine = (s.exercises ?? []).filter((e) => e.group === groupKey || (!e.group && inGroup(e.exercise)));
		if (!mine.length) continue;
		const d = day(s.date);
		d.planned = new Set(mine.map((e) => lower(e.exercise)));
		d.focusPlan = mine.some((e) => e.focus != null);
		for (const n of d.planned) d.exercises.add(n);
	}
	return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

// Same block: at least half of the exercises match (so a swapped exercise doesn't restart the block).
const sameBlock = (a, b) => [...a].filter((x) => b.has(x)).length * 2 >= Math.max(a.size, b.size);

// Picks `count` exercises for one group.
//  • Block rotation: the same exercises run for config.rotateEverySessions sessions of the split
//    (heavy + light, since the load flips every session), then every one is swapped for an exercise
//    not done in the last config.avoidRecentSessions sessions.
//  • Focus coverage: a new block gives each slot a different focus muscle, least recently trained
//    first; with more slots than focus muscles the extra slots take a second exercise for the least
//    recent ones. coverFocus: false (legs) just rotates and only avoids doubling up on one muscle.
//  • Within a focus muscle: least recently used first, compounds preferred (they run heavy and light),
//    then equipment not used yet this session. The free-exercise-db is a last resort, after repeats.
function pickExercises({ config, split, groupKey, load, count, library, dbCandidates, logs, sessions, today, random = Math.random }) {
	const byName = new Map([...library, ...dbCandidates].map((e) => [lower(e.name), e]));
	const group = config.groups[groupKey];
	const excluded = (e) => config.excludeCategories.includes(lower(e.category)) || (config.excludeExercises ?? []).some((n) => lower(n) === lower(e.name));
	const banned = (group.excludeWords ?? []).map(lower);
	const fits = (e) => !excluded(e) && groupOf(config, split, e) === groupKey && !banned.some((w) => lower(e.name).includes(w));
	const pool = library.filter(fits);
	const dbPool = dbCandidates.filter(fits);
	const regions = groupFocus(config, groupKey);
	const cover = group.coverFocus !== false && regions.length > 0;

	const history = groupHistory(config, groupKey, logs, sessions, byName, today);
	const recent = new Set(history.slice(0, config.avoidRecentSessions ?? 2).flatMap((h) => [...h.exercises]));
	const lastUsed = new Map(); // name → most recent date
	const regionLast = new Map(); // focus muscle → most recent date
	for (const h of [...history].reverse()) {
		for (const n of h.exercises) {
			lastUsed.set(n, h.date);
			const f = mainFocus(byName.get(n));
			if (f) regionLast.set(f, h.date);
		}
	}

	const chosen = [];
	const taken = (e) => chosen.some((c) => lower(c.name) === lower(e.name));

	// 1. Same block: repeat the last planned set (load flips), until it has run rotateEverySessions times.
	const planned = history.filter((h) => h.planned);
	const latest = planned[0];
	let streak = 0;
	if (latest?.focusPlan) for (const h of planned) { if (h.focusPlan && sameBlock(h.planned, latest.planned)) streak++; else break; }
	const repeating = !!latest?.focusPlan && streak < (config.rotateEverySessions ?? 2);
	if (repeating) {
		const keep = pool.filter((e) => latest.planned.has(lower(e.name)));
		// Fewer pairs than last time: keep one per focus muscle first.
		const firsts = keep.filter((e, i) => !keep.slice(0, i).some((k) => mainFocus(k) && mainFocus(k) === mainFocus(e)));
		for (const e of [...firsts, ...keep.filter((e) => !firsts.includes(e))].slice(0, count)) chosen.push({ ...e, kept: true });
	}

	// 2. Fill the open slots (a whole new block, or exercises that disappeared / extra pairs).
	const order = regions
		.map((r) => ({ r, d: regionLast.get(r) ?? "", x: random() }))
		.sort((a, b) => a.d.localeCompare(b.d) || a.x - b.x)
		.map((o) => o.r);
	// Targets: every uncovered focus muscle once, then extra rounds for the 4th pair etc. Extra slots
	// go to the focus muscles with the most exercises, so small ones keep a substitute for next block.
	const targets = [];
	if (cover) {
		const covered = chosen.map(mainFocus);
		const depth = (r) => pool.filter((e) => mainFocus(e) === r).length;
		const deepest = [...order].sort((a, b) => depth(b) - depth(a));
		targets.push(...order.filter((r) => !covered.includes(r)).map((region) => ({ region, extra: false })));
		while (targets.length < count) targets.push(...deepest.map((region) => ({ region, extra: true })));
	}

	const score = (cands) => {
		// Least recently used gets up to +1 (never used counts as oldest).
		const byAge = [...cands].sort((a, b) => (lastUsed.get(lower(a.name)) ?? "").localeCompare(lastUsed.get(lower(b.name)) ?? ""));
		const usedEq = new Set(chosen.flatMap((c) => list(c.equipment).map(lower)));
		const usedFocus = chosen.map(mainFocus).filter(Boolean);
		return cands.map((e) => {
			let s = random() * 0.5;
			s += byAge.length > 1 ? 1 - byAge.indexOf(e) / (byAge.length - 1) : 1;
			if (e.mechanic === "compound") s += 1.5;
			if (!list(e.equipment).map(lower).some((x) => usedEq.has(x))) s += 0.5;
			if (!cover && mainFocus(e) && usedFocus.includes(mainFocus(e))) s -= 1.5;
			return { e, s };
		}).sort((a, b) => b.s - a.s)[0]?.e;
	};
	const tiersFor = ({ region, extra }) => {
		const free = pool.filter((e) => !taken(e));
		const fresh = free.filter((e) => !recent.has(lower(e.name)));
		const stale = free.filter((e) => recent.has(lower(e.name)));
		const main = (xs) => xs.filter((e) => mainFocus(e) === region);
		const any = (xs) => xs.filter((e) => focusOf(e).includes(region));
		// A slot's own focus muscle comes first. Extra slots (more pairs than focus muscles) would
		// rather take any fresh exercise than repeat one from the last block.
		const tiers = !region ? [] : extra ? [main(fresh), any(fresh), fresh] : [main(fresh), any(fresh), main(stale), any(stale)];
		const untouched = (xs) => xs.filter((e) => !mainFocus(e) || !chosen.some((c) => mainFocus(c) === mainFocus(e)));
		// Repeating one of your own exercises beats importing a new one: the database only fills a group
		// whose pool (Dashboards/Exercise Pool.md) has nothing left at all.
		tiers.push(untouched(fresh), fresh, stale, dbPool.filter((e) => !taken(e) && !recent.has(lower(e.name))));
		return tiers;
	};

	while (chosen.length < count) {
		const slot = (cover && targets.shift()) || { region: null, extra: false };
		const pick = tiersFor(slot).map(score).find(Boolean);
		if (!pick) break;
		// Record the focus muscle this slot actually trains.
		const trains = slot.region && focusOf(pick).includes(slot.region) ? slot.region : mainFocus(pick);
		chosen.push({ ...pick, ...(trains ? { target: trains } : {}) });
	}

	// Compounds first: they need the most energy.
	const rank = (e) => (e.mechanic === "compound" ? 0 : 1);
	return { exercises: chosen.sort((a, b) => rank(a) - rank(b)), lastDate: history[0]?.date ?? null, repeating };
}

const round = (w, inc) => Math.max(0, Math.round(w / inc) * inc);

// Target weight from the exercise's most recent logged session (Epley e1RM).
function target(exerciseName, load, config, logs, today, inc = 2.5) {
	const L = config.loads[load];
	const sets = logs.filter((l) => lower(l.exercise) === lower(exerciseName) && l.date < today);
	if (!sets.length) return { weight: null, last: null };
	const lastDate = sets.map((l) => l.date).sort().at(-1);
	const last = sets.filter((l) => l.date === lastDate);
	const lastText = last.map((l) => `${l.weight}×${l.reps}`).join(", ");
	const maxW = Math.max(...last.map((l) => Number(l.weight) || 0));
	if (!maxW) return { weight: 0, last: lastText, lastDate };
	const e1rm = Math.max(...last.map((l) => (Number(l.weight) || 0) * (1 + (Number(l.reps) || 0) / 30)));
	let weight = round(e1rm / (1 + L.repsMax / 30), inc);
	// Last session was already at this load and every set hit the top of the range: progress.
	const top = last.filter((l) => Number(l.weight) === maxW);
	const reps = top.map((l) => Number(l.reps) || 0);
	const sameLoad = load === "heavy" ? Math.max(...reps) <= 8 : Math.min(...reps) >= 10;
	if (sameLoad) weight = reps.every((r) => r >= L.repsMax) ? maxW + inc : maxW;
	return { weight, last: lastText, lastDate };
}

// One plan entry: the slot's exercise with sets, reps and target weight for the group's load.
function planEntry({ config, slot, exercise, group, load, logs, today, inc, kept }) {
	const L = config.loads[load];
	const t = target(exercise.name, load, config, logs, today, inc);
	return {
		slot, exercise: exercise.name, group, load,
		sets: L.sets, reps: `${L.repsMin}-${L.repsMax}`, weight: t.weight, last: t.last ?? "",
		// `focus` marks the plan as made by the focus planner (block rotation reads it back).
		focus: exercise.target ?? mainFocus(exercise) ?? "",
		...(kept ? { kept: true } : {}),
	};
}

// Superset pairs: A1/A2, B1/B2, … one exercise from each group of a superset; the next superset of
// the split continues the letters (arms A–D, then abs + lower back E–F).
function buildPlan({ config, split, loads, picks, logs, today, inc }) {
	const plan = [];
	let letter = 0;
	for (const { groups: [g1, g2] } of supersetsOf(config, split)) {
		const n = Math.max(picks[g1]?.length ?? 0, picks[g2]?.length ?? 0);
		for (let i = 0; i < n; i++, letter++) {
			const pair = String.fromCharCode(65 + letter);
			[g1, g2].forEach((g, j) => {
				const e = picks[g]?.[i];
				if (e) plan.push(planEntry({ config, slot: `${pair}${j + 1}`, exercise: e, group: g, load: loads[g], logs, today, inc, kept: e.kept }));
			});
		}
	}
	return plan;
}

// Alternatives for one plan slot, in the order the swap button cycles through them: the same focus
// muscle first, then exercises that also train it, then the rest of the group. Within each tier,
// exercises not done in the last sessions and compounds come first. Exercises already in today's plan
// (other than the slot's own) are left out.
function swapOptions({ config, split, groupKey, focus, current, plan, library, logs, sessions, today }) {
	const byName = new Map(library.map((e) => [lower(e.name), e]));
	const group = config.groups[groupKey];
	const excluded = (e) => config.excludeCategories.includes(lower(e.category)) || (config.excludeExercises ?? []).some((n) => lower(n) === lower(e.name));
	const banned = (group.excludeWords ?? []).map(lower);
	const pool = library.filter((e) => !excluded(e) && groupOf(config, split, e) === groupKey && !banned.some((w) => lower(e.name).includes(w)));
	const recent = new Set(groupHistory(config, groupKey, logs, sessions, byName, today).slice(0, config.avoidRecentSessions ?? 2).flatMap((h) => [...h.exercises]));
	const f = lower(focus);
	const tier = (e) => (f && mainFocus(e) === f ? 0 : f && focusOf(e).includes(f) ? 1 : 2);
	return pool
		.map((e) => ({ e, k: [tier(e), recent.has(lower(e.name)) ? 1 : 0, e.mechanic === "compound" ? 0 : 1, e.name] }))
		.sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.k[3].localeCompare(b.k[3]))
		.map(({ e }) => e)
		.filter((e) => lower(e.name) === lower(current) || !plan.some((p) => lower(p.exercise) === lower(e.name)));
}

// The next exercise for the swap button. The walk is anchored on the slot's originally planned
// exercise: every other option in swapOptions order (same focus muscle first), then back to the
// original. So repeated clicks visit each option once and the best matches come first.
function nextSwap(options, current, original = current) {
	const walk = [...options.filter((e) => lower(e.name) !== lower(original)), ...options.filter((e) => lower(e.name) === lower(original))];
	if (!walk.length) return null;
	const i = walk.findIndex((e) => lower(e.name) === lower(current));
	return walk[(i + 1) % walk.length];
}

// Targeted stretches, least recently used first: `perGroup` per group on a two-group day; days with
// more groups spread the same total (at least 1 each).
function pickStretches(config, groups, sessions, random = Math.random) {
	const lastUsed = new Map();
	for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) for (const n of s.stretches ?? []) lastUsed.set(n, s.date);
	const per = Math.max(1, Math.round((config.stretching.perGroup * 2) / groups.length));
	const out = [];
	for (const g of groups) {
		const options = (config.stretching.targeted[g] ?? []).filter((n) => !out.includes(n) && !config.stretching.fullBody.includes(n));
		options.map((n) => ({ n, s: lastUsed.get(n) ?? "", r: random() }))
			.sort((a, b) => a.s.localeCompare(b.s) || a.r - b.r)
			.slice(0, per)
			.forEach(({ n }) => out.push(n));
	}
	return out;
}

return { groupOf, belongsTo, supersetsOf, suggestSplit, nextLoads, groupHistory, pickExercises, target, planEntry, buildPlan, swapOptions, nextSwap, pickStretches };
