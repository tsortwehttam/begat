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
  assert.equal(new NPC(s, 0n).generation, 0n, "Adam is gen 0")
  assert.equal(new NPC(s, 1n).generation, 0n, "Eve is gen 0")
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
  assert.equal(new NPC(s, 100n).isFemale, true)
  assert.equal(new NPC(s, 101n).isFemale, false)
}

// --- Structural parentage (bioMother / famFather) ---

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

console.log("gen 1 children all have Adam(0) and Eve(1) as parents")
{
  const s = defaultSettings()
  for (const id of [2n, 3n, 4n, 5n]) {
    const npc = new NPC(s, id)
    assert.equal(npc.bioMother!.id, 0n, `NPC ${id} mother should be 0`)
    assert.equal(npc.famFather!.id, 1n, `NPC ${id} famFather should be 1`)
  }
}

console.log("gen 2 parentage: (2,3) and (4,5) each have 4 children")
{
  const s = defaultSettings()
  for (const id of [6n, 7n, 8n, 9n]) {
    const npc = new NPC(s, id)
    assert.equal(npc.bioMother!.id, 2n)
    assert.equal(npc.famFather!.id, 3n)
  }
  for (const id of [10n, 11n, 12n, 13n]) {
    const npc = new NPC(s, id)
    assert.equal(npc.bioMother!.id, 4n)
    assert.equal(npc.famFather!.id, 5n)
  }
}

console.log("gen 3 parentage spot checks")
{
  const s = defaultSettings()
  assert.equal(new NPC(s, 14n).bioMother!.id, 6n)
  assert.equal(new NPC(s, 14n).famFather!.id, 7n)
  assert.equal(new NPC(s, 21n).bioMother!.id, 8n)
  assert.equal(new NPC(s, 21n).famFather!.id, 9n)
  assert.equal(new NPC(s, 26n).bioMother!.id, 12n)
  assert.equal(new NPC(s, 26n).famFather!.id, 13n)
}

// --- Siblings share parents ---

console.log("siblings share the same parents")
{
  const s = defaultSettings()
  const a = new NPC(s, 6n)
  const b = new NPC(s, 9n)
  assert.equal(a.bioMother!.id, b.bioMother!.id)
  assert.equal(a.famFather!.id, b.famFather!.id)
}

// --- Children ---

console.log("children: Adam/Eve have 4 children (2,3,4,5)")
{
  const s = defaultSettings()
  const adam = new NPC(s, 0n)
  const kids = adam.children
  assert.equal(kids.length, 4)
  assert.deepEqual(kids.map(c => c.id), [2n, 3n, 4n, 5n])
}

console.log("children: pair (2,3) has children (6,7,8,9)")
{
  const s = defaultSettings()
  assert.deepEqual(new NPC(s, 2n).children.map(c => c.id), [6n, 7n, 8n, 9n])
  // Both members of the pair get the same children
  assert.deepEqual(new NPC(s, 3n).children.map(c => c.id), [6n, 7n, 8n, 9n])
}

console.log("children: pair (4,5) has children (10,11,12,13)")
{
  const s = defaultSettings()
  assert.deepEqual(new NPC(s, 4n).children.map(c => c.id), [10n, 11n, 12n, 13n])
}

console.log("children: round-trip — child's parents match the parent")
{
  const s = defaultSettings()
  const parent = new NPC(s, 6n)
  for (const child of parent.children) {
    assert.equal(child.bioMother!.id, 6n)
    assert.equal(child.famFather!.id, 7n)
  }
}

console.log("livingChildren: filters out non-existent children")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    exists(id) { return id !== 6n && id !== 8n },
  }
  const parent = new NPC(s, 2n)
  const living = parent.livingChildren
  assert.deepEqual(living.map(c => c.id), [7n, 9n])
}

// --- NPC.generation() iterator ---

console.log("NPC.generation: iterates all NPCs in a generation")
{
  const s = defaultSettings()
  const gen2 = [...NPC.generation(s, 2n)]
  assert.equal(gen2.length, 8) // 2^(2+1) = 8
  assert.equal(gen2[0].id, 6n)
  assert.equal(gen2[7].id, 13n)
  for (const npc of gen2) {
    assert.equal(npc.generation, 2n)
  }
}

console.log("NPC.generation: gen 0 yields Adam and Eve")
{
  const s = defaultSettings()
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
  assert.equal(npc.famFather!.id, 3n)
  assert.equal(npc.bioFather!.id, 99n)
  assert.equal(new NPC(s, 7n).bioFather!.id, 3n)
}

// --- bioFather drift: ~5% rate ---

console.log("~5% of NPCs have a drifted bioFather")
{
  const s = defaultSettings()
  let total = 0
  let drifted = 0
  for (let gen = 2n; gen <= 10n; gen++) {
    const start = (1n << (gen + 1n)) - 2n
    const size = 1n << (gen + 1n)
    for (let i = start; i < start + size; i++) {
      const npc = new NPC(s, i)
      if (npc.famFather!.id !== npc.bioFather!.id) drifted++
      total++
    }
  }
  const rate = drifted / total
  assert.ok(rate > 0.02, `drift rate ${rate} is too low`)
  assert.ok(rate < 0.10, `drift rate ${rate} is too high`)
}

// --- Drifted father is a valid male in parent generation ---

console.log("drifted bioFather is a valid male in the parent generation")
{
  const s = defaultSettings()
  for (let gen = 2n; gen <= 8n; gen++) {
    const start = (1n << (gen + 1n)) - 2n
    const size = 1n << (gen + 1n)
    for (let i = start; i < start + size; i++) {
      const npc = new NPC(s, i)
      const bio = npc.bioFather!
      if (bio.id !== npc.famFather!.id) {
        assert.equal(bio.isFemale, false, `bioFather ${bio.id} should be male`)
        assert.equal(bio.generation, npc.generation - 1n, `bioFather ${bio.id} should be in parent gen`)
      }
    }
  }
}

// --- Traits: adam/eve ---

console.log("traits: Adam gets adam traits, Eve gets eve traits")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10, wis: 14 },
    eve: { str: 16, cha: 12 },
  }
  assert.deepEqual(new NPC(s, 0n).traits, { str: 10, wis: 14 })
  assert.deepEqual(new NPC(s, 1n).traits, { str: 16, cha: 12 })
}

console.log("traits: settings.traits can override adam/eve")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings((id) => {
      if (id === 0n) return { wis: 99 }
      return {}
    }),
    adam: { str: 10, wis: 14 },
    eve: { str: 16 },
  }
  const adam = new NPC(s, 0n).traits
  assert.equal(adam.str, 10)
  assert.equal(adam.wis, 99) // overridden
}

// --- Traits: default blend (averaging) ---

console.log("traits: default blend averages numeric traits")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10, wis: 14 },
    eve: { str: 16, cha: 12 },
  }
  const child = new NPC(s, 2n).traits
  assert.equal(child.str, 13) // (10+16)/2
  assert.equal(child.wis, 14) // only from mother
  assert.equal(child.cha, 12) // only from father
}

// --- Traits: blendRule ---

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
    lifespan(id, gen) {
      return { birth: gen * 30n, death: gen * 30n + 70n }
    },
    exists: () => true,
  }
  const child = new NPC(s, 2n)
  assert.equal(child.traits.str, 13)
  assert.equal(child.traits.lastName, "Primeval") // from father

  const child2 = new NPC(s, 3n)
  assert.equal(child2.traits.lastName, "Primeval")
}

console.log("traits: blendRule with 'mother' strategy")
{
  type T = { eyeColor: string }
  const s: Settings<T> = {
    adam: { eyeColor: "blue" },
    eve: { eyeColor: "brown" },
    traits: () => ({}),
    bioFather: () => null,
    blendRule: () => "mother",
    lifespan(id, gen) {
      return { birth: gen * 30n, death: gen * 30n + 70n }
    },
    exists: () => true,
  }
  assert.equal(new NPC(s, 2n).traits.eyeColor, "blue") // Adam(0) is mother (even=female)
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
      const mc = m as T["color"]
      const fc = f as T["color"]
      return { r: (mc.r + fc.r) / 2, g: (mc.g + fc.g) / 2, b: (mc.b + fc.b) / 2 }
    },
    lifespan(id, gen) {
      return { birth: gen * 30n, death: gen * 30n + 70n }
    },
    exists: () => true,
  }
  assert.deepEqual(new NPC(s, 2n).traits.color, { r: 150, g: 115, b: 90 })
}

// --- Traits: full blend override still works ---

console.log("traits: blend override takes priority over blendRule")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10 },
    eve: { str: 20 },
    blendRule: () => "father",
    blend(_id, mother) { return { ...mother } },
  }
  // blend says use mother, blendRule says father — blend wins
  assert.equal(new NPC(s, 2n).traits.str, 10)
}

console.log("traits: settings.traits overrides inherited traits")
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

// --- Traits: rich typed example ---

console.log("traits: full typed example with mixed strategies")
{
  type GameTraits = {
    hairColor: { r: number; g: number; b: number }
    lastName: string
    strength: number
  }

  const s: Settings<GameTraits> = {
    adam: { hairColor: { r: 100, g: 50, b: 20 }, lastName: "Adams", strength: 10 },
    eve: { hairColor: { r: 200, g: 180, b: 160 }, lastName: "Primeval", strength: 14 },
    traits(id) {
      if (id === 2n) return { lastName: "Smith" }
      return {}
    },
    bioFather: () => null,
    blendRule(key) {
      if (key === "lastName") return "father"
      if (key === "hairColor") return (m, f) => {
        const mc = m as GameTraits["hairColor"]
        const fc = f as GameTraits["hairColor"]
        return { r: (mc.r + fc.r) / 2, g: (mc.g + fc.g) / 2, b: (mc.b + fc.b) / 2 }
      }
      return "average"
    },
    lifespan(id, gen) {
      return { birth: gen * 25n, death: gen * 25n + 75n }
    },
    exists: () => true,
  }

  const child = new NPC(s, 3n) // no override
  assert.equal(child.traits.lastName, "Primeval")
  assert.equal(child.traits.strength, 12)
  assert.deepEqual(child.traits.hairColor, { r: 150, g: 115, b: 90 })

  const child2 = new NPC(s, 2n) // override lastName
  assert.equal(child2.traits.lastName, "Smith")
  assert.equal(child2.traits.strength, 12) // still inherited
}

// --- Lifespan ---

console.log("lifespan: birth and death are deterministic bigints")
{
  const s = defaultSettings()
  const npc = new NPC(s, 5n)
  assert.equal(typeof npc.birth, "bigint")
  assert.equal(typeof npc.death, "bigint")
  assert.ok(npc.death > npc.birth)
  assert.equal(npc.birth, new NPC(s, 5n).birth)
  assert.equal(npc.death, new NPC(s, 5n).death)
}

console.log("lifespan: different NPCs get different lifespans")
{
  const s = defaultSettings()
  const a = new NPC(s, 6n)
  const b = new NPC(s, 7n)
  assert.ok(a.birth !== b.birth || a.death !== b.death)
}

// --- Existence ---

console.log("exists: Adam and Eve always exist")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    exists: () => false,
  }
  assert.equal(new NPC(s, 0n).exists, true)
  assert.equal(new NPC(s, 1n).exists, true)
}

console.log("exists: everyone exists by default")
{
  const s = defaultSettings()
  assert.equal(new NPC(s, 2n).exists, true)
  assert.equal(new NPC(s, 13n).exists, true)
  assert.equal(new NPC(s, 29n).exists, true)
}

console.log("exists: settings.exists can prevent an NPC from existing")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    exists(id) { return id !== 4n },
  }
  assert.equal(new NPC(s, 4n).exists, false)
  assert.equal(new NPC(s, 2n).exists, true)
}

console.log("exists: nonexistence cascades to descendants")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    exists(id) { return id !== 4n },
  }
  assert.equal(new NPC(s, 4n).exists, false)
  assert.equal(new NPC(s, 10n).exists, false)
  assert.equal(new NPC(s, 11n).exists, false)
  assert.equal(new NPC(s, 12n).exists, false)
  assert.equal(new NPC(s, 13n).exists, false)
  assert.equal(new NPC(s, 22n).exists, false)
  assert.equal(new NPC(s, 29n).exists, false)
  assert.equal(new NPC(s, 2n).exists, true)
  assert.equal(new NPC(s, 6n).exists, true)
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
    lifespan(id, gen) {
      return { birth: gen * 30n, death: gen * 30n + 70n }
    },
    exists(_id, npc) {
      const mother = npc.bioMother
      if (mother && mother.traits.infertile) return false
      return true
    },
  }
  assert.equal(new NPC(s, 2n).exists, true)
  assert.equal(new NPC(s, 6n).exists, false)
  assert.equal(new NPC(s, 7n).exists, false)
  assert.equal(new NPC(s, 14n).exists, false) // cascade
  assert.equal(new NPC(s, 4n).exists, true)
  assert.equal(new NPC(s, 10n).exists, true)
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
  assert.equal(npc.traits.str, 15)
}

// --- Lineage ---

console.log("lineage traces back to Adam/Eve")
{
  const s = defaultSettings()
  const lin = new NPC(s, 14n).lineage
  assert.equal(lin.length, 3)
  assert.equal(lin[0][0].id, 6n)
  assert.equal(lin[0][1].id, 7n)
  assert.equal(lin[1][0].id, 2n)
  assert.equal(lin[1][1].id, 3n)
  assert.equal(lin[2][0].id, 0n)
  assert.equal(lin[2][1].id, 1n)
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

// --- Proxy: trait properties accessible directly on NPC ---

console.log("proxy: trait keys accessible as properties")
{
  type GameTraits = {
    hairColor: { r: number; g: number; b: number }
    lastName: string
    strength: number
  }

  const s: Settings<GameTraits> = {
    adam: { hairColor: { r: 100, g: 50, b: 20 }, lastName: "Adams", strength: 10 },
    eve: { hairColor: { r: 200, g: 180, b: 160 }, lastName: "Primeval", strength: 14 },
    traits: () => ({}),
    bioFather: () => null,
    blendRule(key) {
      if (key === "lastName") return "father"
      if (key === "hairColor") return (m, f) => {
        const mc = m as GameTraits["hairColor"]
        const fc = f as GameTraits["hairColor"]
        return { r: (mc.r + fc.r) / 2, g: (mc.g + fc.g) / 2, b: (mc.b + fc.b) / 2 }
      }
      return "average"
    },
    lifespan(id, gen) {
      return { birth: gen * 25n, death: gen * 25n + 75n }
    },
    exists: () => true,
  }

  const adam = new NPC(s, 0n)
  assert.equal(adam.lastName, "Adams")
  assert.equal(adam.strength, 10)
  assert.deepEqual(adam.hairColor, { r: 100, g: 50, b: 20 })

  const child = new NPC(s, 3n)
  assert.equal(child.lastName, "Primeval")
  assert.equal(child.strength, 12)
  assert.deepEqual(child.hairColor, { r: 150, g: 115, b: 90 })

  // NPC properties still work
  assert.equal(adam.id, 0n)
  assert.equal(adam.generation, 0n)
  assert.equal(child.bioMother!.id, 0n)
}

console.log("proxy: 'in' operator works for trait keys")
{
  const s: Settings<NumTraits> = {
    ...defaultSettings(),
    adam: { str: 10, wis: 14 },
    eve: { str: 16, wis: 8 },
  }
  const npc = new NPC(s, 0n)
  assert.ok("str" in npc)
  assert.ok("wis" in npc)
  assert.ok("id" in npc)
  assert.ok(!("nonexistent" in npc))
}

console.log("proxy: NPC own properties take priority over trait keys")
{
  // Pathological case: trait named "id"
  type T = { id: number }
  const s: Settings<T> = {
    adam: { id: 999 },
    eve: { id: 888 },
    traits: () => ({}),
    bioFather: () => null,
    lifespan(id, gen) {
      return { birth: gen * 30n, death: gen * 30n + 70n }
    },
    exists: () => true,
  }
  const npc = new NPC(s, 0n)
  assert.equal(npc.id, 0n) // NPC.id wins, not traits.id
  assert.equal(npc.traits.id, 999) // still accessible via .traits
}

console.log("proxy: works on NPCs returned from bioMother/bioFather/children")
{
  type T = { lastName: string }
  const s: Settings<T> = {
    adam: { lastName: "Adams" },
    eve: { lastName: "Primeval" },
    traits: () => ({}),
    bioFather: () => null,
    blendRule: () => "father",
    lifespan(id, gen) {
      return { birth: gen * 30n, death: gen * 30n + 70n }
    },
    exists: () => true,
  }
  const child = new NPC(s, 2n)
  assert.equal(child.lastName, "Primeval")
  assert.equal(child.bioMother!.lastName, "Adams")
  assert.equal(child.famFather!.lastName, "Primeval")
  assert.equal(child.children[0].lastName, "Primeval") // inherited from father
}

console.log("\nAll tests passed!")
