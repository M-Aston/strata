// Score bands. Each answer in a prompt belongs to one band; the single rarest
// answer of every prompt is the Core (+100).

export type AnswerTier = 'core' | 'magma' | 'bedrock' | 'clay' | 'topsoil';
export type ResultTier = AnswerTier | 'stalled';

export interface TierInfo {
  id: ResultTier;
  name: string;
  points: number;
  color: string; // chip fill
  shadow: string; // chip hard shadow
  ink: string; // text colour on the chip
  share: string; // share-grid square
  lines: string[]; // flavour copy
}

export const METERS_PER_POINT = 10;

export const TIERS: Record<ResultTier, TierInfo> = {
  core: {
    id: 'core',
    name: 'Core',
    points: 100,
    color: '#FFD23F',
    shadow: '#B38A00',
    ink: '#1B1714',
    share: '🟨',
    lines: [
      'The single rarest answer. You struck the core.',
      'Nobody else got here. Absolute gem.',
      'One in a million. Well, one in the records.',
    ],
  },
  magma: {
    id: 'magma',
    name: 'Magma',
    points: 85,
    color: '#E2531F',
    shadow: '#8C2C0B',
    ink: '#1B1714',
    share: '🟥',
    lines: ['Deep cut. Properly obscure.', 'Molten. Hardly anyone goes this deep.', 'Hot take, in the best way.'],
  },
  bedrock: {
    id: 'bedrock',
    name: 'Bedrock',
    points: 60,
    color: '#5B6475',
    shadow: '#343A47',
    ink: '#FFFFFF',
    share: '⬛',
    lines: ['Solid. Few people got here.', 'Hard rock. A respectable dig.', 'Off the beaten tunnel.'],
  },
  clay: {
    id: 'clay',
    name: 'Clay',
    points: 30,
    color: '#C46A2F',
    shadow: '#7E3E15',
    ink: '#1B1714',
    share: '🟧',
    lines: ['Common, but you thought about it.', 'A little below the obvious.', 'Plenty of people dug here too.'],
  },
  topsoil: {
    id: 'topsoil',
    name: 'Topsoil',
    points: 10,
    color: '#7A4E2D',
    shadow: '#4A2E1A',
    ink: '#FFF4E6',
    share: '🟫',
    lines: ['Everyone dug this up first.', 'The answer everyone blurts out.', 'Barely broke the surface.'],
  },
  stalled: {
    id: 'stalled',
    name: 'Drill stalled',
    points: 0,
    color: '#6B5D50',
    shadow: '#000000',
    ink: '#F5EBDD',
    share: '▫️',
    lines: ['Out of time. The drill sat idle.'],
  },
};

export const TIER_ORDER: AnswerTier[] = ['core', 'magma', 'bedrock', 'clay', 'topsoil'];

// World strata, by depth in metres. These are the layers the drill passes
// through, not the score bands (though they share names and colours).
export interface Stratum {
  id: AnswerTier;
  name: string;
  top: number; // metres
  base: number; // fill
  dark: number;
  light: number;
}

export const STRATA: Stratum[] = [
  { id: 'topsoil', name: 'Topsoil', top: 0, base: 0x7a4e2d, dark: 0x5e3a20, light: 0x8e5e38 },
  { id: 'clay', name: 'Clay', top: 500, base: 0xc46a2f, dark: 0xa3561f, light: 0xd47c3e },
  { id: 'bedrock', name: 'Bedrock', top: 1500, base: 0x5b6475, dark: 0x464e5d, light: 0x6c7588 },
  { id: 'magma', name: 'Magma', top: 3000, base: 0xb93d12, dark: 0x8c2c0b, light: 0xe2531f },
  { id: 'core', name: 'Core', top: 5000, base: 0xffb627, dark: 0xf29a12, light: 0xffd23f },
];

export const WORLD_DEPTH = 8000; // metres drawn

export function stratumAt(depth: number): Stratum {
  let s = STRATA[0];
  for (const layer of STRATA) if (depth >= layer.top) s = layer;
  return s;
}

export function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}
