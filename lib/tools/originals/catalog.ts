export const ORIGINALS_TOOLS = {
  fusion: { zh:"超级工具合成器",en:"SASI Tool Fusion",lead:"组合本地处理步骤，保存可复用的工作流配方。",leadEn:"Combine local steps and reuse recipes.",color:"purple" },
  "time-machine": { zh:"数字文件时光机",en:"SASI Time Machine",lead:"保存本地版本，核对文件完整性，恢复或建立新的版本分支。",leadEn:"Keep and restore local file versions.",color:"cyan" },
  archaeology: { zh:"数字资产考古仪",en:"SASI Digital Archaeology",lead:"在授权文件中查找完全重复的内容和相似图片。",leadEn:"Find duplicate files and related images.",color:"teal" },
  inspector: { zh:"全球文件交付检测仪",en:"SASI File Inspector",lead:"交付之前检查文件格式、大小和 PDF 元数据，保存检测记录。",leadEn:"Check file delivery requirements.",color:"coral" },
  "universal-fit": { zh:"全球平台规格适配器",en:"SASI Universal Fit",lead:"批量生成方形、横屏和竖屏素材，按尺寸打包。",leadEn:"Generate sizes for different destinations.",color:"orange" },
} as const;
export type OriginalsTool=keyof typeof ORIGINALS_TOOLS;
export const ORIGINALS_PUBLISHED=process.env.NEXT_PUBLIC_LX_ORIGINALS_RELEASE==="true"
 &&process.env.NEXT_PUBLIC_TOOL_PASS_ENFORCED==="true";
export const ORIGINALS_VISIBLE=process.env.NODE_ENV!=="production"||ORIGINALS_PUBLISHED;

export function isOriginalsTool(value:string):value is OriginalsTool{
 return Object.hasOwn(ORIGINALS_TOOLS,value);
}

export function originalsUsageSlug(tool:OriginalsTool){
 return `originals-${tool}`;
}

export function isOriginalsUsageSlug(slug:string){
 return slug.startsWith("originals-")&&isOriginalsTool(slug.slice("originals-".length));
}
