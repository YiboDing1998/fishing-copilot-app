/* Species art and card facts, keyed by catalog species code. First taken from the design prototype (fish-app H5:
   photo cut-outs, card facts, titles), then filled in here by hand for all 32 species. Photos: iNaturalist (CC0 / CC BY), backgrounds removed.
   All 32 catalog species have a photo; every fish faces right. The prototype's California Halibut cut-out is not used:
   the catalog species is Pacific Halibut. */

export const FISH_PHOTOS: Record<string, { source: number; aspect: number }> = {
  lmb: { source: require('../../../../assets/fish/lmb.webp'), aspect: 3.102 },
  smb: { source: require('../../../../assets/fish/smb.webp'), aspect: 2.742 },
  rbt: { source: require('../../../../assets/fish/rbt.webp'), aspect: 3.636 },
  brn: { source: require('../../../../assets/fish/brn.webp'), aspect: 3.73 },
  kok: { source: require('../../../../assets/fish/kok.webp'), aspect: 3.152 },
  chk: { source: require('../../../../assets/fish/chk.webp'), aspect: 3.959 },
  ccf: { source: require('../../../../assets/fish/ccf.webp'), aspect: 2.723 },
  blg: { source: require('../../../../assets/fish/blg.webp'), aspect: 1.781 },
  bcr: { source: require('../../../../assets/fish/bcr.webp'), aspect: 2.484 },
  sth: { source: require('../../../../assets/fish/sth.webp'), aspect: 4.173 },
  cct: { source: require('../../../../assets/fish/cct.webp'), aspect: 4.715 },
  wae: { source: require('../../../../assets/fish/wae.webp'), aspect: 2.639 },
  nop: { source: require('../../../../assets/fish/nop.webp'), aspect: 5.429 },
  wct: { source: require('../../../../assets/fish/wct.webp'), aspect: 3.502 },
  brk: { source: require('../../../../assets/fish/brk.webp'), aspect: 2.784 },
  lkt: { source: require('../../../../assets/fish/lkt.webp'), aspect: 4.153 },
  gdt: { source: require('../../../../assets/fish/gdt.webp'), aspect: 3.29 },
  mwf: { source: require('../../../../assets/fish/mwf.webp'), aspect: 4.497 },
  bbh: { source: require('../../../../assets/fish/bbh.webp'), aspect: 3.519 },
  ccp: { source: require('../../../../assets/fish/ccp.webp'), aspect: 2.343 },
  bur: { source: require('../../../../assets/fish/bur.webp'), aspect: 5.241 },
  pks: { source: require('../../../../assets/fish/pks.webp'), aspect: 2.051 },
  yep: { source: require('../../../../assets/fish/yep.webp'), aspect: 2.576 },
  rkb: { source: require('../../../../assets/fish/rkb.webp'), aspect: 2.082 },
  coh: { source: require('../../../../assets/fish/coh.webp'), aspect: 3.29 },
  sok: { source: require('../../../../assets/fish/sok.webp'), aspect: 3.304 },
  pnk: { source: require('../../../../assets/fish/pnk.webp'), aspect: 3.348 },
  chm: { source: require('../../../../assets/fish/chm.webp'), aspect: 3.128 },
  lcd: { source: require('../../../../assets/fish/lcd.webp'), aspect: 2.275 },
  blk: { source: require('../../../../assets/fish/blk.webp'), aspect: 2.452 },
  hal: { source: require('../../../../assets/fish/hal.webp'), aspect: 2.468 },
  alb: { source: require('../../../../assets/fish/alb.webp'), aspect: 3.089 },
};

type Bi = [en: string, zh: string];
export type CardFacts = { skills: { name: Bi; text: Bi }[]; temp: string; time: Bi; bait: Bi; avoid: Bi };

export const CARD_FACTS: Record<string, CardFacts> = {
  lmb: {
    skills: [
      { name: ['Weed ambush', '草丛伏击'], text: ['Waits in weeds and wood, then hits passing bait.', '躲在水草和倒木边，等小鱼游过再突袭。'] },
      { name: ['Jump & shake', '跳水甩头'], text: ['Leaps and shakes its head to throw the hook.', '中鱼后会跃出水面甩头，想把钩甩掉。'] },
    ],
    temp: '65–80°F',
    time: ['Dawn · dusk', '清晨 · 黄昏'],
    bait: ['Soft plastic worm', '软虫'],
    avoid: ['Bright sun, loud steps', '强光、岸边脚步'],
  },
  smb: {
    skills: [
      { name: ['Current holder', '激流守点'], text: ['Sits behind rocks in moving water.', '在流水里躲在石头后面等食物。'] },
      { name: ['Bronze brawler', '青铜斗士'], text: ['Pound for pound one of the hardest fighters.', '同等体重下最能打的鱼之一。'] },
    ],
    temp: '60–75°F',
    time: ['Morning', '上午'],
    bait: ['Crawfish jig or tube', '小龙虾色铅头钩'],
    avoid: ['Boat shadow, bright sun', '船影、强光'],
  },
  rbt: {
    skills: [
      { name: ['Riffle feeder', '急流觅食'], text: ['Holds where fast water meets slow and eats drifting bugs.', '待在急缓水交界处，吃顺水漂来的虫。'] },
      { name: ['Easily spooked', '冷水警觉'], text: ['Clear cold water makes it shy of shadows.', '水清水冷时非常警觉，见影子就跑。'] },
    ],
    temp: '50–60°F',
    time: ['Morning', '上午'],
    bait: ['Inline spinner', '小旋转亮片'],
    avoid: ['Shadows, heavy line', '人影、粗线'],
  },
  brn: {
    skills: [
      { name: ['Undercut lurker', '暗岸潜伏'], text: ['Hides under cut banks and logs.', '躲在被掏空的河岸和倒木下面。'] },
      { name: ['Night hunter', '夜行猎手'], text: ['Big ones hunt other fish after dark.', '大个体天黑后专门捕食小鱼。'] },
    ],
    temp: '55–65°F',
    time: ['Dusk · night', '黄昏 · 夜晚'],
    bait: ['Jerkbait minnow', '米诺硬饵'],
    avoid: ['Shadows, footsteps', '人影、脚步'],
  },
  kok: {
    skills: [
      { name: ['Deep schooler', '深水群游'], text: ['Schools follow cool water down through summer.', '夏天跟着冷水层往深处成群移动。'] },
      { name: ['Plankton eater', '吃浮游生物'], text: ['Feeds on tiny plankton, so baits stay small.', '主要吃浮游生物，饵要很小。'] },
    ],
    temp: '50–55°F',
    time: ['Morning', '上午'],
    bait: ['Small spinner behind a dodger', '拖钓闪片 + 小亮片'],
    avoid: ['Trolling too fast', '拖钓速度太快'],
  },
  chk: {
    skills: [
      { name: ['Upstream run', '逆流洄游'], text: ['Returns to the river where it hatched.', '回到自己出生的河流产卵。'] },
      { name: ['Heavyweight', '重量级'], text: ['The largest Pacific salmon.', '太平洋鲑鱼里体型最大的一种。'] },
    ],
    temp: '45–60°F',
    time: ['First light', '天刚亮'],
    bait: ['Trolled spinner or roe', '拖钓亮片、鱼卵'],
    avoid: ['Boat noise', '船声'],
  },
  ccf: {
    skills: [
      { name: ['Night prowler', '夜间巡游'], text: ['Roams the bottom after dark.', '天黑后在水底来回巡游。'] },
      { name: ['Nose hunter', '靠嗅觉找食'], text: ['Finds food by smell more than sight.', '主要靠嗅觉而不是视觉找食。'] },
    ],
    temp: '70–85°F',
    time: ['Night', '夜晚'],
    bait: ['Chicken liver, cut bait', '鸡肝、切块鱼饵'],
    avoid: ['Very little', '很少'],
  },
  blg: {
    skills: [
      { name: ['School nibbler', '成群啄食'], text: ['Small schools pick at bait near docks.', '成群在码头边一点点啄饵。'] },
      { name: ['Bed guard', '护巢'], text: ['Guards round nests in the shallows in late spring.', '晚春在浅水做圆形鱼巢并守护。'] },
    ],
    temp: '70–80°F',
    time: ['Midday', '中午'],
    bait: ['Worm under a bobber', '浮漂 + 红虫'],
    avoid: ['Hardly anything', '几乎不怕'],
  },
  bcr: {
    skills: [
      { name: ['Brush pile hover', '树堆悬停'], text: ['Suspends around sunken brush and docks.', '悬停在沉木堆和码头下方。'] },
      { name: ['Low-light feeder', '弱光觅食'], text: ['Bites best as the light fades.', '光线变暗时咬口最好。'] },
    ],
    temp: '60–75°F',
    time: ['Dusk · night', '黄昏 · 夜晚'],
    bait: ['Small minnow or jig', '小米诺 / 小铅头'],
    avoid: ['Bright light', '强光'],
  },
  sth: {
    skills: [
      { name: ['River return', '洄游回河'], text: ['Ocean-run trout that climbs rivers in winter.', '在海里长大，冬天逆流回到河里。'] },
      { name: ['Acrobat', '空中翻腾'], text: ['Jumps again and again after the hook-set.', '中鱼后反复跳出水面。'] },
    ],
    temp: '40–55°F',
    time: ['First light', '天刚亮'],
    bait: ['Bead or roe under a float', '浮漂 + 鱼卵/珠子'],
    avoid: ['People in shallow water', '浅水里的人影'],
  },
  cct: {
    skills: [
      { name: ['Surface sipper', '水面吸食'], text: ['Rises to insects on the surface.', '会上浮到水面吃落水的虫子。'] },
      { name: ['Red slash', '喉部红纹'], text: ['Named for the red mark under its jaw.', '因下颚的红色纹路而得名。'] },
    ],
    temp: '50–60°F',
    time: ['Morning', '上午'],
    bait: ['Dry fly', '干毛钩'],
    avoid: ['Shadows', '人影'],
  },
  wae: {
    skills: [
      { name: ['Low-light eyes', '暗光夜眼'], text: ['Hunts near the bottom when the light is low.', '光线暗的时候贴着水底捕食。'] },
      { name: ['Edge patrol', '坡折巡边'], text: ['Holds on rocky bottom where it drops off.', '守在岩石底往深处落下去的边缘。'] },
    ],
    temp: '60–70°F',
    time: ['Dusk · night', '黄昏 · 夜晚'],
    bait: ['Nightcrawler jig', '铅头钩挂大蚯蚓慢拖'],
    avoid: ['Bright sun', '强光'],
  },
  nop: {
    skills: [
      { name: ['Weed torpedo', '草边鱼雷'], text: ['Hangs still by weeds, then shoots at passing fish.', '停在水草边不动，小鱼经过就猛冲。'] },
      { name: ['Invader', '入侵者'], text: ['Invasive in Washington: it eats young salmon.', '在华盛顿州是入侵鱼，会吃幼鲑。'] },
    ],
    temp: '60–70°F',
    time: ['Morning', '上午'],
    bait: ['Big spoon', '大亮片、大米诺'],
    avoid: ['Warm shallows', '太暖的浅水'],
  },
  wct: {
    skills: [
      { name: ['Bug picker', '专吃飞虫'], text: ['Takes land insects off the surface in late summer.', '夏末专吃掉到水面的陆生昆虫。'] },
      { name: ['Summer dive', '夏日深潜'], text: ['Drops off points into deep water when it is hot.', '天热时退到岬角外的深水。'] },
    ],
    temp: '50–60°F',
    time: ['Morning · dusk', '上午 · 黄昏'],
    bait: ['Dry fly, spinner', '干毛钩、小旋转亮片'],
    avoid: ['Loud steps', '靠近时动静大'],
  },
  brk: {
    skills: [
      { name: ['Cold-water flag', '冷水标志'], text: ['Lives only where water stays cold and rich in oxygen.', '只待在又冷、含氧又足的水里。'] },
      { name: ['Eager biter', '爱咬钩'], text: ['One of the easiest trout-like fish to fool.', '同类里最容易上钩的鱼之一。'] },
    ],
    temp: '48–55°F',
    time: ['Morning', '上午'],
    bait: ['Worm, spinner', '蚯蚓、小旋转亮片'],
    avoid: ['Warm water', '水温升高'],
  },
  lkt: {
    skills: [
      { name: ['Deep dweller', '深湖住客'], text: ['Stays in big, deep, cold lakes.', '住在又大又深的冷水湖里。'] },
      { name: ['Fish eater', '以鱼为食'], text: ['Grown ones live mostly on other fish.', '长大后主要靠吃别的鱼为生。'] },
    ],
    temp: '48–52°F',
    time: ['Morning', '上午'],
    bait: ['Trolled spoon', '深水拖钓亮片'],
    avoid: ['Warm surface', '温暖的表层水'],
  },
  gdt: {
    skills: [
      { name: ['High-lake gem', '高山珍宝'], text: ['Lives mostly in clear lakes high in the mountains.', '大多生活在清澈的高山湖里。'] },
      { name: ['Sharp eyes', '眼尖'], text: ['Very clear water lets it see you first.', '水太清，它往往先看到你。'] },
    ],
    temp: '45–58°F',
    time: ['Dawn · late day', '清晨 · 傍晚'],
    bait: ['Small dry fly', '小号干毛钩'],
    avoid: ['Heavy line', '粗线、人影'],
  },
  mwf: {
    skills: [
      { name: ['Bottom sifter', '底层翻找'], text: ['Picks insects and fish eggs off the bottom.', '在水底翻找昆虫幼虫和鱼卵。'] },
      { name: ['Fast-water fish', '急流常客'], text: ['At home in quick streams as well as lakes.', '湖里能住，水流快的溪里也能住。'] },
    ],
    temp: '50–64°F',
    time: ['Midday', '中午'],
    bait: ['Small nymph', '贴底的小号若虫钩'],
    avoid: ['Big baits', '太大的饵'],
  },
  bbh: {
    skills: [
      { name: ['Tough survivor', '耐活'], text: ['Puts up with warm, muddy water low in oxygen.', '水热、浑浊、缺氧都能忍。'] },
      { name: ['Eats anything', '不挑食'], text: ['Feeds on almost anything on the bottom.', '水底的东西几乎什么都吃。'] },
    ],
    temp: '70–85°F',
    time: ['Dusk · night', '黄昏 · 夜晚'],
    bait: ['Worm or liver', '蚯蚓、动物肝'],
    avoid: ['Very little', '很少'],
  },
  ccp: {
    skills: [
      { name: ['Mud rooter', '拱泥觅食'], text: ['Roots along the bottom for food.', '在水底拱泥找吃的。'] },
      { name: ['Heavy runner', '蛮力冲刺'], text: ['Big and strong; long runs once hooked.', '个头大、力气足，中鱼后跑得很远。'] },
    ],
    temp: '68–86°F',
    time: ['Dawn · evening', '清晨 · 傍晚'],
    bait: ['Dough or corn', '面团、玉米'],
    avoid: ['Heavy sinkers', '太重的铅坠'],
  },
  bur: {
    skills: [
      { name: ['Night cod', '夜行淡水鳕'], text: ['A freshwater cod that hunts fish at night.', '生活在淡水的鳕鱼，夜里捕食小鱼。'] },
      { name: ['Ice spawner', '冰下产卵'], text: ['Spawns under the ice in late winter.', '冬末在冰层下面产卵。'] },
    ],
    temp: '50–57°F',
    time: ['Night', '夜晚'],
    bait: ['Cut bait', '贴底的切块鱼饵'],
    avoid: ['Daylight', '白天、暖水'],
  },
  pks: {
    skills: [
      { name: ['Pocket fighter', '小个硬汉'], text: ['Pulls hard for its size.', '个头小，拉力却很足。'] },
      { name: ['Busy feeder', '吃个不停'], text: ['Feeds actively all through spring and summer.', '整个春夏都在积极找食。'] },
    ],
    temp: '73–85°F',
    time: ['Midday', '中午'],
    bait: ['Bobber + worm', '浮漂 + 蚯蚓'],
    avoid: ['Cold water', '冷水'],
  },
  yep: {
    skills: [
      { name: ['School mover', '成群贴底'], text: ['Travels in schools close to the bottom.', '成群贴着水底游动。'] },
      { name: ['Bait thief', '偷饵高手'], text: ['Nibbles the bait off before you notice.', '不知不觉就把饵啃光了。'] },
    ],
    temp: '62–72°F',
    time: ['Morning', '上午'],
    bait: ['Jig with worm', '小铅头钩挂蚯蚓'],
    avoid: ['Striking too soon', '提竿太急'],
  },
  rkb: {
    skills: [
      { name: ['Big bite', '胆大嘴大'], text: ['Hits lures almost as big as itself.', '连快赶上自己大小的假饵都敢咬。'] },
      { name: ['Rock lurker', '石缝伏兵'], text: ['Waits among rocks for food to pass.', '躲在石头间等食物经过。'] },
    ],
    temp: '70–85°F',
    time: ['Dawn · dusk', '清晨 · 黄昏'],
    bait: ['Jig or worm', '小铅头钩、蚯蚓'],
    avoid: ['Very little', '很少'],
  },
  coh: {
    skills: [
      { name: ['Rain runner', '等雨上溯'], text: ['Waits at the river mouth for rain, then runs up.', '聚在河口，等下雨涨水再往上游。'] },
      { name: ['Silver chaser', '银色追击'], text: ['At sea it hunts herring and other small fish.', '在海里追捕鲱鱼等小鱼。'] },
    ],
    temp: '48–55°F',
    time: ['First light', '天刚亮'],
    bait: ['Herring or spoon', '鲱鱼、亮片'],
    avoid: ['Low, clear rivers', '河水又低又清'],
  },
  sok: {
    skills: [
      { name: ['Red suit', '换上红装'], text: ['Turns bright red with a green head to spawn.', '产卵时全身变红，头变绿。'] },
      { name: ['Lake child', '湖中长大'], text: ['Young grow up in a lake before going to sea.', '幼鱼先在湖里长大，再去海里。'] },
    ],
    temp: '52–57°F',
    time: ['First light', '天刚亮'],
    bait: ['Small pink lure', '慢拖的粉色小假饵'],
    avoid: ['Water above 59°F', '59°F 以上的水'],
  },
  pnk: {
    skills: [
      { name: ['Odd-year run', '单数年洄游'], text: ['In Washington it returns only in odd years.', '在华盛顿州只有单数年才洄游。'] },
      { name: ['Humpback', '驼背'], text: ['Spawning males grow a big hump.', '产卵期的雄鱼背上会隆起大包。'] },
    ],
    temp: '52–57°F',
    time: ['Morning', '上午'],
    bait: ['Small pink jig', '粉色小铅头钩'],
    avoid: ['Even years', '双数年（没有鱼）'],
  },
  chm: {
    skills: [
      { name: ['Dog teeth', '犬牙'], text: ['Spawning males grow long fangs.', '产卵期的雄鱼会长出长长的尖牙。'] },
      { name: ['Tiger stripes', '虎纹'], text: ['Purple and green bars appear in fresh water.', '进入淡水后身上出现紫绿色条纹。'] },
    ],
    temp: '52–57°F',
    time: ['Morning', '上午'],
    bait: ['Float + eggs', '浮漂 + 鱼卵'],
    avoid: ['Water above 59°F', '59°F 以上的水'],
  },
  lcd: {
    skills: [
      { name: ['Reef ambush', '礁石伏击'], text: ['Sits on rocky bottom and lunges at fish.', '趴在岩石底，看准小鱼猛扑。'] },
      { name: ['Bucket mouth', '血盆大口'], text: ['A huge mouth full of sharp teeth.', '嘴特别大，满口尖牙。'] },
    ],
    temp: '41–59°F',
    time: ['Slack tide', '平潮'],
    bait: ['Large jig', '大号铁板或铅头钩'],
    avoid: ['Flat sandy bottom', '平坦的沙底'],
  },
  blk: {
    skills: [
      { name: ['Kelp crowd', '海藻林群居'], text: ['Gathers in big schools around rocks and kelp.', '在岩石和海藻林边聚成大群。'] },
      { name: ['Long life', '长寿'], text: ['Can live for decades.', '能活几十年。'] },
    ],
    temp: '39–46°F',
    time: ['Morning', '上午'],
    bait: ['Small jig', '小铅头钩、虾形毛钩'],
    avoid: ['Open sand', '没有遮挡的沙地'],
  },
  hal: {
    skills: [
      { name: ['Seafloor giant', '海底巨人'], text: ['The largest flatfish of the northeast Pacific.', '东北太平洋最大的比目鱼。'] },
      { name: ['Deep in winter', '冬潜深海'], text: ['Moves to deeper water for the winter.', '冬天会搬到更深的海底。'] },
    ],
    temp: '37–46°F',
    time: ['Slack tide', '平潮'],
    bait: ['Herring', '圆钩挂鲱鱼'],
    avoid: ['Very strong tide', '潮流太急'],
  },
  alb: {
    skills: [
      { name: ['Blue-water racer', '蓝水飞鱼'], text: ['Roams clear open ocean far from shore.', '在远离海岸的清澈大洋里高速游动。'] },
      { name: ['Long wings', '长胸鳍'], text: ['Side fins reach far back along the body.', '胸鳍特别长，一直伸到身体后半段。'] },
    ],
    temp: '60°F+',
    time: ['Morning', '上午'],
    bait: ['Trolled squid', '快速拖钓塑料鱿鱼'],
    avoid: ['Green, cool water', '发绿的冷水'],
  },
};

export const PHOTO_CREDITS =
  'Fish photos via iNaturalist (CC0 / CC BY), backgrounds removed: Largemouth Bass: sudomir (CC BY 4.0) · Smallmouth Bass: Allan Harris (CC0) · Rainbow Trout: Joshua Smith (CC0) · Brown Trout: Olly Morgan (CC0) · Kokanee: Charles Swift (CC BY 4.0) · Chinook Salmon: Reuven Martin (CC0) · Channel Catfish: Raven Dandridge (CC0) · Bluegill: Allan Harris (CC0) · Black Crappie: Raven Dandridge (CC0) · Steelhead: Olly Morgan (CC0) · Cutthroat Trout: Lee Cain (CC BY 4.0) · Walleye: Quinn (CC BY 4.0) · Northern Pike: adam1420 (CC BY 4.0) · Westslope Cutthroat Trout: Cole Wolf (CC BY 4.0) · Brook Trout: Bruce Deagle (CC BY 4.0) · Lake Trout: Nancy Tulloch (CC BY 4.0) · Golden Trout: Ryan Donnelly (CC BY 4.0) · Mountain Whitefish: Cody Stricker (CC BY 4.0) · Brown Bullhead: Dan Riley (CC BY 4.0) · Common Carp: Andrew Deacon (CC0) · Burbot: dalebro (CC BY 4.0) · Pumpkinseed: Quinn (CC BY 4.0) · Yellow Perch: Quinn (CC BY 4.0) · Rock Bass: Johnny C (CC BY 4.0) · Coho Salmon: Steph Brulot-Sawchyn (CC0) · Sockeye Salmon: Casey H. Richart (CC BY 4.0) · Pink Salmon: Pavel Smirnov (CC BY 4.0) · Chum Salmon: Focus Saranpat Ouilapan (CC0) · Lingcod: 66dodge (CC BY 4.0) · Black Rockfish: jas07 (CC BY 4.0) · Pacific Halibut: Pavel Smirnov (CC BY 4.0) · Albacore: Lisa Bennett (CC BY 4.0)';

/** Collector titles by number of species caught (8 levels). */
export const COLLECTOR_TITLES: { at: number; name: Bi }[] = [
  { at: 0, name: ['First Cast', '初入水域'] },
  { at: 1, name: ['Rookie Angler', '新手钓客'] },
  { at: 3, name: ['Creek Apprentice', '溪边学徒'] },
  { at: 6, name: ['Lake Hunter', '湖畔猎手'] },
  { at: 10, name: ['Seasoned Angler', '资深钓手'] },
  { at: 16, name: ['Water Master', '水域霸主'] },
  { at: 25, name: ['Dex Master', '图鉴大师'] },
  { at: 40, name: ['Living Legend', '传奇渔者'] },
];

export const RARITY_NAMES: Record<'R' | 'SR' | 'SSR' | 'UR', Bi> = {
  R: ['Common', '普通'],
  SR: ['Rare', '稀有'],
  SSR: ['Epic', '史诗'],
  UR: ['Legend', '传说'],
};
export const GEAR_TIER_NAMES: Record<'main' | 'use' | 'new', Bi> = { main: ['Go-to', '主力'], use: ['In use', '常用'], new: ['New', '新入'] };
export const WALL_LEVELS: Bi[] = [
  ['Starter wall', '新手墙'],
  ['Angler wall', '进阶墙'],
  ['Pro wall', '老手墙'],
  ['Legend wall', '传奇墙'],
];

/** English common name and scientific name per catalog code (copilot/catalog.py SPECIES): the card's ghost name and
    its second name line, the same in both languages. */
export const CATALOG_NAMES: Record<string, { en: string; latin: string }> = {
  lmb: { en: 'Largemouth Bass', latin: 'Micropterus salmoides' },
  smb: { en: 'Smallmouth Bass', latin: 'Micropterus dolomieu' },
  wae: { en: 'Walleye', latin: 'Sander vitreus' },
  nop: { en: 'Northern Pike', latin: 'Esox lucius' },
  rbt: { en: 'Rainbow Trout', latin: 'Oncorhynchus mykiss' },
  cct: { en: 'Coastal Cutthroat Trout', latin: 'Oncorhynchus clarkii clarkii' },
  wct: { en: 'Westslope Cutthroat Trout', latin: 'Oncorhynchus clarkii lewisi' },
  brn: { en: 'Brown Trout', latin: 'Salmo trutta' },
  brk: { en: 'Brook Trout', latin: 'Salvelinus fontinalis' },
  kok: { en: 'Kokanee', latin: 'Oncorhynchus nerka' },
  lkt: { en: 'Lake Trout', latin: 'Salvelinus namaycush' },
  gdt: { en: 'Golden Trout', latin: 'Oncorhynchus aguabonita' },
  mwf: { en: 'Mountain Whitefish', latin: 'Prosopium williamsoni' },
  ccf: { en: 'Channel Catfish', latin: 'Ictalurus punctatus' },
  bbh: { en: 'Brown Bullhead', latin: 'Ameiurus nebulosus' },
  ccp: { en: 'Common Carp', latin: 'Cyprinus carpio' },
  bur: { en: 'Burbot', latin: 'Lota lota' },
  blg: { en: 'Bluegill', latin: 'Lepomis macrochirus' },
  pks: { en: 'Pumpkinseed', latin: 'Lepomis gibbosus' },
  bcr: { en: 'Black Crappie', latin: 'Pomoxis nigromaculatus' },
  yep: { en: 'Yellow Perch', latin: 'Perca flavescens' },
  rkb: { en: 'Rock Bass', latin: 'Ambloplites rupestris' },
  chk: { en: 'Chinook Salmon', latin: 'Oncorhynchus tshawytscha' },
  coh: { en: 'Coho Salmon', latin: 'Oncorhynchus kisutch' },
  sok: { en: 'Sockeye Salmon', latin: 'Oncorhynchus nerka' },
  pnk: { en: 'Pink Salmon', latin: 'Oncorhynchus gorbuscha' },
  chm: { en: 'Chum Salmon', latin: 'Oncorhynchus keta' },
  sth: { en: 'Steelhead', latin: 'Oncorhynchus mykiss' },
  lcd: { en: 'Lingcod', latin: 'Ophiodon elongatus' },
  blk: { en: 'Black Rockfish', latin: 'Sebastes melanops' },
  hal: { en: 'Pacific Halibut', latin: 'Hippoglossus stenolepis' },
  alb: { en: 'Albacore', latin: 'Thunnus alalunga' },
};
