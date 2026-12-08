---
exercise_name: Cable Rope Rear-Delt Rows
exercise_type: strength
tags:
  - rear_delts
  - traps
equipment:
  - cable
primary_muscles:
  - shoulders
secondary_muscles:
  - biceps
  - middle back
focus_muscles:
  - rear delts
level: beginner
category: strength
default_sets: 3
default_reps: 12
default_weight: 0
source: free-exercise-db/Cable_Rope_Rear-Delt_Rows
---
# Cable Rope Rear-Delt Rows

| | |
|---|---|
| 🏋️ Equipment | `INPUT[inlineListSuggester(option(barbell), option(dumbbell), option(machine), option(cable), option(body only), option(kettlebells), option(bands), option(e-z curl bar), option(medicine ball), option(exercise ball), option(foam roll), option(other)):equipment]` |
| 🎯 Primary muscles | `INPUT[inlineListSuggester(option(abdominals), option(abductors), option(adductors), option(biceps), option(calves), option(chest), option(forearms), option(glutes), option(hamstrings), option(lats), option(lower back), option(middle back), option(neck), option(quadriceps), option(shoulders), option(traps), option(triceps)):primary_muscles]` |
| ➕ Secondary muscles | `INPUT[inlineListSuggester(option(abdominals), option(abductors), option(adductors), option(biceps), option(calves), option(chest), option(forearms), option(glutes), option(hamstrings), option(lats), option(lower back), option(middle back), option(neck), option(quadriceps), option(shoulders), option(traps), option(triceps)):secondary_muscles]` |
| 🗺️ Heatmap groups (primary only, max 3) | `INPUT[inlineListSuggester(option(chest), option(back), option(shoulders), option(biceps), option(triceps), option(quads), option(hamstrings), option(glutes), option(calves), option(abs), option(core), option(forearms), option(traps), option(rear_delts)):tags]` |
| 🎯 Focus muscles (planner, main first) | `INPUT[inlineListSuggester(option(upper chest), option(mid chest), option(lower chest), option(lats), option(mid back), option(upper traps), option(biceps long head), option(biceps short head), option(brachialis), option(brachioradialis), option(triceps long head), option(triceps lateral head), option(triceps medial head), option(front delts), option(side delts), option(rear delts), option(rotator cuff), option(upper abs), option(lower abs), option(obliques), option(deep core), option(lower back extension), option(lower back hinge), option(quadratus lumborum), option(quads), option(hamstrings), option(glutes), option(calves)):focus_muscles]` |
| 📋 Default | `INPUT[number:default_sets]` sets × `INPUT[number:default_reps]` reps @ `INPUT[number:default_weight]` kg |
| 📶 Level | `INPUT[inlineSelect(option(beginner), option(intermediate), option(expert)):level]` |

## Progress

```js-engine
const api = window.WorkoutPlannerAPI;
if (!api) return "Install the Workout Planner plugin to see progress.";
const s = await api.getExerciseStats(context.file.basename);
if (!s || !s.totalSets) return "No sets logged yet.";
return engine.markdown.create(`🏆 **PR:** ${s.prWeight} kg × ${s.prReps} · **Sets:** ${s.totalSets} · **Volume:** ${Math.round(s.totalVolume)} kg · **Last:** ${s.lastWorkoutDate ?? "–"}`);
```

```workout-chart
exercise: Cable Rope Rear-Delt Rows
type: weight
dateRange: 90
showTrendLine: true
height: 250
```

```workout-log
exercise: Cable Rope Rear-Delt Rows
limit: 20
```

## Instructions

![Cable Rope Rear-Delt Rows|300](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Rope_Rear-Delt_Rows/0.jpg) ![Cable Rope Rear-Delt Rows|300](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Rope_Rear-Delt_Rows/1.jpg)

1. Sit in the same position on a low pulley row station as you would if you were doing seated cable rows for the back.
2. Attach a rope to the pulley and grasp it with an overhand grip. Your arms should be extended and parallel to the floor with the elbows flared out.
3. Keep your lower back upright and slide your hips back so that your knees are slightly bent. This will be your starting position.
4. Pull the cable attachment towards your upper chest, just below the neck, as you keep your elbows up and out to the sides. Continue this motion as you exhale until the elbows travel slightly behind the back. Tip: Keep your upper arms horizontal, perpendicular to the torso and parallel to the floor throughout the motion.
5. Go back to the initial position where the arms are extended and the shoulders are stretched forward. Inhale as you perform this portion of the movement.
6. Repeat for the recommended amount of repetitions.
