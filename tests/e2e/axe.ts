import Base from "@axe-core/playwright";

// axe runs in the page itself (axe.run) rather than runPartial plus a blank page opened for finishRun: the pages have no
// frames, so the result is the same at about half the time. On a 2-CPU CI job each check took ~12 s the other way, and
// pages with several checks ran out of their timeout.
export default class AxeBuilder extends Base {
  constructor(options: ConstructorParameters<typeof Base>[0]) {
    super(options);
    this.setLegacyMode(true);
  }
}
