// Draws the home-screen icons with the preinstalled Playwright Chromium.
// Run: node scripts/make-icons.cjs   (writes PNGs to icons/)
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

// Arrows on a 6x6 grid, drawn like the game: [color, dir, cells tail→head]
const ART = `
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
const ARROWS=[
 ['#ff4f9a',3,[[0,4],[0,3],[0,2],[0,1],[0,0]]],
 ['#76ee59',0,[[1,4],[2,4],[2,3],[1,3],[1,2],[2,2],[3,2],[4,2]]],
 ['#ffd21f',3,[[4,1],[3,1],[2,1],[1,1],[1,0]]],
 ['#3d9bff',3,[[3,3],[3,4],[4,4],[4,3]]],
 ['#a65cff',0,[[2,0],[3,0],[4,0]]],
];
function drawIcon(size, pad){
  const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');
  g.fillStyle='#0a0b24';g.fillRect(0,0,size,size);
  const inner=size*(1-2*pad), cell=inner/5, o=size*pad;
  g.lineCap=g.lineJoin='round';g.lineWidth=cell*.3;
  for(const [col,dir,pts] of ARROWS){
    const P=pts.map(([x,y])=>[o+(x+.5)*cell,o+(y+.5)*cell]);
    g.strokeStyle=g.fillStyle=col;g.beginPath();P.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
    const [dx,dy]=DIRS[dir],[hx,hy]=P[P.length-1],s=cell*.42;
    g.beginPath();g.moveTo(hx+dx*s,hy+dy*s);g.lineTo(hx-dx*s*.4-dy*s*.8,hy-dy*s*.4+dx*s*.8);g.lineTo(hx-dx*s*.4+dy*s*.8,hy-dy*s*.4-dx*s*.8);g.fill();
  }
  return c.toDataURL('image/png');
}`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.addScriptTag({ content: ART });
  const out = path.join(__dirname, '..', 'icons');
  // [file, size, padding]; maskable keeps the art inside the central 80% safe zone.
  for (const [f, size, pad] of [['apple-touch-icon.png', 180, 0.13], ['icon-192.png', 192, 0.13], ['icon-512.png', 512, 0.13], ['icon-maskable-512.png', 512, 0.2]]) {
    const url = await p.evaluate(([s, pd]) => drawIcon(s, pd), [size, pad]);
    fs.writeFileSync(path.join(out, f), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', f);
  }
  await b.close();
})();
