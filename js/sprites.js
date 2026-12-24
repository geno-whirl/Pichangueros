'use strict';
/* sprites.js: every character, drawn pixel by pixel. One letter is one pixel.
   k ink   s d skin, skin shadow   l blush   w x shirt, shadow   t u trim, shadow   p q shorts, shadow
   c v socks, shadow   b boots   g G gloves, shadow   h i H hair, shadow, shine
   n N f nose, its shine and shadow   r tongue   a e A hat or band, shadow, light   o glasses   W white   m mouth   j tear   . nothing */

/* ---------- bodies ---------- ax: column of the feet, hx hy: where the 20x16 head goes */
const LEGS = ['.....kppppppqqk.....', '.....kppppppqqk.....', '.....kppqkkpqqk.....', '.....kkkkkkkkkk.....', '.....kssdkkssdk.....', '.....kccvkkccvk.....', '.....kccvkkccvk.....', '....kbbbbkkbbbbk....', '....kkkkkkkkkkkk....'];
const shift = (rows, n) => rows.map(r => '.'.repeat(n) + r);
const ARMSUP = ['.kk....................kk.', 'kssk..................kssk', 'kssk..................kssk', 'ksdk..................ksdk', 'kttk..................kttk', 'kwwk..................kxxk', 'kwwk..................kxxk', 'kwwk..................kxxk', 'kwwk..................kxxk', '.kwwk................kxxk.', '.kwwwkk............kkxxxk.', '..kwwwwkkkkkkkkkkkkwxxxk..', '...kkwwwwwwwwwwwwwwxxkk...', '.....kkwwwwwwwwwwwxkk.....', '.......kwwwwwwwwwxk.......', '.......kwwwwwwwwxxk.......', '.......kwwwwwwwwxxk.......'];
const BODY = {
  stand: { ax: 10, hx: 0, hy: -15, g: [
    '....kkwwwwwwxxkk....',
    '..kkwwwwwwwwwwxxkk..',
    '.kwwwwwwwwwwwwwxxxk.',
    '.kwwkwwwwwwwwwxkxxk.',
    '.kttkwwwwwwwwwxkttk.',
    '.kssdkwwwwwwwxkssdk.',
    '.ksskkwwwwwwwxkkssk.',
    '..kk.kwwwwwwxxk.kk..', ...LEGS] },
  run: { ax: 10, hx: 0, hy: -15, g: [
    '....kkwwwwwwxxkk....',
    '..kkwwwwwwwwwwxxkk..',
    '.kwwwwwwwwwwwwwxxxk.',
    'kwwkwwwwwwwwwwxkxxxk',
    'kttkwwwwwwwwwwxkkttk',
    'kssdkwwwwwwwwxk.kssk',
    '.ksskwwwwwwwwxk.kssk',
    '..kkkwwwwwwwxxk..kk.',
    '.....kppppppqqk.....',
    '.....kppppppqqk.....',
    '.....kppqkkpqqk.....',
    '.....kssdkkkkkk.....',
    '.....kbbbkkssdk.....',
    '.....kbbbkkccvk.....',
    '......kkk.kccvk.....',
    '.........kbbbbk.....',
    '.........kkkkkk.....'] },
  wind: { ax: 12, hx: 2, hy: -15, g: [
    '......kkwwwwwwxxkk......',
    '.kk.kkwwwwwwwwwwxxkk.kk.',
    'ksskwwwwwwwwwwwwwxxxkssk',
    'ksstwwwwwwwwwwwwwxxxtssk',
    '.kkktwkwwwwwwwwwxkxtkkk.',
    '....kk.kwwwwwwwxk.kk....',
    '.......kwwwwwwwxk.......',
    '.......kwwwwwwxxk.......',
    '.......kppppppqqkk......',
    '.......kpppppqqqqqk.....',
    '.......kppqkkqqqqqsk....',
    '.......kkkkk..kkkssdkk..',
    '.......kssdk.....kccbbk.',
    '.......kccvk.....kcvbbbk',
    '.......kccvk......kkbbbk',
    '......kbbbbk........kkk.',
    '......kkkkkk............'] },
  hit: { ax: 12, hx: 2, hy: -15, g: [
    '......kkwwwwwwxxkk......',
    '....kkwwwwwwwwwwxxkk.kk.',
    '.kkkwwwwwwwwwwwwwxxxkssk',
    'kssktwkwwwwwwwwwxkxxtssk',
    'kssskk.kwwwwwwwxk.kkkkk.',
    '.kkk...kwwwwwwwxk.......',
    '.......kwwwwwwxxk.......',
    '.......kwwwwwwxxk.......',
    '.......kppppppqqk.......',
    '.......kppppppqqqk......',
    '.......kppqkpqqqk.......',
    '.......kkkkkkssdk.......',
    '.......kssdkkccvk.......',
    '.......kccvkkbbbk.......',
    '.......kccvk.kkkk.......',
    '......kbbbbk............',
    '......kkkkkk............'] },
  follow: { ax: 12, hx: 2, hy: -15, g: [
    '......kkwwwwwwxxkk......',
    '....kkwwwwwwwwwwxxkk....',
    '.kkkwwwwwwwwwwwwwxxxkkk.',
    'kssktwkwwwwwwwwwxkxxtssk',
    'kssskk.kwwwwwwwxk.kkkssk',
    '.kkk...kwwwwwwwxk....kk.',
    '.......kwwwwwwxxk..kkk..',
    '.......kwwwwwwxxkkkbbbk.',
    '.......kppppppqqsdcbbbk.',
    '.......kppppppqqsdcvbbk.',
    '.......kppqkkkkkkkkkkk..',
    '.......kkkkk............',
    '.......kssdk............',
    '.......kccvk............',
    '.......kccvk............',
    '......kbbbbk............',
    '......kkkkkk............'] },
  /* hands on head: arms go over the hair */
  sad: { ax: 12, hx: 2, hy: -9, over: 1, g: [
    '..kk................kk..',
    '.ksskk............kkssk.',
    '.kssssk..........kssssk.',
    '.kskkk............kkksk.',
    '.kttk..............kttk.',
    '.kwwk..............kxxk.',
    '..kwwkk.kkkkkkkk.kkxxk..',
    '...kwwwwwwwwwwwwwwxxk...',
    '....kwwwwwwwwwwwwxxk....',
    '.....kkwwwwwwwwwxkk.....',
    '.......kwwwwwwwxk.......',
    '.......kwwwwwwwxk.......',
    '.......kwwwwwwxxk.......', ...shift(LEGS, 2)] },
  cheer: { ax: 13, hx: 3, hy: -3, front: 1, g: [...ARMSUP, ...shift(LEGS, 3)] },
  leap: { ax: 13, hx: 3, hy: -3, front: 1, g: [...ARMSUP,
    '........kppppppqqk........',
    '.......kpppppppqqqk.......',
    '......kpppkkkkkkqqqk......',
    '......kssdk....kssdk......',
    '......kccvk....kccvk......',
    '.......kccvk..kccvk.......',
    '.......kbbbk..kbbbk.......',
    '.......kkkkk..kkkkk.......'] },
  /* the goalkeeper; hit: circles that stop the ball [across, height, radius] */
  ready: { ax: 14, hx: 4, hy: -15, front: 1, hit: [[0, 9, 9], [0, 20, 9], [-12, 9, 4], [12, 9, 4]], g: [
    '........kkwwwwwwxxkk........',
    '......kkwwwwwwwwwwxxkk......',
    '.kkkkkwwwkwwwwwwwxkxxxkkkkk.',
    'kgggkwwkkkttttttuukkkxxkgggk',
    'kgggGkkk.kwwwwwwxxk.kkkgggGk',
    'kgGGk....kwwwwwwxxk....kgGGk',
    '.kkk.....kpppppqqqk.....kkk.',
    '........kppppppqqqqk........',
    '.......kpppqkkkkpqqqk.......',
    '.......kkssk....kssdk.......',
    '.......kccvk....kccvk.......',
    '.......kccvk....kccvk.......',
    '......kbbbbk....kbbbbk......',
    '......kkkkkk....kkkkkk......'] },
  step: { ax: 14, hx: 4, hy: -14, front: 1, hit: [[0, 9, 9], [0, 20, 9], [-12, 9, 4], [12, 9, 4]], g: [
    '........kkwwwwwwxxkk........',
    '......kkwwwwwwwwwwxxkk......',
    '.kkkkkwwwkwwwwwwwxkxxxkkkkk.',
    'kgggkwwkkkttttttuukkkxxkgggk',
    'kgggGkkk.kwwwwwwxxk.kkkgggGk',
    'kgGGk....kwwwwwwxxk....kgGGk',
    '.kkk.....kppppqqqqk.....kkk.',
    '.........kppppqqqqk.........',
    '.........kppqkkpqqk.........',
    '.........kssdkkssdk.........',
    '.........kccvkkccvk.........',
    '.........kccvkkccvk.........',
    '........kbbbbkkbbbbk........',
    '........kkkkkkkkkkkk........'] },
  launch: { ax: 15, hx: 9, hy: -15, front: 1, hit: [[1, 9, 8], [4, 21, 9], [14, 12, 5]], g: [
    '.............kkwwwwwwxxkk..kkk.',
    '...........kkwwwwwwwwwwxxkkgggk',
    '.........kkwwkwwwwwwwwwkxwkgggk',
    '........kwwkkkttttttuukkkkkgGGk',
    '.......kwwk..kwwwwwwxxk....kkk.',
    '.....kkgkk...kwwwwwxxk.........',
    '....kgggk...kpppppqqqk.........',
    '....kgGGk..kppppppqqqqk........',
    '.....kkk..kpppqkkkpqqqk........',
    '.........kssdk....kssdk........',
    '........kccvk......kccvk.......',
    '.......kccvk.......kccvk.......',
    '......kbbbk.......kbbbbk.......',
    '......kkkkk.......kkkkkk.......'] },
  flat: { ax: 24, hx: 23, hy: -8, front: 1, hit: [[22, 5, 6], [10, 9, 9], [-3, 5, 6], [-17, 5, 4]], g: [
    '.kkkk...........kkkkkkkk.........................',
    'kbbbkkkkkkkkkkkkwwwwwwwwkk.......................',
    'kbbbccvssdkppppkwwwwwwwwwwk...............kkkkk..',
    'kbbkccvssdkpppqkwwttwwwwwwwkkkkkkkkkkkkkkkwkgggk.',
    '.kkkkkkkkkkpppqkwwttwwwwwwwwwwwwwwwwwwwwwwwkggggk',
    'kbbbkkkkkkkpppqkwwttwwwwwwwwwwwwwwwwwwwwwwwkgggGk',
    'kbbbccvssdkpqqqkxxuuxxxxxxxkkkkkkkkkkkkkkkxkgGGk.',
    'kbbkccvssdkqqqqkxxuuxxxxxxk...............kkkkk..',
    '.kkkkkkkkkkkkkkkxxxxxxxxkk.......................',
    '................kkkkkkkk.........................'] },
  high: { ax: 16, hx: 11, hy: 2, front: 1, hit: [[20, 28, 7], [5, 21, 9], [0, 11, 7], [-10, 4, 4]], g: [
    '.................................kkkkk...',
    '................................kgggggk..',
    '................................kggggGk..',
    '................................kgggGGk..',
    '................................kkgGGkk..',
    '................................kttkkk...',
    '................................kwwk.....',
    '...............................kwwxk.....',
    '...............................kwwxk.....',
    '...............................kwwxk.....',
    '..............................kwwxk......',
    '..............................kwwxk......',
    '..............................kwwxk......',
    '.............................kwwwxk......',
    '.............................kwwxk.......',
    '...........................kkwwwxk.......',
    '.........................kkwwwwxk........',
    '..............kkkkkkkkkkkwwwwwxxk........',
    '.............kwwwwwwwwwwwwwwwxxk.........',
    '............kwwttwwwwwwwwwwxxxk..........',
    '...........kkwwwttwwwwwwxxxxkk...........',
    '..........kppkwwwttwwxxxxkkk.............',
    '.........kpppppkwwuuxxkkk................',
    '........kppppppqkkkkkkk..................',
    '......kkspppqqqqqk.......................',
    '....kkssdkkqqqqqssk......................',
    '...kccsdk..kkkkksdck.....................',
    '.kkccvkk.......kccvck....................',
    'kbbcvk.........kcvbbk....................',
    'kbbbk..........kkbbbk....................',
    'kkkk.............kkk.....................'] },
  jump: { ax: 13, hx: 3, hy: 0, front: 1, hit: [[-9, 28, 6], [9, 28, 6], [0, 21, 9], [0, 9, 7]], g: [
    '..kkkk..............kkkk..',
    '.kgggGk............kgggGk.',
    '.kgggGk............kgggGk.',
    '.kgGGk..............kgGGk.',
    '..kttk..............kttk..',
    '..kwwk..............kxxk..',
    '..kwwk..............kxxk..',
    '..kwwk..............kxxk..',
    '..kwwk..............kxxk..',
    '..kwwk..............kxxk..',
    '..kwwk..............kxxk..',
    '...kwwk............kxxk...',
    '...kwwwkk........kkxxxk...',
    '....kwwwwwkkkkkkwwxxxk....',
    '.....kkwwwwwwwwwwxxkk.....',
    '.......kwwwwwwwwwxk.......',
    '.......kttttttttuuk.......',
    '.......kwwwwwwwwxxk.......', ...shift(LEGS, 3)] },
  block: { ax: 13, hx: 3, hy: -14, front: 1, hit: [[0, 6, 11], [0, 17, 9]], g: [
    '.......kkwwwwwwxxkk.......',
    '.....kkwwwwwwwwwwxxkk.....',
    '....kwwwkwwwwwwwxkxxxk....',
    '....kwwkkttttttuukkxxk....',
    '....kwwwkkwwwwwxkkxxxk....',
    '..kkkkwwwwkkkkkkwxxxkkkk..',
    '.kpppkkwwkgggggGkxxkkqqqk.',
    'kppppqkkkkgggggGkkkkpqqqqk',
    'kkssdkk..kgGGGGk..kkkssdkk',
    '.kccvk....kkkkk.....kccvk.',
    'kbbbbk..............kbbbbk',
    'kkkkkk..............kkkkkk'] },
  /* the run-up: a long stride and the passing step, leaning towards the ball */
  dash0: { ax: 13, hx: 4, hy: -15, g: [
    '.......kkwwwwwwxxkk.......',
    '.....kkwwwwwwwwwwxxkkk....',
    '..kkkwwwwwwwwwwwwwxxxwkk..',
    '.ksstwwkwwwwwwwwwxkkxxwtk.',
    '.ksskkk.kwwwwwwwxk..kkssk.',
    '..kk....kwwwwwwwxk....kk..',
    '........kwwwwwwxxk........',
    '.......kpppppppqqk........',
    '......kpppppppqqqqkk......',
    '..kk.kppppkkkkqqqqssdk....',
    '.kbbkkssdkk....kkkssdkk...',
    '.kbbbccsdk........kkccvk..',
    '..kbbccck..........kccbbk.',
    '...kkkkk............kbbbbk',
    '....................kkkkk.'] },
  dash1: { ax: 13, hx: 4, hy: -15, g: [
    '.......kkwwwwwwxxkk.......',
    '.....kkwwwwwwwwwwxxkk.....',
    '....kwwwwwwwwwwwwwxxxk....',
    '...kwwkwwwwwwwwwwxkxxk....',
    '...kttkwwwwwwwwwwxkttk....',
    '...kssdkwwwwwwwwxkssk.....',
    '....kkk.kwwwwwwxxkkk......',
    '........kppppppqqk........',
    '........kppppppqqqk.......',
    '......kkkpppqkqqqqk.......',
    '.....kbbcssdkkkssdk.......',
    '.....kbbccskk.kssdk.......',
    '.....kbbkkk...kccvk.......',
    '......kkk.....kccvk.......',
    '.............kbbbbk.......',
    '.............kkkkkk.......'] },
  /* the keeper after conceding: sitting, chin on knees */
  sit: { ax: 13, hx: 3, hy: -13, front: 1, hit: [[0, 6, 9]], g: [
    '.......kkwwwwwwxxkk.......',
    '.....kkwwwwwwwwwwxxkk.....',
    '....kwwwkwwwwwwwxkxxxk....',
    '....kwwkkttttttuukkxxk....',
    '....kwwkssdkkkkssdkxxk....',
    '.....kggkssdkkssdkggk.....',
    '.....kGgkccvkkccvkgGk.....',
    '......kkkccvkkccvkkk......',
    '........kbbbkkbbbk........',
    '........kkkkkkkkkk........'] }
};
/* ---------- heads, 20 wide and 18 high ---------- comic-strip faces: joined eyes, round nose, big mouth */
const FACE = [
  '......kkkkkkkk......',
  '....kkssssssddkk....',
  '...kssssssssssddk...',
  '..kssssssssssssddk..',
  '..kssssssssssssddk..',
  '.kssssssssssssssddk.',
  '.kssssssssssssssddk.',
  '.kssssssssssssssddk.',
  '.kkssssssssssssddkk.',
  'kskssssssssssssddkdk',
  'ksdsssssssssssssdddk',
  'kskssssssssssssddkdk',
  '.kkssssssssssssddkk.',
  '..kssssssssssssddk..',
  '..kssssssssssssddk..',
  '...kssssssssssddk...',
  '....kkssssssddkk....',
  '......kkkkkkkk......'];
const CHUBBY = [...FACE.slice(0, 12), '.kssssssssssssssddk.', '.kssssssssssssssddk.', '.kssssssssssssssddk.', '..kssssssssssssddk..', '...kkssssssssddkk...', '.....kkkkkkkkkk.....'];
const MOOD = { // rows start at 6. Only lids and pupils are black: a full ink outline would look like glasses at this size
  calm: ['', '.....dddd..dddd.....', '....dWWWWddWWWWd....', '....dWWkkddkkWWd....', '....dWWkknnkkWWd....', '.....dddnnnnddd.....', '...l...nNnnnf...l...', '........ffff........', '.....k........k.....', '......kkkkkkkk......'],
  focus: ['...kkk........kkk...', '.....kkkk..kkkk.....', '....dWWkkddkkWWd....', '....dWWkkddkkWWd....', '....dWWWWnnWWWWd....', '.....dddnnnnddd.....', '...l...nNnnnf...l...', '........ffff........', '.......kkkkkkk......'],
  happy: ['.....dddd..dddd.....', '....dWWWWddWWWWd....', '....dWkkWddWkkWd....', '....dWkkWnnWkkWd....', '.....ddddnndddd.....', '........nnnn........', '..ll...nNnnnf...ll..', '...kkkkkkkkkkkkkk...', '....kWWWWWWWWWWk....', '.....kmmrrrrmmk.....', '......kkkkkkkk......'],
  sad: ['........k..k........', '.....kkk....kkk.....', '....kk........kk....', '....dWWWWddWWWWd....', '....dWkkWnnWkkWd....', '....jjddnnnnddjj....', '....jj.nNnnnf.jj....', '....jj..kkkk..jj....', '......kk....kk......', '.....k........k.....'],
  shout: ['...kkk........kkk...', '.....kkkk..kkkk.....', '....dWWWWddWWWWd....', '....dWWkWddWkWWd....', '....dWWWWnnWWWWd....', '.....dddnnnnddd.....', '...l...nNnnnf...l...', '......kkkkkkkk......', '.....kWWWWWWWWk.....', '.....kmmmmmmmmk.....', '......kmrrrrmk......', '.......kkkkkk.......'],
  dizzy: ['', '....k..k....k..k....', '.....kk......kk.....', '.....kk......kk.....', '....k..k.nn.k..k....', '........nnnn........', '...l...nNnnnf...l...', '........ffff........', '......kk.kk.kk......', '........k..k........']
};
const SPECS = ['....ooooo..ooooo....', '...oWWWWWooWWWWWo...', '...oWWWkWooWkWWWo...', '...oWWWkWooWkWWWo...', '....ooooonnooooo....'];
const DOME = ['......kkkkkkkk......', '....kkhhhhhhiikk....', '...khHHhhhhhhhiik...', '..khHHhhhhhhhhhiik..', '..khHhhhhhhhhhhiik..'];
const REAR = [...DOME, '.khhHhhhhhhhhhhhiik.', '.khhhhhhhhhhhhhhiik.', '.khhhhhhhhhhhhhhiik.', '.kkhhhhhhhhhhhhiikk.', 'kskhhhhhhhhhhhhiikdk', 'kskhhhhhhhhhhhhiikdk', 'kskhhhhhhhhhhhhiikdk', '.kkhhhhhhhhhhhhiikk.', '..khhhhhhhhhhhhiik..', '..khhhhhhhhhhhhiik..', '...kkhhhhhhhhiikk...', '.....kkssssddkk.....', '......kkkkkkkk......'];
const PARTED = [...DOME, '.khhhhhhh..hhhhhiik.', '.khhhhh......hhhiik.', '.khhh..........hiik.', '.kk..............kk.'];
const SPIKES = ['.....k...k...k......', '....khk.khk.khk.k...', '.k..khhkhhkkhhkkhk..'];
const SPIKED = [...SPIKES, '.khkkhhhhhhhhhhhhk..', '..khhhHHhhhhhhhiik..', '..khhHHhhhhhhhhiikk.', '.khhHhhhhhhhhhhhiik.', '.khhhhhhhhhhhhhhiik.', '.khhhhhhhhhhhhhhiik.'];
const CAPTOP = ['......kkkkkkkk......', '....kkaaaaaaeekk....', '...kaAAaaaaaaaeek...', '..kaAAaaaaaaaaaeek..', '..kaAaaaaaaaaaaeek..', '.kaaaaaaaaaaaaaaeek.'];
const KNIT = ['........kAAk........', '.......kAAAAk.......', '......kkAAAAkk......', '....kkaaaaaaeekk....', '...kaaaaaaaaaaeek...', '..kaaaaaaaaaaaaeek..', '..kaaaaaaaaaaaaeek..', '.kkkkkkkkkkkkkkkkkk.', '.kAAAeAAAeAAAeAAAek.', '.kAAAeAAAeAAAeAAAek.', '.kkkkkkkkkkkkkkkkkk.'];
const FLUFF = ['.......kkkkkkkkkk.......', '.....kkhhhhhhhhhhkk.....', '...kkhhHHhhhhhhhhhikk...', '..khhHHhhhhhihhhhhhhik..', '.khhHhhhhhhhhhhhihhhiik.', '.khhhhhihhhhhhhhhhhhiik.', 'khhhhhhhhhhihhhhhhhhhiik', 'khhihhhhhhhhhhhhhihhhiik'];
const PUFF = ['..kkkk..', '.khhhhk.', 'khHhhhhk', 'khHhhhik', 'khhhhhik', 'khhhhiik', '.kaaek..', '..kkk...'];
const BUN = ['..kkkk..', '.khHhhk.', 'khHhhhik', 'khhhhhik', '.kaaaek.'];
const TAIL = ['.kaaaek.', 'khhhhhik', 'khHhhhik', 'khHhhhik', 'khhhhhik', 'khhhhhik', 'khhhhiik', '.khhhik.', '.khhhik.', '..khik..', '...kk...'];
const SIDETAIL = ['.kkkk...', 'kahhhk..', 'kahHhik.', '.khhhhik', '..khhhik', '..khhhik', '..khhik.', '.khhik..', '.kkk....'];
const BRAID = ['.khhk.', 'khHhik', '.khik.', 'khhhik', '.khik.', '.kaek.', '.khik.', '..kk..'];
/* under/over: extra pieces [rows, x, y, side] drawn before or after the head; side 1 = back only, 2 = front only */
const HAIR = {
  short: { front: [...DOME, '.khhhhhhhhhhhhhhiik.', '.khhhhh.hhhh.hhhiik.', '.khh............iik.', '.kk..............kk.'], back: REAR },
  spiky: { up: 3, front: [...SPIKED, '.khhhk.hhkk.hhk.iik.', '.khk............iik.', '.kk..............kk.'], back: [...SPIKED, ...REAR.slice(6)] },
  puffs: { front: PARTED, back: REAR, under: [[PUFF, -4, -2], [PUFF, 16, -2]] },
  bun: { front: PARTED, back: REAR, under: [[BUN, 6, -4]] },
  braids: { front: PARTED, back: REAR, over: [[BRAID, -2, 10], [BRAID, 16, 10]] },
  pony: { front: PARTED, back: REAR, under: [[SIDETAIL, 15, 1, 2]], over: [[TAIL, 6, 5, 1]] },
  buzz: { front: ['......kkkkkkkk......', '....kkhhhhhhiikk....', '...khhhhhhhhhhiik...', '..khhhhhhhhhhhhiik..', '..khhhhhhhhhhhhiik..', '.khhh........hhhiik.', '.khh............iik.'], back: REAR.map(r => r.replace(/H/g, 'h')) },
  curly: { dx: -2, up: 2, front: [...FLUFF, 'khhhhh..h.hhhh.h..hhhiik', 'khhhh..............hhiik', 'khhhh..............hiiik', 'khhhh..............hiiik', '.khhk..............khik.', '..kk................kk..'], back: [...FLUFF, 'khhhhhhihhhhhhhhhhhhhiik', 'khhhhhhhhhhhihhhhhhhhiik', 'khhhihhhhhhhhhhhihhhiiik', 'khhhhhhhihhhhhhhhhhhiiik', '.khhhhhhhhhhhihhhhhiiik.', '.khhhhihhhhhhhhhihhiiik.', '.khhhhhhhhhhhihhhhhiiik.', '.khhhhihhhhhhhhhihhiiik.', '..kkhhhhhhhihhhhhiiikk..', '....kkkhhhhhhhhiikkk....', '.......kkssssddkk.......', '........kkkkkkkk........'] },
  bob: { front: [...DOME.slice(0, 4), '.khhHhhhhhhhhhhhiik.', '.khhhhhhhhhhhhhhiik.', 'khhhhhhhhhhhhhhhiiik', 'khhh............iiik', 'khhh............iiik', 'khhh............iiik', 'khhh............iiik', 'khhh............iiik', 'khhh............iiik', 'khhhk..........kiiik', '.khhhk........khiik.', '..kkk..........kkk..'], back: [...DOME.slice(0, 4), '.khhHhhhhhhhhhhhiik.', '.khhhhhhhhhhhhhhiik.', ...Array(9).fill('khhhhhhhhhhhhhhhiiik'), '.khhhhhhhhhhhhhiiik.', '..kkkkkkkkkkkkkkkk..', '......kkkkkkkk......'] },
  cap: { up: 2, front: [...CAPTOP, '.kAAAAAAAAAAAAAAAAk.', 'kAAAAAAAAAAAAAAAAAAk', '.kkkkkkkkkkkkkkkkkk.', '.kh..............ik.'], back: [...CAPTOP, '.kaaaaakkkkkaaaeeek.', '.kaaaakhhhhhkaaeeek.', '.kkkkkkkkkkkkkkkkkk.', ...REAR.slice(7)] },
  knit: { up: 4, front: [...KNIT, '.kh..............ik.'], back: [...KNIT, ...REAR.slice(7)] }
};

const TOP = ['', '..........kkkkkk', '........kkhhhhhh', '......kkhhHHHhhh', '.....khhHHhhhhhh', '....khhHHhhhhhhh', '....khhHhhhhhhhh', '...khhhhhhhhhhhh', '...khhhhhhhhhhhh', '...khhhhhhhhhhhh'];
const PART = [...TOP, '...khhhhhhhhhhi.', '...khhhhhhhi....', '...khhhhhi......', '...khhhi........', '...kkk..........'];
const BIGHAIR = {
  short: [...TOP, '...khhhhhhhihhhh', '...khhhihh..hhhi', '...khhi.h....hi.', '...khi..........', '...kk...........'],
  spiky: ['......k....k...k', '.....khk..khkkkh', '..k..khhkkhhhhhh', '..kkkhhhhhHHhhhh', '..khhhhhHHhhhhhh', '...khhhHHhhhhhhh', '.kkhhhhHhhhhhhhh', '..khhhhhhhhhhhhh', '...khhhhhhhhhhhh', '...khhhhhhhhhhhh', '...khhkhhhkhhhhk', '...khhkhhk.khhk.', '...khk.khk..kk..', '...kk..kk.......'],
  puffs: PART, bun: PART, braids: PART, pony: PART,
  buzz: ['', '', '.........kkkkkkk', '.......kkhhhhhhh', '......khhhhhhhhh', '.....khhhhhhhhhh', '....khhhhhhhhhhh', '....khhhhhhhhhhh', '...khhhhhhiiiiii', '...khhhhi.......', '...khhi.........', '...khi..........', '...kk...........'],
  curly: ['.......kkkkkkkkk', '....kkkhhhhhhhhh', '...khhhHHhhhihhh', '..khhHHhhhhhhhhh', '.khhHhhhhihhhhhh', '.khhhhhhhhhhhihh', 'khhhhihhhhhhhhhh', 'khhhhhhhhihhhhhh', 'khhihhhhhhhhhihh', 'khhhhhhhhhhhhhhh', 'khhhhhihh.hhh.hh', 'khhhhhhh........', 'khhihhh.........', 'khhhhhk.........', 'khhhhk..........', '.khhhk..........', '.khhk...........', '..kk............'],
  bob: ['', '..........kkkkkk', '........kkhhhhhh', '......kkhhHHHhhh', '....kkhhHHhhhhhh', '...khhhHHhhhhhhh', '...khhhHhhhhhhhh', ...Array(4).fill('..khhhhhhhhhhhhh'), '..khhhhiiiiiiiii', ...Array(10).fill('..khhh..........'), '..khhhk.........', '...kkk..........'],
  cap: ['..........kkkkkk', '.......kkkaaaaaa', '.....kkaaAAAaaaa', '....kaaaAAaaaaaa', '....kaaAAaaaaaaa', '...kaaaAaaaaaaaa', '...kaaaaaaaaaaaa', '...kaaaaaaaaaaaa', '...kaaaaaaaaaaaa', '..kkkkkkkkkkkkkk', '.kAAAAAAAAAAAAAA', '.kAAAAAAAAAAAAAA', '..kkkkkkkkkkkkkk', '...khh..........', '...kk...........'],
  knit: ['.............kAA', '............kAAA', '........kkkkkAAA', '......kkaaaaaaaa', '.....kaaaaaaaaaa', '....kaaaaaeaaaaa', '....kaaaaaeaaaaa', '...kaaaaaaeaaaaa', '..kkkkkkkkkkkkkk', '..kAAAAeAAAAeAAA', '..kAAAAeAAAAeAAA', '..kkkkkkkkkkkkkk', '...khh..........', '...kk...........']
};
const BIGPUFF = ['...kkkk..', '.kkhhhhk.', '.khHHhhhk', 'khHHhhhhk', 'khHhhhhik', 'khhhhhhik', 'khhhhhiik', '.khhhiik.', '..kaaek..', '...kkk...'];
const BIGBUN = ['..khHhhhk.', '.khHhhhhik', '.kaaaaaaek'], BIGTAIL = ['.kkkkk..', 'kahhhhk.', 'kahHhhik', 'kahHhhik', '.khhhhik', '..khhhik', '..khhhik', '..khhhik', '..khhik.', '.khhhik.', '.khhik..', '.kkkk...'], BIGBRAID = ['.khhk.', 'khHhik', 'khhhik', '.khik.', 'khHhik', 'khhhik', '.khik.', '.kaek.', '.khik.', '.khik.', '..kk..'];
/* ---------- 32x37 portraits ---------- the left half is drawn, the right half mirrors it with a shaded edge */
const BUST = ['', '', '', '............kkkk', '.........kkkssss', '.......kksssssss', '......ksssssssss', '.....kssssssssss', '.....kssssssssss', ...Array(7).fill('....ksssssssssss'), '..kkksssssssssss', '.kssksssssssssss', '.ksddsssssssssss', '.kssksssssssssss', '..kkksssssssssss', ...Array(3).fill('....ksssssssssss'), '.....kssssssssss', '.....kssssssssss', '......ksssssssss', '.......kssssssss', '........kkssssss', '..........kkkkkk', '......kkkssdkkkk', '....kkwwwwwttddd', '...kwwwwwwwwwttt', '..kwwwwwwwwwwwww', '..kwwkwwwwwwwwww', '..kwwkwwwwwwwwww', '..kwwkwwwwwwwwww'];
const EYE = { // nine wide, the pupil looks towards the nose; the right eye is the mirror
  open: ['..kkkkk..', '.kWWWWWk.', 'kWWWWWWWk', 'kWWWWkkWk', 'kWWWWkkWk', 'kWWWWkkWk', '.kWWWWWk.', '..kkkkk..'],
  happy: ['..kkkkk..', '.kWWWWWk.', 'kWWWWWWWk', 'kWWWWkkWk', 'kWWWWkkWk', 'kWkkkkkWk', '.kksssskk', '.........'],
  sad: ['.........', '...kkkkkk', '.kkkWWWWk', 'kWWWWWWWk', 'kWWWkkWWk', 'kWWWkkWWk', '.kWWWWWk.', '..kkkkk..'],
  focus: ['.........', '.kkkk....', 'kWWWkkkkk', 'kWWWWkkWk', 'kWWWWkkWk', 'kWWWWkkWk', '.kWWWWWk.', '..kkkkk..'],
  shout: ['..kkkkk..', '.kWWWWWk.', 'kWWWWWWWk', 'kWWWWWWWk', 'kWWWkkWWk', 'kWWWWWWWk', '.kWWWWWk.', '..kkkkk..'],
  dizzy: ['.........', 'kk....kk.', '.kk..kk..', '..kkkk...', '..kkkk...', '.kk..kk..', 'kk....kk.', '.........']
};
const RIM = ['..ooooo..', '.oo...oo.', 'oo.....oo', 'o.......o', 'o.......o', 'oo.....oo', '.oo...oo.', '..ooooo..'];
const NOSE = ['..nnnnnn..', '.nNNnnnnf.', 'knNNnnnnfk', 'knnnnnnnfk', '.knnnnffk.', '..kkkkkk..'];
const MOUTH = {
  calm: ['k..........k', '.kk......kk.', '...kkkkkk...'], focus: ['', '..kkkkkkk...'],
  happy: ['kkkkkkkkkkkkkkkk', 'kWWWWWWWWWWWWWWk', '.kWWWWWWWWWWWWk.', '..kmmmmmmmmmmk..', '...kkmrrrrmkk...', '.....kkkkkk.....'],
  sad: ['...kkkkkk...', '.kk......kk.', 'k..........k'], dizzy: ['.kk..kk..kk.', 'k..kk..kk..k'],
  shout: ['..kkkkkkkk..', '.kWWWWWWWWk.', 'kmmmmmmmmmmk', 'kmmmmmmmmmmk', '.kmmrrrrmmk.', '..kkkkkkkk..']
};
const BROW = { calm: ['', '.iiiii.'], happy: ['.iiiii.', 'i.....i'], sad: ['....iii', '.iii...', 'i......'], focus: ['ii.....', '.iiii..', '....iii'], shout: ['ii.....', '.iiii..', '....iii'], dizzy: ['.iiiii.'] };
/* ---------- everyone and everything else ---------- */
const FAN = {
  sit: ['..kkkk..', '.khhhhk.', '.khsshk.', '.ksksksk'.slice(0, 8), '.kssssk.', 'kwwwwwwk', 'kwwwwwxk', 'kwwwwwxk', 'kwwwwwxk', 'kwwwwwxk'],
  up: ['s.kkkk.s', 'skhhhhks', 'kkhsshkk', 'kkskskkk', '.ksmmsk.', 'kwwwwwwk', '.kwwwxk.', '.kwwwxk.', '.kwwwxk.', '.kwwwxk.']
};
const CUP = ['..kkkkkkkkkkkk..', '..kyyWWyyyyyzk..', 'kkkyyWyyyyyyzkkk', 'kyyyyWyyyyyyzyzk', 'kykkyWyyyyyyzkzk', 'kykkyWyyyyyyzkzk', 'kyykyyyyyyyzkyzk', '.kyyyyyyyyyzyzk.', '..kkkyyyyyzkkk..', '....kyyyyyzk....', '.....kyyyzk.....', '......kyzk......', '......kyzk......', '.....kyyyzk.....', '....kyyyyyzk....', '...kkkkkkkkkk...', '...kbbbbbbbbk...', '...kbbyyyybbk...', '...kbbbbbbbbk...', '...kkkkkkkkkk...'];
const BALLS = [ // two turns of the ball at each size, largest first
  [['...kkkk..', '.kkWWWWk.', '.kWWkkWWk', 'kWWkkkkWk', 'kWWWkkWWk', 'kkWWWWWkk', 'kkkWWWekk', '.kkWeeek.', '..kkkkk..'], ['..kkkkk..', '.kkkWWWk.', 'kkkWWWWWk', 'kWWWWWWWk', 'kWWWkkWWk', 'kWWkkkkek', 'kkWWkkeek', '.kkWWeek.', '...kkkk..']],
  [['..kkkk..', '.kWWWWk.', 'kWWkkWWk', 'kWkkkkWk', 'kWWkkWWk', 'kkWWWWek', '.kkWeek.', '..kkkk..'], ['..kkkk..', '.kkWWWk.', 'kkWWWWWk', 'kWWWWWWk', 'kWWkkWWk', 'kWkkkkek', '.kWkkek.', '..kkkk..']],
  [['..kkk..', '.kWWWk.', 'kWkkWWk', 'kWkkkWk', 'kWWkWek', '.kWeek.', '..kkk..'], ['..kkk..', '.kkWWk.', 'kkWWWWk', 'kWWWWWk', 'kWWkkek', '.kWkek.', '..kkk..']],
  [['.kkkk.', 'kWWWWk', 'kWkkWk', 'kWkkWk', 'kWWeek', '.kkkk.'], ['.kkkk.', 'kkWWWk', 'kWWWWk', 'kWWWWk', 'kWkkek', '.kkkk.']]
];
const TINY = { 0: ['www', 'w.w', 'w.w', 'w.w', 'www'], 1: ['.w', 'ww', '.w', '.w', '.w'], 2: ['www', '..w', 'www', 'w..', 'www'], 3: ['www', '..w', '.ww', '..w', 'www'], 4: ['w.w', 'w.w', 'www', '..w', '..w'], 5: ['www', 'w..', 'www', '..w', 'www'], 6: ['www', 'w..', 'www', 'w.w', 'www'], 7: ['www', '..w', '..w', '.w.', '.w.'], 8: ['www', 'w.w', 'www', 'w.w', 'www'], 9: ['www', 'w.w', 'www', '..w', 'www'] };

/* ---------- colour ---------- */
const shade = (h, k = .72) => { const c = C(h); return rgb((c & 255) * k + 14 * (1 - k), (c >> 8 & 255) * k, (c >> 16 & 255) * k + 60 * (1 - k)); };
const glow = h => mix(C(h), WHITE, .45);
const SKIN = { a: ['#ffd8b0', '#e8a078'], b: ['#f0b484', '#c47c50'], c: ['#cc8c54', '#94583a'], d: ['#94603c', '#643c28'] };
const BASEPAL = { k: INK, W: WHITE, m: C('#a02840'), r: C('#f07080'), y: C('#ffd840'), z: C('#d88818'), j: C('#78c8ff'), b: C('#382c48'), e: C('#b8c0d8') };
const kitPal = ([shirt, trim, shorts, socks]) => ({ w: C(shirt), x: shade(shirt), t: C(trim), u: shade(trim), p: C(shorts), q: shade(shorts), c: C(socks), v: shade(socks) });
const lookPal = o => ({ s: C(SKIN[o.skin][0]), d: C(SKIN[o.skin][1]), l: mix(C(SKIN[o.skin][0]), C('#f04868'), .42), h: C(o.hc), i: shade(o.hc, .66), H: glow(o.hc), n: mix(C(SKIN[o.skin][0]), C('#f05048'), .3), N: mix(C(SKIN[o.skin][0]), WHITE, .5), f: mix(C(SKIN[o.skin][1]), C('#d04038'), .35), a: C(o.ac || '#ffd840'), e: shade(o.ac || '#ffd840'), A: o.ac2 ? C(o.ac2) : glow(o.ac || '#ffd840'), o: C(o.specs || '#2868e0') });

const DOG = [
  ['......kkkkkkk...........', '....kkWWWWWWWkk.........', '...kaaWWWWWWWWWk........', '..kaaaaWWkWWkWWk........', '..kaaaaWWkWWkWWWkkkk....', '.kaaaaaWWkWWkWWWWWkkk...', '.kaaaakWWWWWWWWWWWkkk...', '.kaaaakWWWWWWWWWWWWk....', '..kaak.kWWkkkkkkkkk.....', '...kk..kWWWkmmmk........', '......kWWWWWkmmk........', '.....kyyyyyyykk.........', '....kWWWWWWWWk..........', '...kWWWWWWWWWWk.........', 'kk.kWaaaWWWWWWk.........', 'kWkkaaaaaWWWWWk.........', 'kWWkaaaaaWkWWkWk........', '.kWkaaaaWWkWWkWk........', '..kkWWWWWWkWWkWkk.......', '...kkkkkkkkkkkkkk.......'],
  ['......kkkkkkk...........', '....kkWWWWWWWkk..kkk....', '...kaaWWWWWWWWWkkWkkk...', '..kaaaaWkWkWkWWWWWkkk...', '.kaaaaaWWkWWWkWWWWWWk...', '.kaaaaaWWWWWWWWWkkkk....', '.kaaaakWWWWWWkkkmmk.....', '..kaaakWWWWWWkmmmk......', '...kkk.kWWWWWWkkkk......', '.......kWWWWWWk.........', '......kWWWWWWWk.........', '.....kyyyyyyykk.........', '....kWWWWWWWWk..........', '...kWWWWWWWWWWk.........', 'k..kWaaaWWWWWWk.........', 'kk.kaaaaaWWWWWk.........', 'kWkkaaaaaWkWWkWk........', 'kWWkaaaaWWkWWkWk........', '.kkkWWWWWWkWWkWkk.......', '...kkkkkkkkkkkkkk.......']
];
/* ---------- the teams ---------- kit: [shirt, trim, shorts, socks]
   build: ancho, alto, bajo (field players only, so every keeper covers the same space)
   freck freckles, gap missing tooth, band sticking plaster, lash eyelashes, stache moustache */
let nKids = 0;
const kid = (num, name, hair, skin, hc, o = {}) => ({ id: ++nKids, num, name, hair, skin, hc, ...o });
const TEAMS = [
  { name: 'Los Pichangueros', abbr: 'PCH', kit: ['#e82c3c', '#ffffff', '#2850c8', '#ffffff'], gkKit: ['#30b860', '#ffe050', '#183860', '#30b860'], gl: '#ffe050', gk: kid(1, 'Sansón', 'cap', 'a', '#784428', { ac: '#2850c8', ac2: '#ffffff', band: 1 }), men: [
    kid(9, 'Pirueta', 'spiky', 'b', '#643420', { freck: 1 }), kid(10, 'Budín', 'short', 'c', '#302030', { build: 'ancho' }), kid(7, 'Miga', 'bob', 'b', '#302c48', { build: 'bajo', specs: '#2868e0' }), kid(11, 'Bisonte', 'curly', 'd', '#4c2c28', { build: 'alto', gap: 1 }), kid(8, 'Cereza', 'pony', 'a', '#e04828', { ac: '#58d0f0', freck: 1, lash: 1 })],
    bench: [kid(12, 'Coco', 'buzz', 'b', '#a87850', { gap: 1 }), kid(14, 'Plumita', 'puffs', 'd', '#382438', { ac: '#ffd840', lash: 1, build: 'bajo' }), kid(15, 'Tití', 'short', 'a', '#d8902c', { band: 1 }), kid(13, 'Botines', 'braids', 'c', '#402838', { ac: '#58d0f0', build: 'ancho' })] },
  { name: 'Los Girasoles', abbr: 'GIR', kit: ['#ffd830', '#189050', '#189050', '#ffffff'], gkKit: ['#f07898', '#ffffff', '#683068', '#f07898'], gl: '#ffffff', lvl: 0, venue: 0, num: '#189050', gk: kid(1, 'Peca', 'bun', 'a', '#a85830', { ac: '#58d0f0', freck: 1, lash: 1 }), men: [
    kid(9, 'Fideo', 'buzz', 'c', '#402838', { build: 'alto' }), kid(5, 'Trenza', 'braids', 'a', '#e8a840', { ac: '#f05068', lash: 1 }), kid(7, 'Rulo', 'curly', 'b', '#784428', { build: 'ancho' }), kid(10, 'Chispa', 'short', 'd', '#302030', { build: 'bajo' }), kid(8, 'Gorrita', 'cap', 'a', '#a85830', { ac: '#189050', ac2: '#ffffff', gap: 1 })] },
  { name: 'Puerto Azul', abbr: 'PUE', kit: ['#70c8f8', '#ffffff', '#203878', '#70c8f8'], gkKit: ['#ff8c38', '#203878', '#203878', '#ff8c38'], gl: '#ffffff', lvl: .25, venue: 1, num: '#203878', gk: kid(1, 'Pulpo', 'curly', 'd', '#302030', { gap: 1 }), men: [
    kid(10, 'Gaviota', 'pony', 'a', '#f8d870', { ac: '#f05068', lash: 1, build: 'alto' }), kid(4, 'Erizo', 'spiky', 'a', '#d85028', { build: 'bajo', freck: 1 }), kid(7, 'Marea', 'bob', 'c', '#302030', { lash: 1 }), kid(9, 'Ancla', 'buzz', 'd', '#302030', { build: 'ancho' }), kid(11, 'Coral', 'bun', 'b', '#f07890', { specs: '#e03850' })] },
  { name: 'Los Cometas', abbr: 'COM', kit: ['#ff8020', '#282040', '#282040', '#ff8020'], gkKit: ['#40b0e0', '#ffffff', '#204878', '#40b0e0'], gl: '#ffd840', lvl: .5, venue: 2, num: '#ffffff', gk: kid(1, 'Bruma', 'braids', 'c', '#302030', { ac: '#ffd840', lash: 1 }), men: [
    kid(9, 'Cohete', 'spiky', 'c', '#302030', { build: 'alto' }), kid(10, 'Estela', 'puffs', 'a', '#d85028', { ac: '#58e0a0', freck: 1 }), kid(6, 'Tuerca', 'cap', 'b', '#402838', { ac: '#282040', ac2: '#ff8020', build: 'ancho' }), kid(8, 'Zigzag', 'curly', 'a', '#f8cc48', { specs: '#38a058' }), kid(7, 'Rayita', 'short', 'b', '#302030', { build: 'bajo', gap: 1 })] },
  { name: 'Los Búhos', abbr: 'BUH', kit: ['#7848c0', '#ffd840', '#382058', '#7848c0'], gkKit: ['#383050', '#ffd840', '#383050', '#ffd840'], gl: '#ffd840', lvl: .75, venue: 3, num: '#ffd840', gk: kid(1, 'Insomnio', 'short', 'a', '#302840', { specs: '#ffd840' }), men: [
    kid(9, 'Luna', 'bob', 'a', '#d8d0f0', { lash: 1 }), kid(10, 'Sombra', 'curly', 'd', '#302030', { specs: '#ffd840', build: 'ancho' }), kid(4, 'Vela', 'braids', 'b', '#402838', { ac: '#ffd840', build: 'alto' }), kid(8, 'Farol', 'spiky', 'c', '#58d0f0', { band: 1 }), kid(7, 'Siesta', 'bun', 'a', '#302840', { ac: '#f05068', build: 'bajo' })] },
  { name: 'Zorros de Nieve', abbr: 'ZOR', kit: ['#ffffff', '#48a8e8', '#48a8e8', '#ffffff'], gkKit: ['#f05068', '#ffffff', '#702848', '#f05068'], gl: '#ffffff', lvl: 1, venue: 4, num: '#2868c0', gk: kid(1, 'Iglú', 'knit', 'a', '#e8a840', { ac: '#f05068', ac2: '#ffffff' }), men: [
    kid(10, 'Nieve', 'spiky', 'a', '#e8f4ff'), kid(9, 'Oso', 'knit', 'c', '#302030', { ac: '#f07830', ac2: '#ffffff', build: 'ancho' }), kid(7, 'Copo', 'knit', 'a', '#f8d870', { ac: '#48a8e8', ac2: '#ffffff', build: 'bajo', lash: 1 }), kid(8, 'Bufanda', 'knit', 'b', '#784428', { ac: '#58c878', ac2: '#ffffff', freck: 1 }), kid(11, 'Trineo', 'knit', 'a', '#a85830', { ac: '#8858d0', ac2: '#ffffff', specs: '#e03850', build: 'alto' })] }
];
const COACH = kid(0, 'Míster Silbato', 'cap', 'b', '#686070', { ac: '#e82c3c', ac2: '#ffffff', stache: 1, build: 'ancho', team: { kit: ['#28408c', '#ffffff', '#28408c', '#ffffff'], num: '#28408c' } });
const dress = (L, T, kit) => { L.pal = { ...BASEPAL, ...kitPal(kit), ...lookPal(L) }; L.team = T; };
dress(COACH, COACH.team, COACH.team.kit);
for (const T of TEAMS) {
  T.squad = [...T.men, ...(T.bench || [])]; for (const L of T.squad) dress(L, T, T.kit);
  dress(T.gk, T, T.gkKit); Object.assign(T.gk.pal, { g: C(T.gl), G: shade(T.gl) }); T.gk.keeper = 1;
  T.col = C(T.kit[0]); T.col2 = C(T.kit[2]);
}
/* ---------- baking ---------- each picture is put together once, then kept */
const SPR = {};
const blank = (w, h) => ({ w, h, d: new Uint32Array(w * h) });
function put(s, rows, x, y, pal) {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const X = x + i, Y = y + j; if (r[i] !== '.' && X >= 0 && Y >= 0 && X < s.w && Y < s.h) s.d[Y * s.w + X] = pal[r[i]] ?? 0xffff00ff; } });
}
function mirror(s) { for (let y = 0; y < s.h; y++) s.d.subarray(y * s.w, y * s.w + s.w).reverse(); }
const bake = (key, rows, pal) => { if (!SPR[key]) { const s = SPR[key] = blank(Math.max(...rows.map(r => r.length)), rows.length); put(s, rows, 0, 0, pal); } return SPR[key]; };
/* Body shapes are made from the same drawing: extra columns down the middle, or a row more or less. */
function shape(P, build) {
  if (!build) return P; let g = P.g.map(r => r.padEnd(P.g[0].length, '.')), { ax, hx, hy } = P; const sock = g.findIndex(r => /cc/.test(r));
  if (build === 'ancho') { g = g.map(r => { const a = r[ax - 1], b = r[ax], q = /^[dvb]kk[scb]$/.test(r.slice(ax - 2, ax + 2)) || a === "." || b === "." ? "." : a; return r.slice(0, ax) + q.repeat(4) + r.slice(ax); }); ax += 2; hx += 2; }
  if (build === 'alto') { g.splice(sock, 0, g[sock]); g.splice(2, 0, g[2]); }
  if (build === 'bajo') { g.splice(sock, 1); g.splice(3, 1); }
  return { ...P, g, ax, hx, hy };
}
function putHead(s, L, x, y, front, mood) {
  const K = HAIR[L.hair], side = front ? 2 : 1, extra = list => (list || []).forEach(([rows, dx, dy, only]) => { if (!only || only === side) put(s, rows, x + dx, y + dy, L.pal); });
  extra(K.under); put(s, front ? (L.build === 'ancho' ? CHUBBY : FACE) : K.back, front ? x : x + (K.dx || 0), front ? y : y - (K.up || 0), L.pal);
  if (front) {
    const at = (rows, dx, dy) => put(s, rows, x + dx, y + dy, L.pal);
    at(MOOD[mood], 0, 6);
    if (L.freck && mood !== 'sad') { at(['f.f'], 3, 12); at(['f.f'], 14, 12); }
    if (L.band) at(["WeeW"], 8, 12);
    if (L.lash && mood !== 'sad' && mood !== 'dizzy') { at(['k'], 3, 8); at(['k'], 16, 8); }
    if (L.gap && /happy|shout/.test(mood)) at(["k"], 11, 14);
    put(s, K.front, x + (K.dx || 0), y - (K.up || 0), L.pal);
    if (L.specs && mood !== 'dizzy') at(SPECS, 0, 7);
    if (L.stache) at(['....kkkkkkkkkkkk....', '...khhhhhhhhhhhhk...', '...khhkkkkkkkkhhk...', '....kk........kk....'], 0, 12);
  }
  extra(K.over);
}
function person(L, pose, flip, mood) { // 64x64 picture, feet at the middle of the bottom edge
  const front = BODY[pose].front || mood; mood = mood || 'calm';
  const id = L.id + pose + (front ? mood : '') + (flip ? '<' : ''); if (SPR[id]) return SPR[id];
  const P = L.keeper ? BODY[pose] : shape(BODY[pose], L.build), s = SPR[id] = blank(64, 64), ox = 32 - P.ax, oy = 64 - P.g.length, hy = P.hy - (P.over ? 0 : 2);
  const g = L.keeper && /cheer|leap/.test(pose) ? P.g.map((r, i) => i < 4 ? r.replace(/s/g, 'g').replace(/d/g, 'G') : r) : P.g;
  if (P.over) putHead(s, L, ox + P.hx, oy + hy, front, mood);
  put(s, g, ox, oy, L.pal);
  if (!P.over) putHead(s, L, ox + P.hx, oy + hy, front, mood);
  if (flip) mirror(s);
  if (!front && L.num) { // shirt number, never mirrored
    const ds = [...String(L.num)].map(c => TINY[c]), w = ds.reduce((a, d) => a + d[0].length + 1, -1); let x = 32 - Math.ceil(w / 2);
    for (const d of ds) { put(s, d, x, oy + (pose === 'sad' ? 8 : 2), { w: C(L.team.num || '#ffffff') }); x += d[0].length + 1; }
  }
  return s;
}
/* o: flip, mood (turns them to face us), z: doublings in size */
const drawPerson = (L, pose, x, y, o = {}) => { const z = o.z || 0, k = 1 << z; sprite(big(person(L, pose, o.flip, o.mood), z), Math.round(x) - 32 * k, Math.round(y) - 64 * k + 1); };
const drawDog = (x, y, o = {}) => { const s = bake('dog' + (o.bark ? 1 : 0), DOG[o.bark ? 1 : 0], { ...BASEPAL, a: C('#a86840') }), k = 1 << (o.z || 0); sprite(big(s, o.z || 0), Math.round(x) - 9 * k, Math.round(y) - 20 * k + 1, o.flip); };
function portrait(L, mood = 'calm') {
  const id = 'P' + L.id + mood; if (SPR[id]) return SPR[id];
  const s = SPR[id] = blank(32, 37), dark = { s: 'd', w: 'x', t: 'u', h: 'i', a: 'e', A: 'e' };
  const half = rows => rows.forEach((r, y) => { const first = r.search(/[^.]/); put(s, [r], 0, y, L.pal); for (let x = 0; x < r.length; x++) if (r[x] !== '.') put(s, [x - first < 4 && dark[r[x]] ? dark[r[x]] : r[x]], 31 - x, y, L.pal); });
  const at = (rows, x, y) => put(s, rows, x, y, L.pal), turn = rows => rows.map(r => [...r.padEnd(rows[0].length, '.')].reverse().join('')), pair = (rows, x, y) => { at(rows, x, y); at(turn(rows), 32 - x - rows[0].length, y); };
  if (L.hair === 'puffs') { at(BIGPUFF, 0, 0); at(turn(BIGPUFF), 23, 0); } if (L.hair === 'pony') at(BIGTAIL, 24, 3);
  half(BUST); if (L.build === 'ancho') pair(['kss', 'kss', 'kss', 'kss', '.ks'], 3, 21);
  half(BIGHAIR[L.hair]); if (L.hair === 'bun') at(BIGBUN, 11, 0); if (L.hair === 'braids') { at(BIGBRAID, 1, 21); at(BIGBRAID, 25, 21); }
  pair(['lll', 'lll'], 6, 21); if (L.freck) pair(['f.f', '.f.'], 6, 21);
  at(MOUTH[mood], 16 - (MOUTH[mood].at(-1).length >> 1), mood === 'happy' || mood === 'shout' ? 23 : 25); if (L.gap && /happy|shout/.test(mood)) at(['kk', 'kk'], 17, 24);
  pair(EYE[mood] || EYE.open, 7, 12); if (L.specs) pair(RIM, 7, 12); if (L.lash && mood !== 'dizzy') pair(['k..', '.k.'], 5, 13);
  at(NOSE, 11, 17); if (L.band) at(['eWWWWe', 'eWeeWe', 'eWWWWe'], 13, 18);
  if (!/cap|knit/.test(L.hair)) pair(BROW[mood], 7, 9);
  if (mood === 'sad') at(['jj', 'jj', 'jj', 'jj'], 8, 20);
  if (L.stache) at(['...kkkkkkkkkkkkkk...', '.kkhhhhhhhhhhhhhhkk.', 'khhhhhhhhhhhhhhhhhhk', 'khhhhkkkkkkkkkkhhhhk', '.kkkk..........kkkk.'], 6, 22);
  return s;
}
