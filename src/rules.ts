const skills = [
  {
    core: "嘲讽",
    routes: [
      { name: "铁壁防守", skills: ["压迫", "强化嘲讽", "嘲讽觉醒"] },
      { name: "盾击破阵", skills: ["盾击", "破甲", "裂地重击"] },
    ],
  },
  {
    core: "魂火弹",
    routes: [
      { name: "骸狼猎手", skills: ["撕裂之爪", "夹击", "猎杀本能"] },
      { name: "不灭骨躯", skills: ["碎骨重生", "不灭骨躯", "骨魂守护"] },
    ],
  },
  {
    core: "林间探路",
    routes: [
      { name: "重伤狙击手", skills: ["蓄力射击", "重创", "致命狙击"] },
      { name: "游击骚扰手", skills: ["疾风步", "游击射击", "风影连射"] },
    ],
  },
  {
    core: "引力与斥力",
    routes: [
      { name: "引斥掌控者", skills: ["重力共鸣", "引斥领域", "空间禁锢"] },
      { name: "引斥毁灭者", skills: ["引斥球", "引斥强化", "空间崩塌"] },
    ],
  },
  {
    core: "掘地造洞",
    routes: [
      { name: "钻洞刺客流", skills: ["潜地突袭", "猎杀本能", "地脉处决"] },
      { name: "AOE战士流", skills: ["震地猛击", "地裂", "地脉崩裂"] },
    ],
  },
  {
    core: "血怒",
    routes: [
      { name: "血狱屠夫", skills: ["撕裂爪", "嗜血本能", "血狱狂斩"] },
      { name: "不死狂兽", skills: ["血肉再生", "不灭之躯", "血肉献祭"] },
    ],
  },
  {
    core: "生命汲取",
    routes: [
      { name: "生命战姬", skills: ["荆棘回春", "生命共鸣", "生命绽放"] },
      { name: "荆棘守卫", skills: ["荆棘护体", "根须庇护", "古木壁垒"] },
    ],
  },
  {
    core: "潮汐之泉",
    routes: [
      { name: "寒潮禁锢者", skills: ["寒流缠绕", "冰封水域", "极寒潮汐"] },
      { name: "生命潮汐师", skills: ["水幕庇护", "潮汐共鸣", "生命潮汐"] },
    ],
  },
  {core:"御魔镜盾",routes:[{name:"御魔守护者",skills:["镜盾精通","折光守护","万镜领域"]},{name:"破魔审判者",skills:["破镜斩","魔力瓦解","破咒裁决"]}]},
  {core:"影步",routes:[{name:"暗影猎杀者",skills:["孤影突刺","弱点洞察","暗夜处决"]},{name:"断脉刺客",skills:["断脉","经脉封锁","封命之刃"]}]},
  {core:"炎火弹",routes:[{name:"烈焰毁灭者",skills:["余烬","炎爆术","天火降临"]},{name:"焚地掌控者",skills:["燃烧领域","灼热大地","烈焰封路"]}]},
  {core:"机械路障",routes:[{name:"阵地工程师",skills:["高级工事","紧急修复","战场封锁"]},{name:"破阵炮手",skills:["穿甲弩炮","破械专家","绞索重炮"]}]},
];
export function damage(
  attack: number,
  hp: number,
  maxHP: number,
  def: number,
  percent = 0,
  flat = 0,
  terrain = 0,
  multiplier = 1,
) {
  if (
    ![attack, hp, maxHP, def, percent, flat, terrain, multiplier].every(
      Number.isFinite,
    ) ||
    maxHP <= 0 ||
    hp < 0 ||
    hp > maxHP ||
    attack < 0 ||
    percent < 0 ||
    percent > 1 ||
    flat < 0 ||
    terrain < 0 ||
    multiplier < 0
  )
    throw new Error("invalid stats");
  // Living attackers retain full power regardless of remaining HP.
  const a = hp > 0 ? attack : 0;
  if (a === 0 || multiplier === 0) return 0;
  const d = Math.max(0, def * (1 - percent) - flat) + terrain;
  return Math.max(
    1,
    Math.floor(Math.max(1, Math.floor((a * 40) / (d + 20))) * multiplier),
  );
}
// Per-activation AP; indexed by the 12 selectable heroes (not the wolf).
export const heroActionPoints = [7,5,9,8,8,5,6,7,8,9,8,9] as const;
export const heroes = [
  {
    id: "iron",
    name: "铁城·岳沉",
    hp: 75,
    atk: 8,
    matk: 3,
    def: 12,
    mdef: 10,
    mov: 3,
    rng: 1,
    spd: 55,
    vis: 3,
  },
  {
    id: "bone",
    name: "驭骸·闻骨",
    hp: 72,
    atk: 3,
    matk: 7,
    def: 5,
    mdef: 5,
    mov: 2,
    rng: 2,
    spd: 70,
    vis: 3,
    companion: {
      hp: 55,
      atk: 9,
      matk: 0,
      def: 6,
      mdef: 3,
      mov: 3,
      rng: 1,
      spd: 90,
      vis: 2,
      ap: 4,
    },
  },
  {
    id: "wind",
    name: "听风",
    hp: 75,
    atk: 7,
    matk: 0,
    def: 6,
    mdef: 5,
    mov: 4,
    rng: 3,
    spd: 110,
    vis: 3,
  },
  {
    id: "star",
    name: "星坠",
    hp: 80,
    atk: 0,
    matk: 8,
    def: 6,
    mdef: 8,
    mov: 3,
    rng: 2,
    spd: 75,
    vis: 3,
  },
  {
    id: "fang",
    name: "岩牙",
    hp: 90,
    atk: 9,
    matk: 0,
    def: 9,
    mdef: 6,
    mov: 3,
    rng: 1,
    spd: 85,
    vis: 2,
  },
  {
    id: "rage",
    name: "血怒",
    hp: 95,
    atk: 10,
    matk: 0,
    def: 8,
    mdef: 5,
    mov: 4,
    rng: 1,
    spd: 95,
    vis: 3,
  },
  {
    id: "leaf",
    name: "织叶",
    hp: 100,
    atk: 9,
    matk: 6,
    def: 9,
    mdef: 7,
    mov: 3,
    rng: 1,
    spd: 75,
    vis: 3,
  },
  {
    id: "tide",
    name: "沧澜",
    hp: 80,
    atk: 3,
    matk: 9,
    def: 5,
    mdef: 10,
    mov: 3,
    rng: 2,
    spd: 80,
    vis: 3,
  },
  {id:"mirror",name:"镜卫·玄镜",hp:82,atk:8,matk:0,def:8,mdef:11,mov:3,rng:1,spd:65,vis:3},
  {id:"night",name:"夜刃·无影",hp:70,atk:9,matk:0,def:5,mdef:5,mov:4,rng:1,spd:105,vis:3},
  {id:"flame",name:"烬羽·赤瞳",hp:73,atk:0,matk:8,def:5,mdef:6,mov:3,rng:3,spd:78,vis:3},
  {id:"mechanic",name:"机枢·墨工",hp:78,atk:7,matk:0,def:7,mdef:6,mov:3,rng:3,spd:82,vis:3},
].map((hero, i) => ({ ...hero, ...skills[i], ap:heroActionPoints[i] }));

