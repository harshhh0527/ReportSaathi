import assert from 'node:assert';
import fs from 'node:fs';

const allergens = JSON.parse(fs.readFileSync('src/lib/wellbeing/allergens.json', 'utf8'));
const foods = JSON.parse(fs.readFileSync('src/lib/wellbeing/foods.json', 'utf8')).foods;
const exercises = JSON.parse(fs.readFileSync('src/lib/wellbeing/exercises.json', 'utf8')).exercises;

function expand(selected, custom = []) {
  const set = new Set();
  for (const id of selected) {
    if (id === 'none') continue;
    set.add(id);
    for (const c of (allergens.crossReactivity[id] || [])) set.add(c);
  }
  return { set, custom: custom.map(c => c.toLowerCase()) };
}

function matches(item, expanded) {
  const tags = new Set([...(item.allergenTags || []), ...(item.exposureTags || [])]);
  for (const id of expanded.set) {
    if (tags.has(id)) return id;
  }
  const text = [item.name, ...(item.ingredientKeywords || [])].join(' ').toLowerCase();
  for (const g of allergens.groups) {
    for (const a of g.items) {
      if (!expanded.set.has(a.id)) continue;
      for (const syn of a.synonyms) {
        if (text.includes(syn.toLowerCase())) return syn;
      }
    }
  }
  for (const c of expanded.custom) {
    if (text.includes(c)) return c;
  }
  return null;
}

// 1. Peanut excludes peanut AND tree_nuts (cross-reactivity)
const peanutExp = expand(['peanut']);
assert.ok(peanutExp.set.has('tree_nuts'), 'Peanut should cross-react with tree_nuts');
const walnuts = foods.find(f => f.id === 'walnuts');
assert.ok(matches(walnuts, peanutExp), 'Walnuts must be excluded when peanut is selected');

// 2. Latex excludes resistance_band AND banana/avocado/kiwi
const latexExp = expand(['latex']);
const band = exercises.find(e => e.id === 'resistance_band');
const banana = foods.find(f => f.id === 'banana');
assert.ok(matches(band, latexExp), 'Latex resistance band must be excluded');
assert.ok(matches(banana, latexExp), 'Banana must be excluded due to latex cross-reactivity');

// 3. Milk synonym excludes dahi/curd, paneer, ghee
const milkExp = expand(['milk']);
const curd = foods.find(f => f.id === 'curd');
const paneer = foods.find(f => f.id === 'paneer');
assert.ok(matches(curd, milkExp), 'Curd (Dahi) must be excluded by milk');
assert.ok(matches(paneer, milkExp), 'Paneer must be excluded by milk');

console.log('✅ ALL WELLBEING UNIT TESTS PASSED!');
