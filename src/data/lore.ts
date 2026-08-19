import type { LoreDef } from '../types';
import { ENEMIES } from './enemies';
import { BOSSES } from './bosses';

// The Codex. Bestiary entries are generated from enemy/boss data; the rest is
// written lore found on lore stones in runs. Warden entries grant boons.

const WRITTEN: LoreDef[] = [
  // ---------------- HISTORY ----------------
  {
    id: 'h-sundering', category: 'history', title: 'The Sundering',
    text: 'Before the count of storms began, the god Aureth stood over Aravel the way weather stands over a field — everywhere, unnoticed, load-bearing. What broke Aureth is not recorded; the oldest songs go silent at that verse on purpose. What is recorded is the sound. Every account, in every dead language, uses the same word for it, and that word does not mean "thunder." It means the noise a promise makes when it stops being kept. The god came apart into ten thousand Echoes, and where the heart had been, something else was left behind. We do not write its name. We write the Null, which means: the place where a name used to be.',
  },
  {
    id: 'h-worldstorm', category: 'history', title: 'The Worldstorm',
    text: 'It crosses the continent east to west on a cycle so exact that calendars are built from it. Scholars argued for centuries whether the Worldstorm is Aureth’s wound, Aureth’s heartbeat, or Aureth’s ghost walking a circuit of what it used to own. The Chorus refuse the argument entirely. Their oldest song calls the storm "the god, still doing its job" — bringing water, bringing glowsilt, bringing the charge that lights the shards. That the same job flattens cities is not, the song notes, the storm’s problem. It was always our task to build leeward.',
  },
  {
    id: 'h-glowshards', category: 'history', title: 'Glowshards',
    text: 'Storm-rain carries glowsilt; glowsilt settles and hardens into shards; shards drink the storm’s charge and hold it as light. An economy, a technology, and a faith all crystallized out of that one fact. A lit shard is currency you can read by. A dun shard is the same coin, asleep. Leave it out in one crossing of the Worldstorm and it wakes again — which is why in Aravel, wealth is not measured in what you hold but in how much of it you dare leave outside.',
  },
  {
    id: 'h-sworn', category: 'history', title: 'The Sworn',
    text: 'When a Great Echo bonds a mortal, the mortal swears. Not to the Echo — with it. The Vow is the channel; conviction is the current. At their height the Sworn numbered some four hundred, organized into orders by the nature of their Echoes, and for an age they were the answer to the question the Null kept asking. Then came the Breaking, and for three hundred years the answer has been silence. You are, as far as anyone in the Last Haven knows, the first new answer.',
  },
  {
    id: 'h-breaking', category: 'history', title: 'The Breaking',
    text: 'Three centuries ago the Null pressed through in force, and the Sworn met it at the Sunken City. The records of that battle are precise about numbers, weather, and formations, and evasive about everything that matters. What is known: the city sank. The orders broke. Some Sworn died; worse, some did not, and fight for the other side still, their blade-forms perfect and their eyes unlit. The Vowhall’s ninth statue has stood with its face turned away ever since, and no living person knows whether that is mourning or accusation.',
  },
  {
    id: 'h-vows', category: 'history', title: 'On the Five Vows',
    text: 'The First Vow is spoken aloud. The Second is spoken meaning it. The Third is the one that costs — the Sworn used to say the first two open the door and the Third walks you through it. Of the Fourth, the archives hold only fragments, all of them about acceptance, none of them comfortable. The Fifth Vow has been spoken, in all of recorded history, by fewer people than you have fingers. The archives do not say what it was. They say what happened to the storm when it was said: it stopped. Once. Briefly. Everywhere.',
  },
  {
    id: 'h-null', category: 'history', title: 'What the Null Wants',
    text: 'Nothing. That is not rhetoric; it is taxonomy. Fire wants fuel, storms want lowlands, even rot wants. The Null is the only force in Aravel that subtracts without appetite. The Hollowed do not eat what they kill. The Nullstorm waters nothing. The black crystal of the wastes keeps the light it catches and gives back no reflection. The scholars who study it longest stop using the word "enemy" and start using the word "absence," and then, usually, they stop writing altogether. The last page of every such notebook is famously, identically blank.',
  },
  {
    id: 'h-lasthaven', category: 'history', title: 'The Last Haven',
    text: 'A hollow mountain on the western rim, fitted out by the old Sworn as a fortress, archive, and promise. Its districts were built to run on bonded light, which is why they went dark at the Breaking and stayed dark: the lamps of the Haven do not burn oil, they burn oaths. Every district you relight is not repair work. It is testimony.',
  },
  // ---------------- ECHOES ----------------
  {
    id: 'ec-nature', category: 'echoes', title: 'On Echoes',
    text: 'Every Echo is a fragment of Aureth, but a god is not made of uniform stuff. Some fragments were the god’s motion, and became the Gale Echoes. Some were its heat, its growth, its shadow. The small ones — motes — are barely more than weather with preferences. The Great Echoes think, remember, and grieve, and what they grieve is being partial: each one is a shard of something that used to be whole, looking for a mortal shaped like the missing edge.',
  },
  {
    id: 'ec-motes', category: 'echoes', title: 'Motes',
    text: 'Gleammotes spiral gold around joy. Dreadmotes pool like black dew where fear is. Painmotes flicker orange at wounds, which makes battlefield medicine easier and battlefield lying harder. They are mindless, harmless, and honest — the world’s emotional weather made visible. Children in the Haven are taught to read a room by its motes before they are taught letters.',
  },
  {
    id: 'ec-sylren', category: 'echoes', title: 'Sylren, the Gale Echo',
    text: 'Sylren was the god’s restlessness. It bonds runners, scouts, and the kind of person who stands at cliff edges on purpose. It speaks rarely and never stands still while doing it. The old Galewardens’ saying: "Sylren does not catch you when you fall. Sylren teaches you to fall forward."',
  },
  {
    id: 'ec-cindral', category: 'echoes', title: 'Cindral, the Ember Echo',
    text: 'Cindral was the god’s heat — the forge kind and the wildfire kind, and it declines to specify which at any given moment. It bonds people who have lost things and refused to be reduced by it. Emberbinders burn terrain, unmake stone, and leave the battlefield different. Cindral considers this honesty: everything is temporary, fire just says so out loud.',
  },
  {
    id: 'ec-thessa', category: 'echoes', title: 'Thessa, the Verdant Echo',
    text: 'Thessa was the god’s patience. It bonds gardeners, healers, and — the archives are clear on this — the truly dangerous ones: people who protect things. A Verdant Warden’s scythe is a farm tool. It was never redesigned for war. Thessa insists the harvest metaphor holds either way.',
  },
  {
    id: 'ec-nyx', category: 'echoes', title: 'Nyx, the Dusk Echo',
    text: 'Nyx was the god’s privacy — the part of Aureth that was never worshipped because it was never seen. It bonds watchers, doubters, and people who are most themselves at the edge of the lamplight. Duskweavers fight with distance and misdirection. Nyx calls this mercy: the enemy you fool goes home. The enemy you meet head-on does not.',
  },
  // ---------------- THE NINE WARDENS ----------------
  { id: 'w-1', category: 'wardens', title: 'Warden Ashal, the First Post', wardenSet: 1,
    text: 'Founder of the watch and author of the First Vow. Her statue faces east, toward the storm, because she held that turning your back on a thing was how it became a monster. Boon of Ashal: the Vowhall lends you a sliver of her endurance.' },
  { id: 'w-2', category: 'wardens', title: 'Warden Corvesh, the Counter', wardenSet: 2,
    text: 'Quartermaster of the old Sworn. He weighed every shard the orders spent and famously refused a king credit. His ledgers survived the Breaking; his statue holds one. Boon of Corvesh: your shards go further.' },
  { id: 'w-3', category: 'wardens', title: 'Warden Imre, the Gate', wardenSet: 3,
    text: 'Builder of the waygates and the pylon network. Imre believed distance was the Null’s oldest ally and spent a lifetime shortening it. Boon of Imre: the pylons remember their maker’s friends.' },
  { id: 'w-4', category: 'wardens', title: 'Warden Sella, the Rain-Reader', wardenSet: 4,
    text: 'She could stand in the warning-wind and tell you the storm’s temper to the minute. Half the shelter-stones on the plains are placed where she said to put them. Boon of Sella: the storm cuts you more kindly.' },
  { id: 'w-5', category: 'wardens', title: 'Warden Dain, the Laugh', wardenSet: 5,
    text: 'The archives record his battles dutifully and his jokes verbatim, which tells you what the archivists thought mattered. Died at the Breaking holding a bridge and, witnesses insist, the punchline. Boon of Dain: joy travels — gleammotes linger near you.' },
  { id: 'w-6', category: 'wardens', title: 'Warden Merava, the Knife', wardenSet: 6,
    text: 'The order’s answer to problems that negotiation had already failed. She spoke all four of her Vows in a single year, which the archives call unprecedented and her contemporaries called alarming. Boon of Merava: your edges bite deeper.' },
  { id: 'w-7', category: 'wardens', title: 'Warden Tolvan, the Root', wardenSet: 7,
    text: 'He planted the leeward orchards and defended them through six crossings without retreating a step. His statue is the only one carved smiling. Boon of Tolvan: what heals you heals a little more.' },
  { id: 'w-8', category: 'wardens', title: 'Warden Isk, the Unseen', wardenSet: 8,
    text: 'The eighth statue is an empty plinth. This is not vandalism. Isk asked for it: a monument to everyone the records forgot. Boon of Isk: the unwatched moment favors you.' },
  { id: 'w-9', category: 'wardens', title: 'The Ninth Warden', wardenSet: 9,
    text: 'The statue’s face is turned away, and the name has been chiseled out — by whom, the Haven does not say. What remains legible is one line of the pedestal: "— and she held the gate longer than hope did." Boon of the Ninth: what was lost lends you what it kept.' },
  // ---------------- FLORA & FAUNA ----------------
  { id: 'f-stonebloom', category: 'flora', title: 'Stonebloom',
    text: 'A flower that grew a shell. It opens violet between storms and snaps shut at footsteps, weather, and — herders swear — criticism. Ground stonebloom shell is the base of stoneskin tonic. The flower inside, eaten fresh, is the base of several regrettable evenings.' },
  { id: 'f-snapvine', category: 'flora', title: 'Snapvine',
    text: 'Groundcover that retracts into the soil when disturbed, unless it is hungry, in which case it does the opposite. The Crysglade’s vine-fields will slow a traveler to a wade. Rule of the glade: if the ground is green, announce yourself.' },
  { id: 'f-crystalhide', category: 'flora', title: 'Crystalhide Crab',
    text: 'A placid, cattle-sized shellback that farms glowshard deposits and wants absolutely nothing from you. Killing one is possible. It drops nothing, proves nothing, and the motes remember. The Chorus have a song about a man who did. It is not flattering.' },
  { id: 'f-skyeel', category: 'flora', title: 'Skyeel',
    text: 'Ribbon-bodied fliers that surf the storm’s leading edge, feeding on charged silt. A sky full of skyeels means the storm is a day out. A sky suddenly empty of them means stop reading this and get to shelter.' },
  { id: 'f-behemoth-husk', category: 'flora', title: 'Behemoth Carapace',
    text: 'When a chasm behemoth sheds, it leaves a shell the size of a granary. The plains-folk quarry them for armor, roofing, and — hollowed out whole — the storm-shelters your life will depend on. Nothing else on the plains stops the wind like the back of something that never learned to fear it.' },
  // ---------------- PLACES ----------------
  { id: 'p-shardplains', category: 'places', title: 'The Shardplains',
    text: 'Flat, ochre, and honest: nothing on the plains pretends to be anything else. The chasms are the Worldstorm’s handwriting, redrafted every few centuries. Bridges here are civic piety — every one was built by someone who needed it once and swore no one else would be caught the same way.' },
  { id: 'p-crysglade', category: 'places', title: 'The Crysglade',
    text: 'Glowsilt fell heavy here once, and a forest chose to become jewelry. The trunks are violet crystal; the light inside them is three hundred years of stored storms. It is the most beautiful place in Aravel and it is carnivorous, which the Chorus consider thematically consistent.' },
  { id: 'p-ruins', category: 'places', title: 'The Sunken City',
    text: 'It had a name before the Breaking; using it now is considered bad luck by the superstitious and bad manners by everyone else. The city sank fighting. Its doors still lock, its keys still turn, and its garrison, in the worst sense, still reports for duty.' },
  { id: 'p-nullwastes', category: 'places', title: 'The Nullwastes',
    text: 'Maps mark the border with a gray line, but you will not need the map. You will know by the quiet. Color, sound, and hope all thin out over the same ten paces. The black crystal formations are not growing. They are the opposite of growing, very slowly, at everything nearby.' },
  { id: 'p-waygates', category: 'places', title: 'The Waygates',
    text: 'Warden Imre’s masterwork: paired arches that fold the distance between them, powered by charged pylons. The network survived the Breaking better than its builders. A gate with all three pylons lit will take you deeper into Aravel — "deeper," the old Sworn noted, being a direction the Null also knows.' },
  { id: 'p-chorus', category: 'places', title: 'The Chorus Roads',
    text: 'The Chorus keep no halls. Their archive is the repertoire, their library card a good singing voice. Every lore-stone you find in the wild is one of theirs — songs too heavy to carry, they say, so they set them down in stone and trust the road to hand them on.' },
];

const BESTIARY: LoreDef[] = [
  ...Object.values(ENEMIES).map((e): LoreDef => ({
    id: `b-${e.id}`, category: 'bestiary', title: e.name, text: e.bestiary,
  })),
  ...BOSSES.map((b): LoreDef => ({
    id: `b-${b.id}`, category: 'bestiary', title: `${b.name} — ${b.title}`, text: b.bestiary,
  })),
];

export const LORE: LoreDef[] = [...WRITTEN, ...BESTIARY];

/** Lore that can appear on lore stones in runs (bestiary unlocks by killing instead). */
export const STONE_LORE_IDS = WRITTEN.map((l) => l.id);

export function loreById(id: string): LoreDef | undefined {
  return LORE.find((l) => l.id === id);
}
