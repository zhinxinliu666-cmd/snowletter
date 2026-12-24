import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';

const catalog=JSON.parse(readFileSync(new URL('en.json',import.meta.url),'utf8'));
const css=readFileSync(new URL('en.css',import.meta.url),'utf8');

// Translate complete literals at build time. User names and letters are only
// inserted at runtime and never pass through the catalog.
export function english(source){
  let result=source.replaceAll('lang="zh-CN"','lang="en"')
    .replace(/<h2>雪中来信 · Snowletter<\/h2>[\s\S]*?<section lang="en">/,'<section lang="en">')
    .replace('刘芷欣 · ','');
  for(const [zh,en] of Object.entries(catalog)){
    result=result.replaceAll('>'+zh+'<',()=>'>'+en+'<')
      .replaceAll('"'+zh+'"',()=>'"'+en+'"')
      .replaceAll("'"+zh+"'",()=>"'"+en+"'");
  }
  const missing=result.match(/.{0,30}\p{Script=Han}.{0,40}/u);
  if(missing)throw Error('Missing English translation: '+missing[0]);
  return result;
}

export function englishPage(page){
  const result=english(page).replaceAll('./assets/','../assets/')
    .replace('</style>',()=>css+'\n</style>');
  new Script(result.split('<script id="app-code">')[1].split('</script>')[0]);
  return result;
}
