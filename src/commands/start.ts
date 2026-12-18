import { Command, Flags } from '@oclif/core';

interface Snowflake {
   x: number;
   y: number;
   speed: number;
   symbol: string;
   windSensitivity: number;
   drift: number;
}

interface TreeBauble {
   dx: number;
   row: number;
   color: string;
}

interface ChristmasTree {
   x: number;
   foliage: number;
   trunk: number;
   foliageColor: string;
   baubles: TreeBauble[];
}

interface Snowman {
   x: number;
   size: number;
   scarfColor: string;
   buttonColor: string;
}

type Intensity = 'light' | 'medium' | 'heavy' | 'extreme' | 'blizzard' | 'auto';

type WeatherLevel = Exclude<Intensity, 'auto'>;

type Scene = 'trees' | 'snowmen';

export default class Start extends Command {
   static override readonly description = 'Let it snow in your terminal!';

   static override readonly flags = {
      intensity: Flags.string({
         char: 'i',
         description: 'Snowfall intensity',
         options: ['light', 'medium', 'heavy', 'extreme', 'blizzard', 'auto'],
         default: 'auto'
      }),

      accumulate: Flags.boolean({
         char: 'a',
         description: 'Allow snow to accumulate at the bottom',
         default: false
      }),

      ground: Flags.boolean({
         char: 'g',
         description: 'Draw a snowy ground at the bottom',
         default: false
      }),

      lights: Flags.boolean({
         char: 'l',
         description: 'Add colourful Christmas lights',
         default: false
      }),

      storm: Flags.boolean({
         char: 's',
         description: 'Enable snowstorms and occasional white-outs',
         default: false
      }),

      scene: Flags.string({
         char: 't',
         description: 'Bottom scenery to draw: trees or snowmen',
         options: ['trees', 'snowmen']
      }),

      banner: Flags.boolean({
         char: 'b',
         description: 'Show a Merry Christmas banner in the middle of the screen',
         default: false
      })
   };

   async run(): Promise<void> {
      const { flags } = await this.parse(Start);

      const density: Record<WeatherLevel, number> = {
         light: 0.15,
         medium: 0.35,
         heavy: 0.7,
         extreme: 3.5,
         blizzard: 5
      };

      const selectedIntensity = flags.intensity as Intensity;
      const autoMode = selectedIntensity === 'auto';

      const scene = flags.scene as Scene | undefined;

      // --------------------------------
      // AUTOMATIC WEATHER SYSTEM
      // --------------------------------

      const weatherCycle: WeatherLevel[] = [
         'light',
         'medium',
         'heavy',
         'extreme',
         'blizzard',
         'heavy',
         'medium',
         'light'
      ];

      let weatherIndex = 0;

      let currentDensity = autoMode ? density.light : density[selectedIntensity as WeatherLevel];

      let targetDensity = currentDensity;

      // Weather phases last between 20 and 60 seconds
      let weatherTimer = Math.floor(Math.random() * 400) + 200;

      const symbols = ['❄', '*', '.'];
      const snowflakes: Snowflake[] = [];

      const lightColors = ['\x1b[31m', '\x1b[32m', '\x1b[33m', '\x1b[34m', '\x1b[35m', '\x1b[36m'];

      const resetColor = '\x1b[0m';

      const treeFoliageColors = ['\x1b[32m', '\x1b[38;5;28m', '\x1b[38;5;34m'];

      const treeTrunkColor = '\x1b[38;5;130m';

      const snowmanNoseColor = '\x1b[38;5;208m';

      // Snowman sprites, one row per string; 's' = scarf, 'n' = nose, '●' = buttons
      const snowmanSprites: string[][] = [
         ['_', '(o)', '(s)', '(___)'],
         ['_', '(ono)', '(sss)', '(_●_)', '(_____)'],
         ['_', '(ono)', '(sss)', '(___)', '(_●_●_)', '(_____)', '(_______)']
      ];

      const bannerBorderColor = '\x1b[31m';

      const dimColor = '\x1b[90m';

      let width = process.stdout.columns ?? 80;
      let height = process.stdout.rows ?? 24;

      // Rows reserved at the bottom of the screen for the ground
      const groundHeight = flags.ground ? 2 : 0;

      let snowDepth = new Array<number>(width).fill(0);

      let trees: ChristmasTree[] = [];

      let snowmen: Snowman[] = [];

      const generateTrees = () => {
         trees = [];

         if (scene !== 'trees' || width < 24 || height < 10) {
            return;
         }

         const maxFoliage = Math.min(9, height - 4 - groundHeight);
         const minFoliage = 3;

         if (maxFoliage < minFoliage) {
            return;
         }

         let x = Math.floor(Math.random() * 5) + 2;

         while (x < width - 2) {
            const foliage = Math.floor(Math.random() * (maxFoliage - minFoliage + 1)) + minFoliage;
            const trunk = foliage >= 6 ? 2 : 1;

            const baubles: TreeBauble[] = [];
            const target = Math.max(2, Math.round(foliage * 0.7));
            const placed = new Set<string>();

            for (let i = 0; i < target * 4 && baubles.length < target; i++) {
               const row = Math.floor(Math.random() * (foliage - 1)) + 1;
               const dx = Math.floor(Math.random() * (row * 2 + 1)) - row;
               const key = `${row}:${dx}`;

               if (placed.has(key)) {
                  continue;
               }

               placed.add(key);

               baubles.push({
                  dx,
                  row,
                  color: lightColors[Math.floor(Math.random() * lightColors.length)]!
               });
            }

            trees.push({
               x,
               foliage,
               trunk,
               foliageColor:
                  treeFoliageColors[Math.floor(Math.random() * treeFoliageColors.length)]!,
               baubles
            });

            x += (foliage + 1) * 2 + Math.floor(Math.random() * 6) + 6;
         }
      };

      const generateSnowmen = () => {
         snowmen = [];

         if (scene !== 'snowmen' || width < 16 || height < 4) {
            return;
         }

         // Snowman height must fit between the top of the screen and the floor
         const availableRows = height - groundHeight;

         if (availableRows < 4) {
            return;
         }

         const sizeMax = availableRows >= 7 ? 2 : availableRows >= 5 ? 1 : 0;

         // Start far enough in that even the widest sprite is not clipped
         let x = Math.floor(Math.random() * 5) + 5;

         while (x < width - 4) {
            const size = Math.floor(Math.random() * (sizeMax + 1));
            const bodyWidth = size * 2 + 5;

            snowmen.push({
               x,
               size,
               scarfColor: lightColors[Math.floor(Math.random() * lightColors.length)]!,
               buttonColor: lightColors[Math.floor(Math.random() * lightColors.length)]!
            });

            x += bodyWidth + Math.floor(Math.random() * 6) + 5;
         }
      };

      const generateScene = () => {
         trees = [];
         snowmen = [];

         if (scene === 'trees') {
            generateTrees();
         } else if (scene === 'snowmen') {
            generateSnowmen();
         }
      };

      // Wind variables
      let wind = 0;
      let targetWind = 0;
      let windTimer = 0;

      // Animation variables
      let lightTick = 0;

      let stopped = false;
      let timer: ReturnType<typeof setInterval> | undefined;

      const cleanup = () => {
         if (stopped) {
            return;
         }

         stopped = true;

         if (timer) {
            clearInterval(timer);
         }

         process.stdout.write('\x1b[0m');
         process.stdout.write('\x1b[?25h');
         process.stdout.write('\x1b[2J');
         process.stdout.write('\x1b[H');

         process.off('SIGINT', handleStop);
         process.off('SIGTERM', handleStop);
         process.stdout.off('resize', handleResize);
      };

      const handleStop = () => cleanup();

      const handleResize = () => {
         const newWidth = process.stdout.columns ?? 80;
         const newHeight = process.stdout.rows ?? 24;

         if (newWidth !== width) {
            const newDepth = new Array<number>(newWidth).fill(0);

            for (let x = 0; x < Math.min(width, newWidth); x++) {
               newDepth[x] = snowDepth[x]!;
            }

            snowDepth = newDepth;
         }

         width = newWidth;
         height = newHeight;

         generateScene();
      };

      // Start terminal animation
      process.stdout.write('\x1b[?25l');
      process.stdout.write('\x1b[2J');
      process.stdout.write('\x1b[H');

      process.once('SIGINT', handleStop);
      process.once('SIGTERM', handleStop);
      process.stdout.on('resize', handleResize);

      generateScene();

      timer = setInterval(() => {
         if (stopped) {
            return;
         }

         // --------------------------------
         // AUTOMATIC WEATHER CYCLES
         // --------------------------------

         if (autoMode) {
            weatherTimer--;

            // Move to the next weather phase
            if (weatherTimer <= 0) {
               weatherIndex = (weatherIndex + 1) % weatherCycle.length;

               const nextWeather = weatherCycle[weatherIndex]!;

               targetDensity = density[nextWeather];

               // Random duration for the next phase
               weatherTimer = Math.floor(Math.random() * 400) + 200;
            }

            // Gradually transition between intensities
            currentDensity += (targetDensity - currentDensity) * 0.025;

            // Snap to target when very close
            if (Math.abs(targetDensity - currentDensity) < 0.01) {
               currentDensity = targetDensity;
            }
         }

         // --------------------------------
         // WIND AND STORM SYSTEM
         // --------------------------------

         const automaticBlizzard = autoMode && currentDensity >= density.extreme;

         const stormActive = flags.storm || automaticBlizzard;

         windTimer--;

         if (windTimer <= 0) {
            if (stormActive) {
               const windStrength = flags.storm ? 3.5 : 2.5 + (currentDensity / 5) * 1.5;

               targetWind = (Math.random() - 0.5) * windStrength;

               // Powerful random gusts
               if (Math.random() < 0.4) {
                  const gustStrength = flags.storm ? 7 : 5.5;
                  targetWind = (Math.random() - 0.5) * gustStrength;
               }

               windTimer = Math.floor(Math.random() * 12) + 5;
            } else {
               targetWind = (Math.random() - 0.5) * 1.2;

               if (Math.random() < 0.2) {
                  targetWind = (Math.random() - 0.5) * 2.5;
               }

               windTimer = Math.floor(Math.random() * 35) + 15;
            }
         }

         // Smooth wind transitions
         wind += (targetWind - wind) * (stormActive ? 0.08 : 0.04);

         // --------------------------------
         // SPAWN SNOWFLAKES
         // --------------------------------

         const spawnMultiplier = stormActive ? 2 : 1;

         for (let i = 0; i < spawnMultiplier; i++) {
            if (Math.random() < currentDensity) {
               snowflakes.push({
                  x: Math.floor(Math.random() * width),
                  y: 0,
                  speed: Math.random() * (stormActive ? 1.5 : 0.8) + 0.3,
                  symbol: symbols[Math.floor(Math.random() * symbols.length)]!,
                  windSensitivity: Math.random() * 0.8 + 0.4,
                  drift: (Math.random() - 0.5) * 0.15
               });
            }
         }

         // --------------------------------
         // MOVE SNOWFLAKES
         // --------------------------------

         for (const snowflake of snowflakes) {
            snowflake.y += snowflake.speed;
            snowflake.x += wind * snowflake.windSensitivity;
            snowflake.x += snowflake.drift;
            snowflake.x += (Math.random() - 0.5) * 0.08;
         }

         // --------------------------------
         // MELT SNOW OVER TIME
         // --------------------------------

         if (flags.accumulate) {
            for (let x = 0; x < width; x++) {
               if (snowDepth[x]! > 0 && Math.random() < 0.005) {
                  snowDepth[x] = snowDepth[x]! - 1;
               }
            }
         }

         // --------------------------------
         // CREATE EMPTY SCREEN
         // --------------------------------

         const floorY = Math.max(0, height - 1 - groundHeight);

         const screen = Array.from({ length: height }, () => new Array<string>(width).fill(' '));

         // --------------------------------
         // DRAW GROUND
         // --------------------------------

         if (flags.ground && height > 2) {
            for (let x = 0; x < width; x++) {
               screen[height - 2]![x] = '▒';
               screen[height - 1]![x] = '▓';
            }
         }

         // --------------------------------
         // DRAW SNOW ACCUMULATION
         // --------------------------------

         if (flags.accumulate) {
            for (let x = 0; x < width; x++) {
               const depth = Math.min(snowDepth[x]!, floorY);

               for (let i = 0; i < depth; i++) {
                  const y = floorY - i;
                  screen[y]![x] = i === depth - 1 ? '_' : '❄';
               }
            }
         }

         // --------------------------------
         // HANDLE FALLING SNOW
         // --------------------------------

         for (let i = snowflakes.length - 1; i >= 0; i--) {
            const flake = snowflakes[i]!;
            const x = Math.floor(flake.x);
            const y = Math.floor(flake.y);

            if (x < 0 || x >= width || y >= height) {
               snowflakes.splice(i, 1);
               continue;
            }

            // Snow is absorbed by the ground
            if (flags.ground && !flags.accumulate && y > floorY) {
               snowflakes.splice(i, 1);
               continue;
            }

            // Snow lands on existing pile
            if (flags.accumulate) {
               if (y >= floorY - snowDepth[x]!) {
                  snowDepth[x] = Math.min(snowDepth[x]! + 1, Math.floor(floorY * 0.3));

                  snowflakes.splice(i, 1);
                  continue;
               }
            }

            screen[y]![x] = flake.symbol;
         }

         // --------------------------------
         // REDRAW SNOW PILES
         // --------------------------------

         if (flags.accumulate) {
            for (let x = 0; x < width; x++) {
               const depth = Math.min(snowDepth[x]!, floorY);

               for (let i = 0; i < depth; i++) {
                  const y = floorY - i;
                  screen[y]![x] = i === depth - 1 ? '_' : '❄';
               }
            }
         }

         // --------------------------------
         // SCENE: CHRISTMAS TREES
         // --------------------------------

         if (scene === 'trees') {
            for (const tree of trees) {
               const baseY = floorY - tree.trunk;

               for (let row = 0; row < tree.foliage; row++) {
                  const y = baseY - (tree.foliage - 1 - row);

                  if (y < 0) {
                     continue;
                  }

                  const left = tree.x - (row + 1);
                  const right = tree.x + (row + 1);

                  if (left >= 0) {
                     screen[y]![left] = `${tree.foliageColor}/${resetColor}`;
                  }

                  if (right < width) {
                     screen[y]![right] = `${tree.foliageColor}\\${resetColor}`;
                  }

                  if (row === 0) {
                     continue;
                  }

                  for (let dx = -row; dx <= row; dx++) {
                     const x = tree.x + dx;

                     if (x < 0 || x >= width) {
                        continue;
                     }

                     const bauble = tree.baubles.find((b) => b.row === row && b.dx === dx);

                     screen[y]![x] = bauble
                        ? `${bauble.color}●${resetColor}`
                        : `${tree.foliageColor}_${resetColor}`;
                  }
               }

               for (let t = 0; t < tree.trunk; t++) {
                  const y = floorY - t;

                  if (y < 0) {
                     break;
                  }

                  if (tree.x - 1 >= 0) {
                     screen[y]![tree.x - 1] = `${treeTrunkColor}|${resetColor}`;
                  }

                  if (tree.x < width) {
                     screen[y]![tree.x] = `${treeTrunkColor}_${resetColor}`;
                  }

                  if (tree.x + 1 < width) {
                     screen[y]![tree.x + 1] = `${treeTrunkColor}|${resetColor}`;
                  }
               }
            }
         }

         // --------------------------------
         // SCENE: SNOWMEN
         // --------------------------------

         if (scene === 'snowmen') {
            for (const snowman of snowmen) {
               const sprite = snowmanSprites[snowman.size]!;
               const spriteHeight = sprite.length;

               for (let r = 0; r < spriteHeight; r++) {
                  const y = floorY - (spriteHeight - 1 - r);

                  if (y < 0) {
                     continue;
                  }

                  const row = sprite[r]!;
                  const startX = snowman.x - Math.floor(row.length / 2);

                  for (let c = 0; c < row.length; c++) {
                     const x = startX + c;

                     if (x < 0 || x >= width) {
                        continue;
                     }

                     const char = row[c]!;

                     if (char === 's') {
                        screen[y]![x] = `${snowman.scarfColor}~${resetColor}`;
                     } else if (char === 'n') {
                        screen[y]![x] = `${snowmanNoseColor}.${resetColor}`;
                     } else if (char === '●') {
                        screen[y]![x] = `${snowman.buttonColor}●${resetColor}`;
                     } else {
                        screen[y]![x] = char;
                     }
                  }
               }
            }
         }

         // --------------------------------
         // MERRY CHRISTMAS BANNER
         // --------------------------------

         if (flags.banner) {
            const smallText = 'Merry Christmas';

            const smallBoxWidth = smallText.length + 4;

            const bannerFont: Record<string, string[]> = {
               M: ['X   X', 'XX XX', 'X X X', 'X   X', 'X   X'],
               E: ['XXXXX', 'X    ', 'XXXX ', 'X    ', 'XXXXX'],
               R: ['XXXX ', 'X   X', 'XXXX ', 'X  X ', 'X   X'],
               Y: ['X   X', 'X   X', ' XXX ', '  X  ', '  X  '],
               C: [' XXX ', 'X    ', 'X    ', 'X    ', ' XXX '],
               H: ['X   X', 'X   X', 'XXXXX', 'X   X', 'X   X'],
               I: ['XXXXX', '  X  ', '  X  ', '  X  ', 'XXXXX'],
               S: [' XXXX', 'X    ', ' XXX ', '    X', 'XXXX '],
               T: ['XXXXX', '  X  ', '  X  ', '  X  ', '  X  '],
               A: ['  X  ', ' X X ', 'X   X', 'XXXXX', 'X   X'],
               ' ': ['     ', '     ', '     ', '     ', '     ']
            };

            const bannerLines = ['MERRY', 'CHRISTMAS'];

            const letterSize = 5;
            const letterGap = 1;

            const lineWidth = (line: string) =>
               line.length * letterSize + (line.length - 1) * letterGap;

            const innerWidth = Math.max(...bannerLines.map(lineWidth));

            const innerHeight = bannerLines.length * letterSize + (bannerLines.length - 1);

            const boxWidth = innerWidth + 4;
            const boxHeight = innerHeight + 4;

            // Colour stripes sweep sideways as time passes
            const bannerPhase = Math.floor(lightTick / 3);

            if (width >= boxWidth + 2 && height >= boxHeight + 2) {
               const startX = Math.floor((width - boxWidth) / 2);
               const startY = Math.floor((height - boxHeight) / 2);

               for (let i = 1; i < boxWidth - 1; i++) {
                  screen[startY]![startX + i] = `${bannerBorderColor}─${resetColor}`;
                  screen[startY + boxHeight - 1]![startX + i] =
                     `${bannerBorderColor}─${resetColor}`;
               }

               for (let j = 1; j < boxHeight - 1; j++) {
                  screen[startY + j]![startX] = `${bannerBorderColor}│${resetColor}`;
                  screen[startY + j]![startX + boxWidth - 1] = `${bannerBorderColor}│${resetColor}`;
               }

               screen[startY]![startX] = `${bannerBorderColor}┌${resetColor}`;
               screen[startY]![startX + boxWidth - 1] = `${bannerBorderColor}┐${resetColor}`;
               screen[startY + boxHeight - 1]![startX] = `${bannerBorderColor}└${resetColor}`;
               screen[startY + boxHeight - 1]![startX + boxWidth - 1] =
                  `${bannerBorderColor}┘${resetColor}`;

               bannerLines.forEach((line, li) => {
                  const lineOffset = Math.floor((innerWidth - lineWidth(line)) / 2);

                  for (let ci = 0; ci < line.length; ci++) {
                     const glyph = bannerFont[line[ci]!]!;

                     for (let r = 0; r < letterSize; r++) {
                        for (let c = 0; c < letterSize; c++) {
                           if (glyph[r]![c] !== 'X') {
                              continue;
                           }

                           const x = startX + 2 + lineOffset + ci * (letterSize + letterGap) + c;

                           const y = startY + 2 + li * (letterSize + 1) + r;

                           const color = lightColors[(x + bannerPhase) % lightColors.length]!;

                           screen[y]![x] = `${color}█${resetColor}`;
                        }
                     }
                  }
               });
            } else if (width > smallBoxWidth + 2 && height > 5) {
               const startX = Math.floor((width - smallBoxWidth) / 2);
               const startY = Math.floor((height - 3) / 2);

               for (let i = 1; i < smallBoxWidth - 1; i++) {
                  screen[startY]![startX + i] = `${bannerBorderColor}─${resetColor}`;
                  screen[startY + 2]![startX + i] = `${bannerBorderColor}─${resetColor}`;
               }

               screen[startY]![startX] = `${bannerBorderColor}┌${resetColor}`;
               screen[startY]![startX + smallBoxWidth - 1] = `${bannerBorderColor}┐${resetColor}`;
               screen[startY + 1]![startX] = `${bannerBorderColor}│${resetColor}`;
               screen[startY + 1]![startX + smallBoxWidth - 1] =
                  `${bannerBorderColor}│${resetColor}`;
               screen[startY + 2]![startX] = `${bannerBorderColor}└${resetColor}`;
               screen[startY + 2]![startX + smallBoxWidth - 1] =
                  `${bannerBorderColor}┘${resetColor}`;

               for (let i = 0; i < smallText.length; i++) {
                  const glowing = Math.sin(lightTick * 0.15 + i * 0.8) > -0.3;

                  if (glowing) {
                     const color = lightColors[Math.floor(i / 2) % lightColors.length]!;

                     screen[startY + 1]![startX + 2 + i] = `${color}${smallText[i]!}${resetColor}`;
                  } else {
                     screen[startY + 1]![startX + 2 + i] =
                        `${dimColor}${smallText[i]!}${resetColor}`;
                  }
               }
            }
         }

         // --------------------------------
         // CHRISTMAS LIGHTS
         // --------------------------------

         lightTick++;

         if (flags.lights && height > 1) {
            for (let x = 0; x < width; x += 4) {
               screen[0]![x] = '─';

               if (x + 1 < width) {
                  screen[0]![x + 1] = '─';
               }

               if (x + 2 < width) {
                  const colorIndex = Math.floor(x / 4) % lightColors.length;

                  const glowing = Math.sin(lightTick * 0.15 + x) > -0.3;

                  screen[1]![x + 2] = glowing ? `${lightColors[colorIndex]}●${resetColor}` : '·';
               }
            }
         }

         // --------------------------------
         // RENDER SCREEN
         // --------------------------------

         process.stdout.write('\x1b[H' + screen.map((row) => row.join('')).join('\n') + '\x1b[0m');
      }, 100);

      await new Promise<void>((resolve) => {
         const finish = () => {
            cleanup();
            resolve();
         };

         process.once('SIGINT', finish);
         process.once('SIGTERM', finish);
      });

      this.log('❄ Snowfall stopped. Merry Christmas!');
   }
}
