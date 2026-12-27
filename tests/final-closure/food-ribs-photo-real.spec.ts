import { expect, test } from "./export-test";
import { join } from "node:path";

const ribsPhoto = process.env.LINGXIFIELD_RIBS_TEST_PHOTO;

test("the original photo stays attached when recognition is stopped and manual search still works",async({page})=>{
 test.skip(!ribsPhoto,"Set LINGXIFIELD_RIBS_TEST_PHOTO to the licensed Commons rib photo.");
 test.setTimeout(120000);
 let release:()=>void=()=>{};
 const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/models/**",async route=>{await held;await route.abort().catch(()=>{});});
 try{
  await page.goto("/tools/food-calorie?lang=en",{waitUntil:"domcontentloaded"});
  const photo=page.locator('input[type="file"]');
  await expect(photo).toBeEnabled({timeout:45000});
  await photo.setInputFiles(ribsPhoto!);
  await page.getByRole("button",{name:"Stop recognition"}).click({timeout:45000});
  await expect(page.getByRole("button",{name:"Retry this photo"})).toBeVisible();
  await expect(page.getByRole("img",{name:/ribs/i})).toBeVisible();
  await page.getByRole("textbox",{name:"Search foods"}).fill("fried pork ribs");
  await page.getByRole("button",{name:"Search foods",exact:true}).click();
  await expect(page.getByRole("button",{name:/Roasted pork spare ribs.*361 kcal/i})).toBeVisible({timeout:30000});
 }finally{release();}
});

test("a real rib photo can be reviewed and adjusted for preparation with sourced nutrition", async ({ page }) => {
  test.skip(!ribsPhoto, "Set LINGXIFIELD_RIBS_TEST_PHOTO to the licensed Commons rib photo.");
  test.setTimeout(240000);
  const runtime=process.env.LX_FOOD_MODEL_FIXTURE;
  if(runtime)await page.route(/\/(?:models\/(?:Xenova\/clip-vit-base-patch32|onnx-community\/swin-finetuned-food101-ONNX)\/|runtime\/food-onnx\/)[\w./-]+$/,route=>{
   const pathname=new URL(route.request().url()).pathname;
   const contentType=pathname.endsWith(".wasm")?"application/wasm":pathname.endsWith(".mjs")?"text/javascript":undefined;
   return route.fulfill({path:join(runtime,pathname),contentType});
  });
  await page.goto("/tools/food-calorie?lang=en", { waitUntil: "domcontentloaded" });
  const photo = page.locator('input[type="file"]');
  await expect(photo).toBeEnabled({ timeout: 60000 });
  await photo.setInputFiles(ribsPhoto!);
  const review = page.getByText("Confirm the food and preparation.", { exact: false }).first();
  await expect(review).toBeVisible({ timeout: 120000 });
  const fried = page.getByRole("button", { name: "Find references for fried pork ribs" });
  await expect(fried).toBeVisible({ timeout: 120000 });
  await fried.click();
  const ribs = page.getByRole("button", { name: /Roasted pork spare ribs.*361 kcal/i });
  await expect(ribs).toBeVisible({timeout:20000});
  const officialSource = ribs.locator("..").getByRole("link");
  await expect(officialSource).toHaveAttribute("href", /fdc\.nal\.usda\.gov/);
  await expect(page.getByText("Use the edible weight you ate, excluding bones.")).toBeVisible();
  const intake = page.locator('form input[inputmode="decimal"]').first();
  await intake.fill("100");
  await ribs.click();
  await expect(page.getByText("Estimate for entered ingredients · 361 kcal")).toBeVisible();
  await page.getByRole("button", { name: "Canola oil", exact: true }).click();
  const oil = page.getByRole("button", { name: /canola oil.*884 kcal/i });
  await expect(oil).toBeVisible({timeout:20000});
  await intake.fill("5");
  await oil.click();
  await expect(page.getByText("Estimate for entered ingredients · 405 kcal")).toBeVisible();
  await page.getByText("Calculate one serving from cooked weight", { exact: true }).click();
  await page.getByLabel("Cooked batch weight (g)").fill("100");
  await page.getByLabel("Your serving weight (g)").fill("50");
  await expect(page.getByText("Estimated energy for your serving · 203 kcal")).toBeVisible();
  await page.getByLabel("Your serving weight (g)").fill("105");
  await expect(page.getByText("Your serving cannot exceed the cooked batch weight.")).toBeVisible();
});
