import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const [input, output] = process.argv.slice(2);
const fail = msg => { throw new Error(msg); };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
let stage;
try {
  if (!input || !output) fail('Usage: node convert.mjs <Unity WebGL folder> <new output folder>');
  const src = fs.realpathSync(input), dst = path.resolve(output);
  if (fs.existsSync(dst)) fail('Output already exists. Choose a new folder (no overwrite).');
  if (dst === src || dst.startsWith(src + path.sep)) fail('Output must be outside the Unity build folder.');
  let html = fs.readFileSync(path.join(src,'index.html'),'utf8');
  if (!fs.statSync(path.join(src,'Build')).isDirectory()) fail('Build folder missing');
  const canvas = html.match(/<canvas\b[^>]*\bid=["']unity-canvas["'][^>]*>/i)?.[0];
  const dim = name => Number(canvas?.match(new RegExp('\\b'+name+'\\s*=\\s*["\']?(\\d+)','i'))?.[1]);
  const w = dim('width'), h = dim('height');
  if (!w || !h || !html.includes('id="unity-container"') || !html.includes('createUnityInstance')) fail('Unsupported Unity template: expected Default WebGL canvas with explicit dimensions.');
  if (!/var\s+buildUrl\s*=\s*["']Build["']/.test(html)) fail('Unsupported custom buildUrl');
  if (!fs.existsSync(path.join(src,'TemplateData','style.css'))) fail('TemplateData/style.css missing');
  if (/\.unityweb["']/.test(html)) fail('Decompression Fallback (.unityweb) not supported. Rebuild with fallback OFF.');
  const refs = [...html.matchAll(/buildUrl\s*\+\s*["']\/([^"']+)["']/g)].map(m=>m[1]);
  for (const suffix of ['.loader.js','.data','.framework.js','.wasm']) if (!refs.some(x=>x.replace(/\.(br|gz)$/,'').endsWith(suffix))) fail('Missing HTML reference: '+suffix);
  for (const ref of refs) { if (path.basename(ref)!==ref || !fs.existsSync(path.join(src,'Build',ref))) fail('Missing or unsupported reference: '+ref); }
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  stage=fs.mkdtempSync(path.join(path.dirname(dst),'.verse8-stage-'));
  const pub=path.join(stage,'public'); fs.mkdirSync(pub);
  const manifest=[];
  function copy(dir, rel='') {
    for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      if (entry.isSymbolicLink()) fail('Symbolic links not supported: '+entry.name);
      const r=path.join(rel,entry.name), p=path.join(dir,entry.name);
      if (!rel && ['index.html','.DS_Store','Thumbs.db'].includes(entry.name)) continue;
      if (entry.isDirectory()) {fs.mkdirSync(path.join(pub,r),{recursive:true});copy(p,r);continue;}
      if (!entry.isFile()) fail('Unsupported file: '+r);
      let b=fs.readFileSync(p), target=r;
      if (rel==='Build' && refs.includes(entry.name) && /\.(br|gz)$/.test(r)) {
        b=r.endsWith('.br')?zlib.brotliDecompressSync(b):zlib.gunzipSync(b);target=r.replace(/\.(br|gz)$/,'');
        if (fs.existsSync(path.join(src,target))) fail('Ambiguous compressed/uncompressed file: '+target);
        html=html.replaceAll('/'+entry.name+'"','/'+path.basename(target)+'"').replaceAll('/'+entry.name+"'",'/'+path.basename(target)+"'");
      }
      if (target.endsWith('.wasm') && !b.subarray(0,4).equals(Buffer.from([0,97,115,109]))) fail('Invalid WASM: '+target);
      fs.writeFileSync(path.join(pub,target),b);
      const written=fs.readFileSync(path.join(pub,target)); if(sha(b)!==sha(written)) fail('Hash mismatch: '+target);
      manifest.push({path:target.split(path.sep).join('/'),bytes:b.length,sha256:sha(b)});
      if (b.length>=100*1024*1024) console.warn('WARNING: GitHub 100 MiB file limit: '+target);
      else if(b.length>25*1024*1024) console.warn('Use Git / GitHub Desktop, not web upload: '+target);
    }
  }
  copy(src);
  // Preserve original logical canvas dimensions and scale the entire player, including footer.
  const responsive=`\n<style id="verse8-fit">\nhtml,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000;}\n#unity-container.unity-desktop,#unity-container.unity-mobile{position:absolute!important;left:50%!important;top:50%!important;width:${w}px!important;height:auto!important;transform:translate(-50%,-50%) scale(var(--verse8-scale,1))!important;transform-origin:center center;}\n#unity-canvas{display:block;width:${w}px!important;height:${h}px!important;}\n#unity-canvas:fullscreen{width:100vw!important;height:100vh!important;object-fit:contain;}\n</style>\n`;
  const fitScript=`\n<script>\n(function(){\n if(!document.querySelector('meta[name="viewport"]')){const m=document.createElement('meta');m.name='viewport';m.content='width=device-width,initial-scale=1';document.head.appendChild(m);}\n const c=document.getElementById('unity-container');\n function fit(){const width=c.offsetWidth,height=c.offsetHeight;if(width&&height){const s=Math.min(document.documentElement.clientWidth/width,document.documentElement.clientHeight/height);c.style.setProperty('--verse8-scale',String(Math.max(0.001,s)));}}\n window.addEventListener('resize',fit);document.addEventListener('fullscreenchange',fit);if(window.ResizeObserver)new ResizeObserver(fit).observe(c);fit();\n})();\n</script>\n`;
  if(!/<\/head>/i.test(html)||!/<\/body>/i.test(html)) fail('Malformed HTML template');
  html=html.replace(/<\/head>/i,responsive+'</head>').replace(/<\/body>/i,fitScript+'</body>');
  fs.writeFileSync(path.join(stage,'index.html'),html);
  fs.writeFileSync(path.join(stage,'package.json'),JSON.stringify({name:'unity-verse8-game',version:'1.0.0',private:true,type:'module',scripts:{dev:'vite --host 0.0.0.0',build:'vite build',preview:'vite preview --host 0.0.0.0'},devDependencies:{vite:'6.4.1'}},null,2)+'\n');
  fs.writeFileSync(path.join(stage,'vite.config.js'),"import { defineConfig } from 'vite';\nexport default defineConfig({base:'./'});\n");
  fs.writeFileSync(path.join(stage,'.gitignore'),'node_modules/\ndist/\n');
  fs.writeFileSync(path.join(stage,'unity-build-manifest.json'),JSON.stringify({width:w,height:h,files:manifest},null,2)+'\n');
  fs.renameSync(stage,dst);stage=undefined;
  console.log('Converted: '+dst+' ('+manifest.length+' files, '+w+'x'+h+')');
} catch(e){if(stage)fs.rmSync(stage,{recursive:true,force:true});console.error('ERROR: '+e.message);process.exitCode=1;}
