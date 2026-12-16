// Browser lifecycle smoke with synthetic M7 inputs; does not validate live Muse coverage.
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const fixture = JSON.parse(await readFile(new URL('./fixtures/muse-m7.json', import.meta.url), 'utf8'));
const browser = await chromium.launch();
try {
  for (const artifact of ['src/visitor-verdict.js', 'dist/visitor-verdict.min.js']) {
    const source = await readFile(new URL('../' + artifact, import.meta.url), 'utf8');
    for (const mode of ['muse', 'chrome', 'gpu', 'timeout']) {
      const page = await browser.newPage();
      try {
        await page.route('https://muse-profile.test/**', route => route.fulfill({contentType:'text/html', body:'<!doctype html><title>Profile smoke</title>'}));
        await page.goto('https://muse-profile.test/');
        await page.evaluate(({fixture, mode}) => {
          const e = fixture.environment;
          window.entropyCalls = 0;
          const brands = e.userAgentData.brands.slice();
          if (mode === 'chrome') brands.push({brand:'Google Chrome', version:'158'});
          Object.defineProperties(navigator, {
            userAgent: {value:e.userAgent}, webdriver:{value:false},
            userAgentData: {value:{...e.userAgentData, brands, getHighEntropyValues(keys) {
              window.entropyCalls++;
              if (keys.join(',') !== 'architecture,bitness') throw Error('Unexpected keys');
              return mode === 'timeout' ? new Promise(() => {}) : Promise.resolve(fixture.highEntropy);
            }}}
          });
          const create = document.createElement.bind(document);
          document.createElement = function (name) {
            if (name !== 'canvas') return create(name);
            return {getContext() {return {
              getExtension: name => name === 'WEBGL_debug_renderer_info' ? {UNMASKED_RENDERER_WEBGL:1} : {loseContext() {}},
              getParameter: () => mode === 'gpu' ? 'Intel GPU' : e.webgl.renderer
            };}};
          };
          window.visitorVerdictConfig = {idleMs:200, webgl:true, debug:true};
        }, {fixture, mode});
        await page.addScriptTag({content:source});
        await page.waitForFunction(() => window.__visitorVerdict?.phase === 'final');
        const result = await page.evaluate(() => ({state:window.__visitorVerdict, calls:window.entropyCalls, events:window.dataLayer}));
        assert.equal(result.calls, ['muse','timeout'].includes(mode) ? 1 : 0);
        assert.equal(result.state.agent, mode === 'muse' ? 'meta' : undefined);
        assert.equal(result.state.claim, mode === 'muse' ? 'fingerprint' : undefined);
        if (mode === 'muse') assert.equal(result.state.class, 'suspicious');
        assert.equal(result.events[0].traffic_phase, 'initial');
        assert.equal(result.events[0].traffic_agent, mode === 'muse' ? 'meta' : undefined);
        assert.equal(result.events[0].traffic_agent_claim, mode === 'muse' ? 'fingerprint' : undefined);
        console.log(`PASS ${artifact} ${mode}`);
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
