import { initNav } from './nav';
import { initLists } from './lists';
import { initConsent } from './consent';
import { initForms } from './forms';
import { initSearch } from './search';
import { initCatalog } from './catalog';
import { initPages } from './pages';

/** Single client entry (loaded as a module by Base.astro). Each init is a no-op when its markup is absent. */
const safe = (fn: () => unknown) => {
  try {
    const r = fn();
    if (r instanceof Promise) r.catch((e) => console.error(e));
  } catch (e) {
    console.error(e);
  }
};

safe(initNav);
safe(initLists);
safe(initConsent);
safe(initForms);
safe(initSearch);
safe(initCatalog);
safe(initPages);
