import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'kizu';
import {CALLSPEC_ARROW_LEFT_PATH, CALLSPEC_ARROW_RIGHT_PATH, CALLSPEC_WORDMARK_PATH} from './icons';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('explorer marks use the brand lockup tile, arrows, and wordmark', (assert) => {

    const arrows = CALLSPEC_ARROW_RIGHT_PATH + CALLSPEC_ARROW_LEFT_PATH;
    const tile = '<rect x="4" y="4" width="56" height="56" rx="14"';
    const config = readFileSync(path.join(root, 'site/astro.config.mjs'), 'utf8');

    assert.equal(config.includes("name: 'callspec'"), true);
    assert.equal(config.includes('SiteTitle:'), false);

    for (const name of ['callspec-lockup-light.svg', 'callspec-lockup-dark.svg']) {
        const lockup = readFileSync(path.join(root, 'assets', name), 'utf8');
        assert.equal(readFileSync(path.join(root, 'site/assets', name), 'utf8'), lockup);
        assert.equal(lockup.includes(arrows), true);
        assert.equal(lockup.includes(tile), true);
        const wordmarkGroup = lockup.slice(lockup.indexOf('<g transform="translate(41.348 34.500)"'));
        assert.equal(wordmarkGroup.includes(`d="${CALLSPEC_WORDMARK_PATH}"`), true);
    }

    for (const name of ['mark-light.svg', 'mark-dark.svg']) {
        const mark = readFileSync(path.join(root, 'assets', name), 'utf8');
        assert.equal(mark.includes(arrows), true);
        assert.equal(mark.includes(tile), true);
    }

});
