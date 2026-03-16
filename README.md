# begat

Deterministic, infinite genealogy from a single integer. Every NPC has stable parents, traits, birth/death dates, and a family tree — all computed on the fly from their id, with zero storage.

## How it works

The entire population descends from two ancestors (id `0` and `1`). Each pair produces 4 children. Mates are shuffled across lineages via a deterministic permutation, so the gene pool mixes naturally. ~5% of NPCs have a different biological father than their family father (deterministic, hash-based).

You define the world rules — trait types, how genes blend, who exists — and `begat` handles the rest.

## Usage

```typescript
import { NPC, type Settings } from "./src/NPC.ts"

type Traits = {
  hairColor: { r: number; g: number; b: number }
  lastName: string
  strength: number
}

const settings: Settings<Traits> = {
  adam: { hairColor: { r: 90, g: 60, b: 30 }, lastName: "Eden", strength: 12 },
  eve: { hairColor: { r: 210, g: 170, b: 130 }, lastName: "Dawn", strength: 10 },

  // Override specific NPCs
  traits(id) {
    if (id === 42n) return { lastName: "Blackwood" }
    return {}
  },

  // How parent traits combine — per key
  blendRule(key) {
    if (key === "lastName") return "father"       // patrilineal
    if (key === "hairColor") return (m, f) => {   // average RGB
      const mc = m as Traits["hairColor"], fc = f as Traits["hairColor"]
      return { r: (mc.r + fc.r) / 2, g: (mc.g + fc.g) / 2, b: (mc.b + fc.b) / 2 }
    }
    return "average"                               // default for numbers
  },

  // Birth/death as opaque bigints — you decide the unit
  lifespan(id, gen) {
    const birth = gen * 25n + (id % 15n)
    return { birth, death: birth + 60n + (id % 30n) }
  },

  // Who actually gets born
  exists(_id, npc) {
    const mother = npc.bioMother
    if (mother && mother.traits.infertile) return false
    return true
  },

  bioFather: () => null, // explicit paternity overrides (on top of built-in drift)
}

const barny = new NPC(settings, 42n)

barny.lastName              // "Blackwood" (overridden)
barny.strength              // inherited, blended from ancestors
barny.hairColor             // { r: ..., g: ..., b: ... }
barny.bioMother!.lastName   // determined by lineage
barny.famFather!.lastName   // the father he grew up with
barny.bioFather!.lastName   // might differ (~5% chance)
barny.birth                 // deterministic bigint
barny.exists                // true (unless an ancestor was infertile)
barny.children              // his 4 structural children
barny.livingChildren        // only the ones that exist
barny.lineage               // [[mother, father], ...] back to the origin

// Iterate an entire generation
for (const npc of NPC.generation(settings, 8n)) {
  // 512 NPCs, all deterministic, all with full family trees
}
```

## Key concepts

- **Traits are generic** — `NPC<T>` where `T` is whatever shape you want. Numbers, strings, objects, all fine.
- **Proxy access** — trait keys are properties on the NPC: `npc.lastName` instead of `npc.traits.lastName`.
- **`blendRule`** — per-key strategy: `"average"`, `"mother"`, `"father"`, or a custom function.
- **`exists`** — caller-defined rules for who gets born. Nonexistence cascades to all descendants.
- **Mate shuffling** — deterministic cross-lineage pairing prevents inbreeding. By gen 4, 75%+ of pairings are cross-lineage.
- **Bio vs fam father** — `famFather` is the structural partner. `bioFather` may differ via settings override or built-in ~5% drift.
- **Everything is a bigint** — NPC ids can be astronomically large. The math scales to any generation depth.

## License

Apache-2.0
