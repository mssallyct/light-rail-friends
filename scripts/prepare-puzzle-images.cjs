// Optional asset preparation: node scripts/prepare-puzzle-images.cjs <sharp-module> <input-map.json>
// Input map contains estate/street/sunset/rain paths to the selected original PNGs.
const fs=require('node:fs/promises');
const path=require('node:path');
const sharp=require(process.argv[2]||'sharp');
const root=path.resolve(__dirname,'..');
(async()=>{
 const inputs=JSON.parse(await fs.readFile(process.argv[3],'utf8'));
 for(const name of ['estate','street','sunset','rain']){
  const target=path.join(root,'dist/assets',`puzzle-${name}.webp`);
  await sharp(inputs[name]).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).webp({quality:88,effort:6}).toFile(target);
  const metadata=await sharp(target).metadata();
  if(metadata.width!==metadata.height)throw new Error(`${name} must be square`);
  console.log(`${name}: ${metadata.width} x ${metadata.height}, ${(await fs.stat(target)).size} bytes`);
 }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
