import { strict as assert } from "node:assert"
import { NPC, type Settings } from "../src/NPC.ts"

type NumTraits = Record<string, number>

/** Simple settings: plain averaging, everyone exists */
function defaultSettings(
  traitsFn: (id: bigint) => Partial<NumTraits> = () => ({})
): Settings<NumTraits> {
  return {
    adam: {},
    eve: {},
    traits: traitsFn,
    bioFather: () => null,
    lifespan(id, gen) {
      const birth = gen * 30n + id % 20n
      return { birth, death: birth + 60n + id % 30n }
    },
    exists: () => true,
  }
}

// --- Generation assignment ---

console.log("generation assignment")
{
  const s = defaultSettings()
  assert.equal(new NPC(s, 0n).generation, 0n)
  assert.equal(new NPC(s, 1n).generation, 0n)
  assert.equal(new NPC(s, 2n).generation, 1n)
  assert.equal(new NPC(s, 5n).generation, 1n)
  assert.equal(new NPC(s, 6n).generation, 2n)
  assert.equal(new NPC(s, 13n).generation, 2n)
  assert.equal(new NPC(s, 14n).generation, 3n)
  assert.equal(new NPC(s, 29n).generation, 3n)
}

// --- Gender ---

console.log("gender: even=female, odd=male")
{
  const s = defaultSettings()
  assert.equal(new NPC(s, 0n).isFemale, true)
  assert.equal(new NPC(s, 1n).isFemale, false)
  assert.equal(new NPC(s, 2n).isFemale, true)
  assert.equal(new NPC(s, 3n).isFemale, false)
}

// --- Structural parentage ---

console.log("Adam and Eve have no parents")
{
  const s = defaultSettings()
  assert.equal(new NPC(s, 0n).bioMother, null)
  assert.equal(new NPC(s, 0n).famFather, null)
  assert.equal(new NPC(s, 0n).bioFather, null)
  assert.equal(new NPC(s, 1n).bioMother, null)
  assert.equal(new NPC(s, 1n).famFather, null)
  assert.equal(new NPC(s, 1n).bioFather, null)
}

console.log("gen 1 children: mother is Adam(0), father is Eve(1)")
{
  // Gen 0 has only 1 pair, so shuffle can't change anything
  const s = defaultSettings()
  for (const id of [2n, 3n, 4n, 5n]) {
    const npc = new NPC(s, id)
    assert.equal(npc.bioMother!.id, 0n, `NPC ${id} mother should be 0`)
    assert.equal(npc.famFather!.id, 1n, `NPC ${id} famFather should be 1`)
  }
}

console.log("parents are always from the previous generation")
{
  const s = defaultSettings()
  for (let gen = 1n; gen <= 5n; gen++) {
    for (const npc of NPC.generation(s, gen)) {
      const mother = npc.bioMother!
      const father = npc.famFather!
      assert.equal(mother.generation, gen - 1n, `mother of ${npc.id} in wrong gen`)
      assert.equal(father.generation, gen - 1n, `father of ${npc.id} in wrong gen`)
      assert.equal(mother.isFemale, true, `mother of ${npc.id} should be female`)
      assert.equal(father.isFemale, false, `father of ${npc.id} should be male`)
    }
  }
}

console.log("siblings share the same mother and famFather")
{
  const s = defaultSettings()
  // Each group of 4 consecutive children shares parents
  for (let gen = 1n; gen <= 4n; gen++) {
    const npcs = [...NPC.generation(s, gen)]
    for (let i = 0; i < npcs.length; i += 4) {
      const mother = npcs[i].bioMother!.id
      const father = npcs[i].famFather!.id
      for (let j = 1; j < 4; j++) {
        assert.equal(npcs[i + j].bioMother!.id, mother)
        assert.equal(npcs[i + j].famFather!.id, father)
      }
    }
  }
}

// --- Mate shuffle: cross-lineage pairing ---

console.log("shuffle: mates are a permutation (each male paired with exactly one female)")
{
  const s = defaultSettings()
  for (let gen = 2n; gen <= 6n; gen++) {
    const fathers = new Set<bigint>()
    const npcs = [...NPC.generation(s, gen)]
    // Check every pair of siblings — collect their famFather
    for (let i = 0; i < npcs.length; i += 4) {
      fathers.add(npcs[i].famFather!.id)
    }
    const numPairs = npcs.length / 4
    // Each father should be unique (permutation)
    assert.equal(fathers.size, numPairs, `gen ${gen}: fathers should be a permutation`)
  }
}

console.log("shuffle: most mates in gen 3+ are NOT siblings of the mother")
{
  const s = defaultSettings()
  let crossLineage = 0
  let total = 0
  for (let gen = 3n; gen <= 7n; gen++) {
    for (const npc of NPC.generation(s, gen)) {
      if (npc.id % 4n !== 0n) continue // only check first child of each group
      const mother = npc.bioMother!
      const father = npc.famFather!
      // If father were mother's sibling, they'd share the same bioMother
      if (mother.bioMother!.id !== father.bioMother!.id) crossLineage++
      total++
    }
  }
  const rate = crossLineage / total
  assert.ok(rate > 0.5, `only ${(rate * 100).toFixed(1)}% cross-lineage, expected majority`)
}

// --- Children ---

console.log("children: Adam/Eve have 4 children (2,3,4,5)")
{
  const s = defaultSettings()
  const adam = new NPC(s, 0n)
  assert.deepEqual(adam.children.map(c => c.id), [2n, 3n, 4n, 5n])
}

console.log("children: both parents get the same children")
{
  const s = defaultSettings()
  for (let gen = 0n; gen <= 4n; gen++) {
    for (const npc of NPC.generation(s, gen)) {
      if (!npc.isFemale) continue
      const female = npc
      // Find her mate via any child's famFather
      const kid = female.children[0]
      const mate = kid.famFather!
      assert.deepEqual(
        female.children.map(c => c.id),
        mate.children.map(c => c.id),
        `pair (${female.id}, ${mate.id}) should share children`
      )
    }
  }
}

console.log("children: round-trip — child's parents match")
{
  const s = defaultSettings()
  for (let gen = 0n; gen <= 4n; gen++) {
    for (const npc of NPC.generation(s, gen)) {
      if (!npc.isFemale) continue
      for (const child of npc.children) {
        assert.equal(child.bioMother!.id, npc.id)
        assert.equal(child.famFather!.id, npc.children[0].famFather!.id)
      }
    }
  }
}

console.log("livingChildren: filters out non-existent children")
{
  const s = defaultSettings()
  const adam = new NPC(s, 0n)
  const childIds = adam.children.map(c => c.id)
  const blocked = new Set([childIds[0], childIds[2]])
  const s2: Settings<NumTraits> = {
    ...s,
    exists(id) { return !blocked.has(id) },
  }
  const adam2 = new NPC(s2, 0n)
  const living = adam2.livingChildren
  assert.equal(living.length, 2)
  for (const child of living) {
    assert.ok(!blocked.has(child.id))
  }
}

// --- NPC.generation() ---

console.log("NPC.generation: correct count and generation")
{
  const s = defaultSettings()
  const gen2 = [...NPC.generation(s, 2n)]
  assert.equal(gen2.length, 8)
  for (const npc of gen2) {
    assert.equal(npc.generation, 2n)
  }
  const gen0 = [...NPC.generation(s, 0n)]
  assert.equal(gen0.length, 2)
  assert.equal(gen0[0].id, 0n)
  assert.equal(gen0[1].id, 1n)
}

// --- bioFather: settings override ---

console.log("settings.bioFather overrides structural father")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    bioFather(id) { return id === 6n ? 99n : null },
  }
  const npc = new NPC(s, 6n)
  assert.equal(npc.bioFather!.id, 99n)
  assert.notEqual(npc.famFather!.id, 99n) // famFather unchanged
}

// --- bioFather drift ---

console.log("~5% of NPCs have a drifted bioFather")
{
  const s = defaultSettings()
  let total = 0
  let drifted = 0
  for (let gen = 2n; gen <= 10n; gen++) {
    for (const npc of NPC.generation(s, gen)) {
      if (npc.famFather!.id !== npc.bioFather!.id) drifted++
      total++
    }
  }
  const rate = drifted / total
  assert.ok(rate > 0.02, `drift rate ${rate} is too low`)
  assert.ok(rate < 0.10, `drift rate ${rate} is too high`)
}

console.log("drifted bioFather is a valid male in the parent generation")
{
  const s = defaultSettings()
  for (let gen = 2n; gen <= 8n; gen++) {
    for (const npc of NPC.generation(s, gen)) {
      const bio = npc.bioFather!
      if (bio.id !== npc.famFather!.id) {
        assert.equal(bio.isFemale, false)
        assert.equal(bio.generation, npc.generation - 1n)
      }
    }
  }
}

// --- Traits ---

console.log("traits: Adam gets adam, Eve gets eve")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10, wis: 14 },
    eve: { str: 16, cha: 12 },
  }
  assert.deepEqual(new NPC(s, 0n).traits, { str: 10, wis: 14 })
  assert.deepEqual(new NPC(s, 1n).traits, { str: 16, cha: 12 })
}

console.log("traits: children inherit blended traits")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10, wis: 14 },
    eve: { str: 16, cha: 12 },
  }
  // Gen 1 all have same parents (Adam/Eve), so all get same blend
  const child = new NPC(s, 2n).traits
  assert.equal(child.str, 13) // (10+16)/2
  assert.equal(child.wis, 14) // only from mother
  assert.equal(child.cha, 12) // only from father
}

console.log("traits: settings.traits overrides inherited")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings((id) => {
      if (id === 2n) return { str: 99 }
      return {}
    }),
    adam: { str: 10 },
    eve: { str: 20 },
  }
  assert.equal(new NPC(s, 2n).traits.str, 99)
}

console.log("traits: blendRule with named strategies")
{
  type T = { str: number; lastName: string }
  const s: Settings<T> = {
    adam: { str: 10, lastName: "Adams" },
    eve: { str: 16, lastName: "Primeval" },
    traits: () => ({}),
    bioFather: () => null,
    blendRule(key) {
      if (key === "lastName") return "father"
      return "average"
    },
    lifespan(id, gen) { return { birth: gen * 30n, death: gen * 30n + 70n } },
    exists: () => true,
  }
  const child = new NPC(s, 2n)
  assert.equal(child.traits.str, 13)
  assert.equal(child.traits.lastName, "Primeval")
}

console.log("traits: blendRule with custom function")
{
  type T = { color: { r: number; g: number; b: number } }
  const s: Settings<T> = {
    adam: { color: { r: 100, g: 50, b: 20 } },
    eve: { color: { r: 200, g: 180, b: 160 } },
    traits: () => ({}),
    bioFather: () => null,
    blendRule: () => (m, f) => {
      const mc = m as T["color"], fc = f as T["color"]
      return { r: (mc.r + fc.r) / 2, g: (mc.g + fc.g) / 2, b: (mc.b + fc.b) / 2 }
    },
    lifespan(id, gen) { return { birth: gen * 30n, death: gen * 30n + 70n } },
    exists: () => true,
  }
  assert.deepEqual(new NPC(s, 2n).traits.color, { r: 150, g: 115, b: 90 })
}

console.log("traits: blend override takes priority over blendRule")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10 },
    eve: { str: 20 },
    blendRule: () => "father",
    blend(_id, mother) { return { ...mother } },
  }
  assert.equal(new NPC(s, 2n).traits.str, 10) // blend says mother wins
}

// --- Lifespan ---

console.log("lifespan: deterministic bigints")
{
  const s = defaultSettings()
  const npc = new NPC(s, 5n)
  assert.equal(typeof npc.birth, "bigint")
  assert.ok(npc.death > npc.birth)
  assert.equal(npc.birth, new NPC(s, 5n).birth)
}

// --- Existence ---

console.log("exists: Adam and Eve always exist")
{
  const s: Settings<NumTraits> = { ...defaultSettings(), exists: () => false }
  assert.equal(new NPC(s, 0n).exists, true)
  assert.equal(new NPC(s, 1n).exists, true)
}

console.log("exists: nonexistence cascades to descendants")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    exists(id) { return id !== 4n },
  }
  assert.equal(new NPC(s, 4n).exists, false)
  // 4's children should not exist
  const kids = new NPC(s, 4n).children
  for (const kid of kids) {
    assert.equal(kid.exists, false, `child ${kid.id} of nonexistent 4 should not exist`)
  }
  assert.equal(new NPC(s, 2n).exists, true)
}

console.log("exists: infertility trait prevents children from existing")
{
  type T = { infertile?: number }
  const s: Settings<T> = {
    adam: {},
    eve: {},
    traits(id) {
      if (id === 2n) return { infertile: 1 }
      return {}
    },
    bioFather: () => null,
    lifespan(id, gen) { return { birth: gen * 30n, death: gen * 30n + 70n } },
    exists(_id, npc) {
      const mother = npc.bioMother
      if (mother && mother.traits.infertile) return false
      return true
    },
  }
  assert.equal(new NPC(s, 2n).exists, true)
  // All of NPC 2's children should not exist
  for (const kid of new NPC(s, 2n).children) {
    assert.equal(kid.exists, false)
  }
}

console.log("exists: nonexistent NPCs still have computable traits")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10 },
    eve: { str: 20 },
    exists(id) { return id !== 6n },
  }
  const npc = new NPC(s, 6n)
  assert.equal(npc.exists, false)
  assert.equal(typeof npc.traits.str, "number")
}

// --- Lineage ---

console.log("lineage traces back to Adam/Eve")
{
  const s = defaultSettings()
  const npc = new NPC(s, 14n)
  const lin = npc.lineage
  // Should end at gen 0
  const last = lin[lin.length - 1]
  assert.equal(last[0].id, 0n) // Adam
  assert.equal(last[1].id, 1n) // Eve
  // Length = generation count
  assert.equal(BigInt(lin.length), npc.generation)
}

console.log("lineage of Adam/Eve is empty")
{
  const s = defaultSettings()
  assert.equal(new NPC(s, 0n).lineage.length, 0)
  assert.equal(new NPC(s, 1n).lineage.length, 0)
}

// --- Large IDs ---

console.log("works with very large bigint IDs")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10 },
    eve: { str: 10 },
  }
  const big = 1n << 64n
  const npc = new NPC(s, big)
  assert.ok(npc.generation > 0n)
  assert.ok(npc.bioMother !== null)
  assert.ok(npc.bioFather !== null)
  assert.equal(npc.bioMother!.generation, npc.generation - 1n)
}

// --- Proxy ---

console.log("proxy: trait keys accessible as properties")
{
  type T = { lastName: string; strength: number }
  const s: Settings<T> = {
    adam: { lastName: "Adams", strength: 10 },
    eve: { lastName: "Primeval", strength: 14 },
    traits: () => ({}),
    bioFather: () => null,
    blendRule(key) { return key === "lastName" ? "father" : "average" },
    lifespan(id, gen) { return { birth: gen * 25n, death: gen * 25n + 75n } },
    exists: () => true,
  }
  const adam = new NPC(s, 0n)
  assert.equal(adam.lastName, "Adams")
  assert.equal(adam.id, 0n) // NPC property still works
  const child = new NPC(s, 3n)
  assert.equal(child.lastName, "Primeval")
  assert.equal(child.bioMother!.lastName, "Adams")
}

console.log("proxy: NPC own properties take priority over trait keys")
{
  type T = { id: number }
  const s: Settings<T> = {
    adam: { id: 999 },
    eve: { id: 888 },
    traits: () => ({}),
    bioFather: () => null,
    lifespan(id, gen) { return { birth: gen * 30n, death: gen * 30n + 70n } },
    exists: () => true,
  }
  assert.equal(new NPC(s, 0n).id, 0n) // NPC.id wins
  assert.equal(new NPC(s, 0n).traits.id, 999) // accessible via .traits
}

console.log("\nAll tests passed!")
