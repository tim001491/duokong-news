const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
for (const u of ['https://www.cier.edu.tw/eco_cat/pmi-ch/', 'https://www.cier.edu.tw/pmi-trend/', 'https://www.cier.edu.tw/economic-indicator/', 'https://www.cier.edu.tw/eco_cat/nmi-ch/']) try {
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-TW' }, signal: AbortSignal.timeout(25000) }), b = await r.text(); console.log('T', r.status, b.length, u);
  const t = b.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  for (const m of [...t.matchAll(/(PMI|NMI|採購經理人指數).{0,220}/g)].filter(m => /\d\d\.\d/.test(m[0]) || /20\d\d ?年/.test(m[0])).slice(0, 8)) console.log('P', m[0]);
  for (const m of [...b.matchAll(/<h\d[^>]*>([\s\S]*?)<\/h\d>/g)].slice(0, 40)) { const x = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); if (/PMI|NMI|月/.test(x)) console.log('H', x.slice(0, 160)); }
} catch (e) { console.log('✗', e.message, u); }
