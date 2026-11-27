/*
 * Part metadata. Edit this file to change content.
 *
 *  - asmY / expY : world Y of the part's local origin when assembled / exploded
 *  - labels      : leader labels in the exploded overview
 *  - detail      : copy, stats, hint and leader labels for the isolated view
 *
 * Anchors are in the part's local space, which is device space (x along the
 * 282 mm length, z along the 102 mm depth, +z toward the player) with y
 * measured up from the part's underside.
 *
 * Specs come from the OP-1 manual and teenage engineering's product page.
 */

// top of the stack first: this is also the order the parts lift off
export const PART_ORDER = [
  'film',
  'display',
  'encoders',
  'keys',
  'plate',
  'pcb',
  'battery',
  'io',
  'shell',
];

export const PARTS = {
  film: {
    asmY: 13.4,
    expY: 226,
    labels: [{ text: 'screen protector', side: 'right', anchor: [-20, 0.15, -30.8] }],
    detail: {
      title: 'screen protector',
      text:
        "A thin film that sits on the display and protects the OP-1's screen from scratches. It ships with the accessories; follow the instructions on the film when you fit it.",
      stats: [['fits', 'display'], ['type', 'accessory'], ['replace', 'peel and re-apply']],
      hint: 'drag to turn',
      labels: [
        { text: 'pull tab', side: 'right', anchor: [-22.5, 0.15, -46.7] },
        { text: 'film', side: 'left', anchor: [-70, 0.15, -26] },
      ],
    },
  },

  display: {
    asmY: 11.6,
    expY: 198,
    labels: [
      { text: 'display', side: 'right', anchor: [-20, 1.6, -30.8] },
      { text: 'speaker', side: 'left', anchor: [-121.3, 1.6, -30.8] },
    ],
    detail: {
      title: 'display & speaker',
      text:
        'The vector-based interface is drawn on a super AMOLED display running at 60 fps, so you can see exactly what is going on. Next to it, a high output mini speaker plays the sound without any extra gear.',
      stats: [
        ['resolution', '320 × 160 px'],
        ['refresh', '60 fps'],
        ['colour depth', '16.7 M'],
        ['speaker', '8 Ω · 1 W'],
      ],
      hint: 'drag to turn',
      labels: [
        { text: 'amoled screen', side: 'right', anchor: [-24, 1.63, -36] },
        { text: 'bezel', side: 'left', anchor: [-72.6, 1.6, -22] },
        { text: 'speaker grille', side: 'left', anchor: [-121.3, 1.6, -30.8] },
      ],
    },
  },

  encoders: {
    asmY: 11.6,
    expY: 170,
    labels: [{ text: 'encoders', side: 'right', anchor: [94.3, 7, -30.8] }],
    detail: {
      title: 'encoders',
      text:
        'Four endless encoders, colour coded blue, green, white and orange, change whatever the display shows. The colours match symbols on the keyboard, which makes it intuitive and non-technical to shape a sound. The knobs are spare parts too, and fit products that use D-shaft encoders.',
      stats: [['count', '4'], ['type', 'endless'], ['colours', 'blue · green · white · orange']],
      hint: 'click a knob to turn it · drag to orbit',
      labels: [
        { text: 'master knob', side: 'left', anchor: [-98.7, 4.6, -38.5] },
        { text: 'blue', side: 'left', anchor: [1.9, 7, -30.8] },
        { text: 'green', side: 'right', anchor: [32.7, 7, -30.8] },
        { text: 'white', side: 'right', anchor: [63.5, 7, -30.8] },
        { text: 'orange', side: 'right', anchor: [94.3, 7, -30.8] },
      ],
    },
  },

  keys: {
    asmY: 12.1,
    expY: 142,
    labels: [{ text: 'keys', side: 'left', anchor: [-129, 2.8, 38.5] }],
    detail: {
      title: 'keys',
      text:
        'A 24-key keyboard along the front, made of 14 long white keys and 10 round sharps, with 30 round function keys above it. Arrow keys shift the octave up or down in synth and drum mode, four shifts each way, so the full range reaches ten octaves.',
      stats: [['keyboard', '24 keys'], ['octave shifts', '4 up · 4 down'], ['range', '10 octaves']],
      hint: 'click a key to press it · drag to orbit',
      labels: [
        { text: 'function keys', side: 'left', anchor: [-129, 2.8, -7.7] },
        { text: 'keyboard', side: 'left', anchor: [-82.8, 2.2, 30.8] },
        { text: 'sharps and flats', side: 'right', anchor: [109.7, 3.6, 7.7] },
      ],
    },
  },

  plate: {
    asmY: 11.6,
    expY: 114,
    labels: [{ text: 'top plate', side: 'right', anchor: [138, 1, 20] }],
    detail: {
      title: 'top plate',
      text:
        'The light grey, powder coated face of the OP-1. Every key, encoder, the display and the speaker pass through their own cutout. The body also carries two M6 mounting holes and two cuts for the strap accessory.',
      stats: [['finish', 'light grey powder coat'], ['mounts', '2 × M6'], ['strap cuts', '2']],
      hint: 'drag to turn',
      labels: [
        { text: 'display cutout', side: 'right', anchor: [-16, 1.8, -30.8] },
        { text: 'encoder cutout', side: 'right', anchor: [105.7, 1.8, -30.8] },
        { text: 'key cutouts', side: 'left', anchor: [-90.2, 1.8, 30.8] },
        { text: 'speaker cutout', side: 'left', anchor: [-135.7, 1.8, -30.8] },
      ],
    },
  },

  pcb: {
    asmY: 9.8,
    expY: 86,
    labels: [{ text: 'keyboard pcb', side: 'left', anchor: [-136, 0.8, -30] }],
    detail: {
      title: 'keyboard pcb',
      text:
        'The board under the faceplate. It carries a contact under every key and a pad under every encoder, and a ribbon connector links it to the electronics below.',
      stats: [['key contacts', 'one per key'], ['encoder pads', '4'], ['link', 'ribbon connector']],
      hint: 'drag to turn',
      labels: [
        { text: 'key contacts', side: 'left', anchor: [-82.8, 1.9, 30.8] },
        { text: 'function key contacts', side: 'left', anchor: [-129, 1.9, -7.7] },
        { text: 'encoder pads', side: 'right', anchor: [94.3, 2, -30.8] },
        { text: 'ribbon connector', side: 'right', anchor: [-64, 3, 40] },
      ],
    },
  },

  battery: {
    asmY: 1.5,
    expY: 58,
    labels: [
      { text: 'battery', side: 'right', anchor: [-25, 8.1, 0] },
      { text: 'main board', side: 'left', anchor: [-135, 1.6, 20] },
    ],
    detail: {
      title: 'battery & main board',
      text:
        'The main board holds the processor, memory and storage, and the audio converters. A Li-ion pack beside it gives around 16 hours of heavy use and about two years on standby. You charge it over USB.',
      stats: [
        ['battery', 'Li-ion 1800 mAh'],
        ['life', '16 h active'],
        ['processor', '400 MHz'],
        ['memory', '64 MB SDRAM'],
        ['storage', '512 MB NAND'],
        ['converters', '24-bit · 96 kHz'],
      ],
      hint: 'drag to turn',
      labels: [
        { text: 'li-ion battery', side: 'left', anchor: [-125, 8.1, 0] },
        { text: 'processor', side: 'right', anchor: [10, 3, -20] },
        { text: 'sdram', side: 'right', anchor: [40, 2.8, -12] },
        { text: 'flash storage', side: 'left', anchor: [11, 2.7, 9.5] },
        { text: 'codec', side: 'left', anchor: [39, 2.7, 15] },
      ],
    },
  },

  io: {
    asmY: 1.5,
    expY: 30,
    labels: [{ text: 'i/o board', side: 'right', anchor: [128, 1.6, 36] }],
    detail: {
      title: 'i/o board',
      text:
        'Everything that plugs in. A mini USB port charges the unit and moves files, two 3.5 mm jacks handle line in and line out, and the power switch sits at the end. You can insert the FM antenna accessory in the line-in port to improve radio reception.',
      stats: [['usb', '2.0 high speed (OTG)'], ['audio', '3.5 mm in · out'], ['power', 'on / off switch']],
      hint: 'drag to turn',
      labels: [
        { text: 'line in', side: 'left', anchor: [72, 8.1, 38.5] },
        { text: 'line out', side: 'right', anchor: [86, 8.1, 38.5] },
        { text: 'mini usb', side: 'left', anchor: [112.5, 5.1, 41.5] },
        { text: 'power switch', side: 'right', anchor: [126, 5.6, 41] },
      ],
    },
  },

  shell: {
    asmY: 0,
    expY: 0,
    labels: [{ text: 'bottom shell', side: 'left', anchor: [-141, 7, -10] }],
    detail: {
      title: 'bottom shell',
      text:
        'The base that holds everything. It is a light grey powder coated body, 282 mm long and 13.5 mm thin. Two M6 holes on the underside take accessories, and two cuts let a strap pass through.',
      stats: [['length', '282 mm'], ['height', '102 mm'], ['depth', '13.5 mm'], ['mounts', '2 × M6']],
      hint: 'drag to turn',
      labels: [
        { text: 'wall', side: 'left', anchor: [-139.5, 13.5, -10] },
        { text: 'floor', side: 'right', anchor: [130, 1.5, 30] },
        { text: 'm6 mounting hole', side: 'right', anchor: [0, 1.5, 32] },
        { text: 'strap cut', side: 'right', anchor: [139.2, 13.5, -28] },
      ],
    },
  },
};
