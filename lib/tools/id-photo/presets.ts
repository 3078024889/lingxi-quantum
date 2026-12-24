export type IdPhotoPreset={
 id:string;label:string;widthMm:number;heightMm:number;dpi:number;note:string;
 group:"常用"|"考试证件"|"签证"|"其他";
 /** 头部（头顶到下巴）占照片高度的规范区间 */
 headRatio:[number,number];
 /** 眼睛线距照片顶部的目标比例 */
 eyeLine:number;
};

const CN_HEAD:[number,number]=[.62,.72];
export const ID_PHOTO_PRESETS:IdPhotoPreset[]=[
 {id:"cn-1inch",label:"一寸 25×35 mm",widthMm:25,heightMm:35,dpi:300,group:"常用",headRatio:CN_HEAD,eyeLine:.42,note:"简历、报名、各类表格最常用；提交前以目标机构要求为准。"},
 {id:"cn-small-2inch",label:"小二寸 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"常用",headRatio:CN_HEAD,eyeLine:.42,note:"护照、港澳通行证等出入境证件常用。"},
 {id:"cn-2inch",label:"二寸 35×49 mm",widthMm:35,heightMm:49,dpi:300,group:"常用",headRatio:CN_HEAD,eyeLine:.42,note:"学位证、资格证等常用大二寸。"},
 {id:"cn-large-1inch",label:"大一寸 33×48 mm",widthMm:33,heightMm:48,dpi:300,group:"常用",headRatio:CN_HEAD,eyeLine:.42,note:"部分考试与证件使用大一寸。"},
 {id:"cn-id-card",label:"身份证 26×32 mm",widthMm:26,heightMm:32,dpi:300,group:"考试证件",headRatio:[.66,.76],eyeLine:.40,note:"居民身份证人像规格参考；正式办理以公安机关现场采集为准。"},
 {id:"cn-driver",label:"驾驶证 22×32 mm",widthMm:22,heightMm:32,dpi:300,group:"考试证件",headRatio:[.62,.72],eyeLine:.42,note:"机动车驾驶证照片常用规格。"},
 {id:"cn-social",label:"社保卡 26×32 mm",widthMm:26,heightMm:32,dpi:300,group:"考试证件",headRatio:[.66,.76],eyeLine:.40,note:"社会保障卡人像规格参考。"},
 {id:"cn-kaoyan",label:"考研报名 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"考试证件",headRatio:[.62,.72],eyeLine:.42,note:"研究生招生报名常用；各报考点像素与底色要求以当年公告为准。"},
 {id:"cn-civil",label:"公务员考试 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"考试证件",headRatio:[.62,.72],eyeLine:.42,note:"国考/省考报名常用；以当年招考公告为准。"},
 {id:"cn-teacher",label:"教师资格 25×35 mm",widthMm:25,heightMm:35,dpi:300,group:"考试证件",headRatio:CN_HEAD,eyeLine:.42,note:"教师资格认定常用一寸白底。"},
 {id:"cn-cet",label:"四六级 144×192 px",widthMm:12.2,heightMm:16.3,dpi:300,group:"考试证件",headRatio:[.60,.72],eyeLine:.42,note:"大学英语四六级报名电子照常用像素 144×192。"},
 {id:"us-visa",label:"美国签证 51×51 mm",widthMm:51,heightMm:51,dpi:300,group:"签证",headRatio:[.50,.69],eyeLine:.42,note:"美签 2×2 英寸，白底，头部占高 50%–69%。"},
 {id:"schengen-visa",label:"申根签证 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"签证",headRatio:[.70,.80],eyeLine:.45,note:"申根签头部占高约 70%–80%，浅色底。"},
 {id:"jp-visa",label:"日本签证 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"签证",headRatio:[.62,.72],eyeLine:.42,note:"日本签证常用 35×45mm 白底。"},
 {id:"kr-visa",label:"韩国签证 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"签证",headRatio:[.62,.72],eyeLine:.42,note:"韩国签证常用 35×45mm 白底。"},
 {id:"passport-35x45",label:"护照/签证通用 35×45 mm",widthMm:35,heightMm:45,dpi:300,group:"签证",headRatio:CN_HEAD,eyeLine:.42,note:"多国护照签证通用尺寸；以目标国家最新要求为准。"},
 {id:"square-600",label:"方形头像 600×600",widthMm:50.8,heightMm:50.8,dpi:300,group:"其他",headRatio:[.55,.70],eyeLine:.42,note:"简历/资料头像，不代表官方证件标准。"},
];
export const presetById=(id:string)=>ID_PHOTO_PRESETS.find(x=>x.id===id)||ID_PHOTO_PRESETS[0];
export const presetPixels=(p:IdPhotoPreset)=>({width:Math.round(p.widthMm/25.4*p.dpi),height:Math.round(p.heightMm/25.4*p.dpi)});
export function customPreset(widthMm:number,heightMm:number,dpi=300):IdPhotoPreset{
 const w=Math.min(200,Math.max(10,widthMm||25)),h=Math.min(200,Math.max(10,heightMm||35));
 return {id:"custom",label:`自定义 ${w}×${h} mm`,widthMm:w,heightMm:h,dpi,group:"其他",headRatio:CN_HEAD,eyeLine:.42,note:"自定义尺寸；提交前确认目标机构规格。"};
}
export const PRINT_PAPERS=[
 {id:"5inch",label:"5寸相纸 89×127 mm",widthMm:89,heightMm:127},
 {id:"6inch",label:"6寸相纸 102×152 mm",widthMm:102,heightMm:152},
 {id:"a4",label:"A4 210×297 mm",widthMm:210,heightMm:297},
] as const;
