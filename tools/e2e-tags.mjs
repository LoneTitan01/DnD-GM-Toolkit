// The one list of end-to-end test tags. playwright.config.ts, run-e2e.mjs and check-no-skips.mjs all read it.
//
// Platform limits are tags filtered by each Playwright project's grepInvert, never test.skip at run time.

/** Tags that limit a test to some platforms. */
export const PLATFORM_TAGS = {
  '@desktop': 'Windows program only (local target).',
  '@kill-relaunch': 'Kills and relaunches the program (local target only).',
  '@web': 'Published site only (pages target).',
  '@service-worker': 'Needs the service worker (pages target only).',
  '@pointer': 'Needs real pointer hover or drag; not run on WebKit.',
};

/** Tags that do not limit platforms. */
export const SELECTION_TAGS = {
  '@perf': 'Timing budget; runs alone in the second pass.',
  '@steps': 'Checks a primary task against its step limit.',
  '@keyboard': 'Checks keyboard operation of a primary task.',
};

export const KNOWN_TAGS = [...Object.keys(PLATFORM_TAGS), ...Object.keys(SELECTION_TAGS)];

/** Tags each target does not run. Applied as grepInvert per project. */
export const TARGET_EXCLUDED_TAGS = {
  pages: ['@desktop', '@kill-relaunch'],
  local: ['@web', '@service-worker'],
};

/** Extra tags excluded for one browser. */
export const BROWSER_EXCLUDED_TAGS = {
  webkit: ['@pointer'],
};
