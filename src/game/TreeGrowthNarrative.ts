import { getGrowthStageName, MAX_GROWTH_STAGE } from './TreeCareEngine';

export interface GrowthNarrative {
  stage: number;
  title: string;
  description: string;
  botanicalChange: string;
  careHint: string;
}

const NARRATIVES: GrowthNarrative[] = [
  { stage: 0, title: 'A seed waiting for its season', description: 'Everything begins quietly. The seed holds the blueprint for a future evergreen.', botanicalChange: 'A protected seed coat and the first dormant root tissues.', careHint: 'Keep the soil gently moist, never waterlogged.' },
  { stage: 1, title: 'The first crack', description: 'The seed coat opens and the earliest root tip begins to explore the soil.', botanicalChange: 'A tiny radicle emerges beneath the seed.', careHint: 'Avoid disturbing the small planting spot.' },
  { stage: 2, title: 'Root awakening', description: 'The first root branches begin anchoring the young plant.', botanicalChange: 'Fine root hairs increase the surface area for water uptake.', careHint: 'Maintain even moisture while the root system establishes.' },
  { stage: 3, title: 'A green whisper', description: 'A pale shoot reaches upward and catches its first light.', botanicalChange: 'The stem straightens and the first green tissues become visible.', careHint: 'Give the shoot gentle light and shelter from strong gusts.' },
  { stage: 4, title: 'Two tender needles', description: 'The first paired evergreen leaves open around the growing tip.', botanicalChange: 'Early needle primordia begin to expand.', careHint: 'Keep nutrients balanced rather than overfeeding.' },
  { stage: 5, title: 'The first sprig', description: 'A small central leader forms, giving the seedling its first recognisable conifer shape.', botanicalChange: 'The terminal bud becomes more distinct.', careHint: 'Inspect the tip for healthy, even colour.' },
  { stage: 6, title: 'Tiny evergreen', description: 'The seedling develops a more substantial green crown.', botanicalChange: 'Needle clusters become denser around the central stem.', careHint: 'Water the root zone when the moisture meter falls.' },
  { stage: 7, title: 'A little pine', description: 'The young plant begins to look like a miniature tree.', botanicalChange: 'Short side shoots form around the leader.', careHint: 'Protect the delicate crown from repeated disturbance.' },
  { stage: 8, title: 'The young sapling', description: 'The stem strengthens and the first true branchlets become visible.', botanicalChange: 'Secondary growth begins to thicken the stem.', careHint: 'Keep the root zone clear and check nutrient reserves.' },
  { stage: 9, title: 'First branchlets', description: 'Small branches start to spread outward from the main stem.', botanicalChange: 'Lateral buds extend into short branch axes.', careHint: 'Only prune damaged or clearly unhealthy growth.' },
  { stage: 10, title: 'A fuller crown', description: 'The canopy starts to gain depth as more needle clusters appear.', botanicalChange: 'New shoots fill gaps between early branches.', careHint: 'Watch moisture during sunny spells.' },
  { stage: 11, title: 'The layered sprout', description: 'The tree begins to show the familiar tiered rhythm of an evergreen.', botanicalChange: 'Branch whorls become easier to distinguish.', careHint: 'Keep the soil nutrients balanced for steady growth.' },
  { stage: 12, title: 'The woodland juvenile', description: 'The crown becomes more structured and the trunk gains strength.', botanicalChange: 'Bark texture and branch collars become more pronounced.', careHint: 'Check for early pest activity around new shoots.' },
  { stage: 13, title: 'Branching out', description: 'More lateral growth gives the tree a wider, more natural silhouette.', botanicalChange: 'Secondary twigs begin to form along the branches.', careHint: 'Avoid removing too much healthy foliage at once.' },
  { stage: 14, title: 'The little fir', description: 'The tree now has a recognisable conifer profile and a developing root flare.', botanicalChange: 'The crown begins to fill from the lower tiers upward.', careHint: 'A measured feed can support the next growth phase.' },
  { stage: 15, title: 'A stronger trunk', description: 'The trunk thickens and the branches become more capable of carrying snow.', botanicalChange: 'Woody tissue increases around the main stem.', careHint: 'Inspect after windy weather for damaged branch tips.' },
  { stage: 16, title: 'The shaping evergreen', description: 'The tree develops a more balanced outline with denser, layered foliage.', botanicalChange: 'Fine branchlets and needle rosettes fill out the crown.', careHint: 'Prune selectively to preserve a natural silhouette.' },
  { stage: 17, title: 'The forest wanderer', description: 'A young tree with a confident shape begins to support a richer garden habitat.', botanicalChange: 'More stable branch junctions and broader root spread.', careHint: 'Maintain habitat space around the trunk.' },
  { stage: 18, title: 'The rising pine', description: 'The central leader continues upward while the lower crown broadens.', botanicalChange: 'New terminal buds form along the outer branch tips.', careHint: 'Check that water and nutrients remain available.' },
  { stage: 19, title: 'The budding conifer', description: 'The tree prepares for another flush of extension growth.', botanicalChange: 'Terminal buds become more numerous and defined.', careHint: 'Avoid unnecessary pruning while buds are developing.' },
  { stage: 20, title: 'The woodland guardian', description: 'The evergreen now creates a meaningful canopy and sheltered microhabitat.', botanicalChange: 'Branch tiers and fine twig structure become more complex.', careHint: 'Keep pest pressure low to protect the dense crown.' },
  { stage: 21, title: 'The broadening crown', description: 'The tree gains volume and the canopy becomes more layered.', botanicalChange: 'Outer branchlets extend while inner foliage remains shaded.', careHint: 'Monitor the lower branches for healthy airflow.' },
  { stage: 22, title: 'The deep-rooted pine', description: 'A stronger root flare anchors the expanding crown.', botanicalChange: 'Surface roots and fine feeder roots extend into surrounding soil.', careHint: 'Avoid compacting the soil around the roots.' },
  { stage: 23, title: 'The graceful evergreen', description: 'The mature outline becomes increasingly symmetrical and richly textured.', botanicalChange: 'Needle clusters form a dense, overlapping canopy.', careHint: 'Maintain a stable care routine rather than forcing growth.' },
  { stage: 24, title: 'The snow-kissed fir', description: 'The tree enters its mature phase and begins to carry more seasonal detail.', botanicalChange: 'Mature branch tips and early cone-bearing structures appear.', careHint: 'Watch snow load and avoid letting moisture become excessive.' },
  { stage: 25, title: 'The majestic conifer', description: 'The canopy is now substantial, with clear branch tiers and mature foliage.', botanicalChange: 'Cone-bearing branches become more established.', careHint: 'Inspect the crown after strong wind or heavy snow.' },
  { stage: 26, title: 'The emerald sentinel', description: 'A full evergreen crown provides a calm centrepiece for the garden.', botanicalChange: 'Fine needle layers and bark relief become more pronounced.', careHint: 'Keep pests controlled and protect the root zone.' },
  { stage: 27, title: 'The winter jewel', description: 'Frost and light reveal the many layers of the mature tree.', botanicalChange: 'Seasonal buds, cones and fine branchlets add depth.', careHint: 'Check moisture before watering in cold conditions.' },
  { stage: 28, title: 'The grand Christmas pine', description: 'The tree has a broad, festive silhouette ready for decorations placed by hand.', botanicalChange: 'Mature branches support more elaborate ornament placement.', careHint: 'Place decorations close to branches and keep the apex clear.' },
  { stage: 29, title: 'The radiant evergreen', description: 'The crown reaches its final form, with rich foliage and a mature branching structure.', botanicalChange: 'The outer canopy gains its last fine layers of detail.', careHint: 'Preserve its health with balanced, consistent care.' },
  { stage: 30, title: 'The evergreen masterpiece', description: 'A fully grown evergreen stands at the heart of a living garden ecosystem.', botanicalChange: 'The mature tree combines a stable trunk, layered canopy and cone-bearing branches.', careHint: 'Enjoy the garden, maintain its habitat and keep the tree thriving.' },
];

export function getGrowthNarrative(stageIndex = 0): GrowthNarrative {
  const stage = Math.max(0, Math.min(MAX_GROWTH_STAGE, Math.round(stageIndex)));
  return NARRATIVES[stage] ?? {
    stage,
    title: getGrowthStageName(stage),
    description: 'Your evergreen continues to develop.',
    botanicalChange: 'New growth is being added to the canopy.',
    careHint: 'Continue balanced, regular care.',
  };
}

export function getAllGrowthNarratives(): GrowthNarrative[] {
  return NARRATIVES.map((entry) => ({ ...entry }));
}
