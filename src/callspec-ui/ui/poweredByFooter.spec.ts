import {test} from 'kizu';
import {renderPoweredByLockup, shouldShowPoweredByFooter} from './poweredByFooter';

test('powered-by footer defaults on; only off when poweredBy is false', (assert) => {

    assert.equal(shouldShowPoweredByFooter(undefined), true);
    assert.equal(shouldShowPoweredByFooter(true), true);
    assert.equal(shouldShowPoweredByFooter(false), false);

});

test('powered-by lockup links to the callspec website', (assert) => {

    const html = renderPoweredByLockup();

    assert.equal(html.includes('href="https://callspec.logfox.ai"'), true);
    assert.equal(html.includes('github.com'), false);

});
