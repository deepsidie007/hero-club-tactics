// Stable artwork keys are independent of the catalog order or the item's stats.
export const gearArtNames=[
 "精钢长剑","秘法权杖","破甲战斧","疾风双刃","嗜血之刃","铁锋","裂隙","饮血","晨星","蚀甲杖","断锋","灰烬法典",
 "钢铁头盔","秘银头冠","坚毅面甲","鹰眼护目镜","战术头盔","铁盔","静思","远望","回响","斥候帽","沉铁面具","烛光冠",
 "骑士板甲","秘法长袍","轻型皮甲","生命战甲","荆棘战甲","衬甲","双环甲","余烬甲","镇岳","夹棉甲","石壳甲","夜幕袍",
 "行军战靴","疾风之靴","山地战靴","踏雪之靴","稳固战靴","布靴","护踝","疾行靴","踏风","巡林鞋","重铸靴","轻羽履",
 "力量之戒","智慧之戒","暴击之戒","守护之戒","聚能之戒","尖晶戒","赤玉戒","厚土戒","逆潮戒","透镜戒","险胜戒","清心戒",
 "生命护符","净化吊坠","急救徽章","战术怀表","屏障核心","护符","铜镜","猎印","长明灯","信号镜","负重徽记","星砂瓶"
] as const;
const fallback:Record<string,number>={武器:0,头盔:12,胸甲:24,鞋:36,戒指:48,饰品:60};
export function gearArt(name?:string,slot?:string){
 const index=gearArtNames.findIndex(n=>n===name);
 const i=index>=0?index:(fallback[slot??""]??60),tile=i%36;
 return {index:i,src:"/art/v346/gear-"+(Math.floor(i/36)+1)+".png",x:(tile%6)*20,y:Math.floor(tile/6)*20}
}
