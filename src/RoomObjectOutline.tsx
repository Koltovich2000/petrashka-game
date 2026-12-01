import type {CSSProperties} from 'react';

// The paths follow the room artwork in preview coordinates. The bounds also
// position the buttons, so the contours scale with the room on every screen.
const outlines = {
 bed: {
  scene: [640, 585], bounds: [0, 213, 180, 229],
  path: 'M0 222 L67 214 Q73 214 73 220 L72 255 Q87 266 93 281 L102 286 L163 288 Q178 289 178 302 L179 332 L175 339 L176 363 L169 382 L139 432 L133 439 L0 439 Z',
 },
 door: {
  scene: [1024, 1536], bounds: [871, 220, 139, 851],
  path: 'M873 318 L997 222 L1008 222 L1008 1068 L996 1054 L882 932 L873 919 Z',
 },
 computer: {
  scene: [640, 585], bounds: [447, 132, 193, 321],
  path: 'M640 191 L607 164 L597 141 L591 135 Q578 132 570 145 L554 151 L542 160 Q538 165 546 170 L594 188 Q600 185 603 172 L629 194 L618 265 L612 296 L596 297 L582 291 L584 284 L610 287 L620 213 L533 211 L525 276 L551 280 L551 286 L494 291 Q492 264 480 263 L460 260 Q448 262 449 277 L460 321 L473 350 L490 357 L488 397 L475 400 L465 413 Q461 425 472 424 L481 420 L509 416 Q511 434 521 431 Q530 430 528 420 L519 410 L543 417 L552 413 L549 407 L523 398 L521 364 Q542 362 552 352 L556 344 L556 426 L595 451 L640 445 Z',
 },
 bath: {
  scene: [1173, 1341], bounds: [774, 535, 399, 478],
  path: 'M778 652 Q778 637 795 636H1009L1021 616L1048 616V569Q1046 558 1030 558H1021Q1006 559 1006 581L985 581Q983 552 1011 541Q1018 537 1041 538Q1068 541 1071 568V621L1105 623L1117 635L1114 649L1088 662L1173 710V1011H998Q979 1010 968 996L781 798Q777 793 778 785Z M1020 610H1049V569Q1047 559 1032 559H1020Q1008 559 1007 581Z',
 },
 toilet: {
  scene: [1173, 1341], bounds: [16, 576, 271, 296],
  path: 'M19 610Q20 596 36 591L77 579H130Q145 579 145 589V601L138 608V694Q173 690 214 692Q275 694 284 710V745Q275 764 239 788L252 840L250 855Q240 870 209 870H78Q70 867 71 857V846L82 840V794Q56 781 45 759L44 738H34Q26 737 26 729V625L19 623Z',
 },
 bathroomLamp: {
  scene: [419, 480], bounds: [163, 0, 94, 70],
  path: 'M207 0H212V16Q223 17 222 26Q246 31 254 52Q260 61 237 66Q210 73 183 66Q160 61 165 51Q174 31 198 26V21Q198 17 207 16Z',
 },
 hallwayLamp: {
  scene: [320, 480], bounds: [127, 0, 74, 56],
  path: 'M159 0H169L166 8V11Q174 12 174 19Q191 22 198 40Q205 49 186 53Q164 58 142 53Q125 50 129 41Q136 22 155 18Q155 12 161 11V8Z',
 },
} as const;

export type RoomObject = keyof typeof outlines;

export function objectBounds(object: RoomObject): CSSProperties {
 const {scene: [sceneWidth, sceneHeight], bounds: [x, y, width, height]} = outlines[object];
 return {
  left: `${x / sceneWidth * 100}%`, top: `${y / sceneHeight * 100}%`,
  width: `${width / sceneWidth * 100}%`, height: `${height / sceneHeight * 100}%`,
 };
}

export function RoomObjectOutline({object}: {object: RoomObject}) {
 const {bounds, path} = outlines[object];
 return <svg className="room-object-outline" viewBox={bounds.join(' ')} preserveAspectRatio="none" aria-hidden="true">
  <path d={path} fillRule="evenodd" vectorEffect="non-scaling-stroke"/>
 </svg>;
}
