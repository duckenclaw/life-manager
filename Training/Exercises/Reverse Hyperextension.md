---
exercise_name: Reverse Hyperextension
exercise_type: strength
tags:
  - hamstrings
equipment:
  - machine
primary_muscles:
  - hamstrings
secondary_muscles:
  - calves
  - glutes
focus_muscles:
  - lower back extension
level: intermediate
category: strength
default_sets: 3
default_reps: 10
default_weight: 0
source: free-exercise-db/Reverse_Hyperextension
---
# Reverse Hyperextension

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
exercise: Reverse Hyperextension
type: weight
dateRange: 90
showTrendLine: true
height: 250
```

```workout-log
exercise: Reverse Hyperextension
limit: 20
```

## Instructions

![Reverse Hyperextension|300](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Reverse_Hyperextension/0.jpg) ![Reverse Hyperextension|300](https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Reverse_Hyperextension/1.jpg)

1. Place your feet between the pads after loading an appropriate weight. Lay on the top pad, allowing your hips to hang off the back, while grasping the handles to hold your position.
2. To begin the movement, flex the hips, pulling the legs forward.
3. Reverse the motion by extending the hips, kicking the leg back. It is very important not to over-extend the hip on this movement, stopping short of your full range of motion.
4. Return by again flexing the hip, pulling the carriage forward as far as you can.
5. Repeat for the desired number of repetitions.
