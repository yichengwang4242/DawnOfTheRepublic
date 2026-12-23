// Verify the uncompressed Cocos 3.8.8 web-mobile JSON assets against source.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const project = path.resolve(__dirname, '..');
const web = path.resolve(process.argv[2] || path.join(project, 'build/web-mobile'));
const pack = path.join(web, 'assets/resources');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const src = path.join(project, 'assets/resources/scenarios');
const config = read(path.join(pack, 'config.json'));
const names = new Set(Object.values(config.paths).map(v => v[0]));
const files = ['index'];
for (const {id} of read(path.join(src,'index.json')).scenarios) {
    for (const key of ['scenario','policies','factions','events','endings','news','english']) files.push(id + '/' + key);
}
for (const file of files) {
    assert.ok(names.has('scenarios/'+file), file);
    const source = path.join(src, file+'.json');
    const uuid = read(source+'.meta').uuid;
    const payload = read(path.join(pack,config.importBase,uuid.slice(0,2),uuid+'.json'));
    assert.deepEqual(payload[5][0][2], read(source), '构建资源不同步 ' + file);
}
for (const file of ['index.html','assets/main/index.js','cocos-js/cc.js']) assert.ok(fs.statSync(path.join(web,file)).size);
console.log('Web 资源与源码一致，共 ' + files.length + ' 个剧本数据文件');
