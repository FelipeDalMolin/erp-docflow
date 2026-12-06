// Preserve reference selectors inside the restored workspace and its detail dialog.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const web=process.cwd();
const req=createRequire(fs.realpathSync(path.join(web,'node_modules/vite/package.json')));
const postcss=req('postcss');
const dir=path.join(web,'public/v47');
const files=JSON.parse(fs.readFileSync(path.join(dir,'provenance.json'))).styles;
let output='.v47-surface button{padding:2px 6px;font-weight:400;line-height:normal}.v47-surface .home-tabs{margin-bottom:22px;width:fit-content}.v47-surface{min-width:0}\n';
for(const name of files){
  const ast=postcss.parse(fs.readFileSync(path.join(dir,name+'.css'),'utf8'));
  ast.walkRules(rule=>{
    if(rule.parent.type==='atrule'&&/keyframes$/.test(rule.parent.name))return;
    rule.selectors=rule.selectors.map(selector=>{
      if(selector.includes(':root'))return selector.replaceAll(':root','.v47-surface');
      if(/^body\b/.test(selector))return selector.replace(/^body\b/,'.v47-surface');
      return '.v47-surface '+selector;
    });
  });
  output+='\n/* '+name+' */\n'+ast.toString();
}
fs.writeFileSync(path.join(dir,'restored.css'),output);
console.log('Scoped '+files.length+' reference stylesheets.');
