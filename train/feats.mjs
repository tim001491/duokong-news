// 把標題拆成特徵，用的就是網站那一支，確保訓練和上線算法一樣。用法：node feats.mjs 標題清單.json 輸出.json
import fs from 'node:fs';
import { feats } from '../scripts/score.mjs';
const [, , a, b] = process.argv;
fs.writeFileSync(b, JSON.stringify(JSON.parse(fs.readFileSync(a, 'utf8')).map(t => [...feats(t)])));
