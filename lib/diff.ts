/**
 * 两次爬取之间的变更对比。按 URL 对齐页面，按问题 id 对齐规则：
 * - fixed：上次有、这次没了；
 * - new：这次新出现；
 * - still：两次都在。
 * 分数变化按页面算，再汇总到站点级。没有上一次爬取时返回 hasPrevious=false。
 */
import type { CrawlPageRow, IssueBrief } from './sites';

export type PageDiff = {
  url: string;
  previousScore: number | null;
  currentScore: number | null;
  scoreDelta: number | null;
  status: 'added' | 'removed' | 'changed' | 'unchanged';
  fixed: IssueBrief[];
  new: IssueBrief[];
  still: IssueBrief[];
};

export type CrawlDiff = {
  hasPrevious: boolean;
  previousStartedAt: string | null;
  currentStartedAt: string | null;
  scoreDelta: number | null;
  pagesImproved: number;
  pagesRegressed: number;
  pagesUnchanged: number;
  pagesAdded: number;
  pagesRemoved: number;
  newIssues: number;
  fixedIssues: number;
  stillIssues: number;
  pages: PageDiff[];
};

function issueIndex(pages: CrawlPageRow[]): Map<string, IssueBrief> {
  const map = new Map<string, IssueBrief>();
  for (const page of pages) {
    for (const issue of page.issues) map.set(issue.id, issue);
  }
  return map;
}

export function diffCrawls(input: {
  previous: CrawlPageRow[];
  current: CrawlPageRow[];
  previousStartedAt: string | null;
  currentStartedAt: string | null;
  previousAverage: number | null;
  currentAverage: number | null;
}): CrawlDiff {
  const prevByUrl = new Map(input.previous.map((page) => [page.url, page]));
  const currByUrl = new Map(input.current.map((page) => [page.url, page]));

  const urls = [...new Set([...prevByUrl.keys(), ...currByUrl.keys()])];
  const pages: PageDiff[] = [];

  let pagesImproved = 0;
  let pagesRegressed = 0;
  let pagesUnchanged = 0;
  let pagesAdded = 0;
  let pagesRemoved = 0;
  let newIssues = 0;
  let fixedIssues = 0;
  let stillIssues = 0;

  for (const url of urls) {
    const prev = prevByUrl.get(url);
    const curr = currByUrl.get(url);

    if (!prev) {
      pagesAdded += 1;
      pages.push({
        url,
        previousScore: null,
        currentScore: curr!.score,
        scoreDelta: null,
        status: 'added',
        fixed: [],
        new: curr!.issues,
        still: [],
      });
      newIssues += curr!.issues.length;
      continue;
    }

    if (!curr) {
      pagesRemoved += 1;
      pages.push({
        url,
        previousScore: prev.score,
        currentScore: null,
        scoreDelta: null,
        status: 'removed',
        fixed: prev.issues,
        new: [],
        still: [],
      });
      fixedIssues += prev.issues.length;
      continue;
    }

    const prevIssues = issueIndex([prev]);
    const currIssues = issueIndex([curr]);
    const fixed: IssueBrief[] = [];
    const fresh: IssueBrief[] = [];
    const still: IssueBrief[] = [];

    for (const [id, issue] of prevIssues) {
      if (currIssues.has(id)) still.push(issue);
      else fixed.push(issue);
    }
    for (const [id, issue] of currIssues) {
      if (!prevIssues.has(id)) fresh.push(issue);
    }

    const scoreDelta = curr.score - prev.score;
    const status: PageDiff['status'] =
      fresh.length === 0 && fixed.length === 0 && scoreDelta === 0
        ? 'unchanged'
        : 'changed';

    if (scoreDelta > 0) pagesImproved += 1;
    else if (scoreDelta < 0) pagesRegressed += 1;
    else pagesUnchanged += 1;

    newIssues += fresh.length;
    fixedIssues += fixed.length;
    stillIssues += still.length;

    pages.push({
      url,
      previousScore: prev.score,
      currentScore: curr.score,
      scoreDelta,
      status,
      fixed,
      new: fresh,
      still,
    });
  }

  const scoreDelta =
    input.previousAverage == null || input.currentAverage == null
      ? null
      : input.currentAverage - input.previousAverage;

  return {
    hasPrevious: input.previous.length > 0,
    previousStartedAt: input.previousStartedAt,
    currentStartedAt: input.currentStartedAt,
    scoreDelta,
    pagesImproved,
    pagesRegressed,
    pagesUnchanged,
    pagesAdded,
    pagesRemoved,
    newIssues,
    fixedIssues,
    stillIssues,
    pages,
  };
}
