// Builds the single-file app: src/index.html with dsp.js and meter.js pasted in at the /*@include*/ marks.
const fs=require('fs'),path=require('path');
const src=f=>fs.readFileSync(path.join(__dirname,'src',f),'utf8');
function build(){
  return src('index.html').replace(/\/\*@include ([\w.-]+)\*\//g,(_,f)=>src(f).trim());
}
module.exports=build;
if(require.main===module){
  const dist=path.join(__dirname,'dist');
  fs.mkdirSync(dist,{recursive:true});
  fs.writeFileSync(path.join(dist,'index.html'),build());
  console.log('built dist/index.html');
}
