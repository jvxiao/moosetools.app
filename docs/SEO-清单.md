# SEO 执行清单

写给接下来的 12 周。凡是「我这边能改」的都已经落到代码里，凡是「只有你能做」的都标了 **[需你操作]**。

最后更新：2026-12-10

---

## 一、已经做完的（代码层，无需再动）

| 项 | 状态 | 位置 |
| --- | --- | --- |
| 每页独立 title / description / canonical | 完成 | `lib/seo.tsx` 的 `pageMeta()`，12 个页面全部走它 |
| Open Graph + Twitter 卡 | 完成 | 10 张 1200×630 的图，`public/og/*.png`，由 `scripts/build-og.mjs` 生成 |
| 结构化数据 | 完成 | Organization + WebSite + SoftwareApplication（全站）、BreadcrumbList（六个检查页）、ItemList（/tools）、FAQPage（首页） |
| sitemap.xml | 完成 | 15 个 URL，`lastmod` 用真实改版日期而不是构建时间 |
| robots.txt | 完成 | 允许全站，屏蔽 `/api/`、`/dashboard/`、`/r/` |
| 内链 | 完成 | 页脚新增 Checks 一列（六个检查页站内全站可达）、首页新增区块、/site-audit 新增「Going deeper」 |
| 六个检查页的正文 | 完成 | 每页含「怎么用一条命令自己查」「这条检查会报什么」「两个真实案例」，`lib/inspect/guides.ts` |
| Organization.logo | 完成 | `public/logo-512.png`（512×512，Google 不接受 SVG） |

**当前站内页面清单（都可被索引）**

```
/                    首页
/site-audit/         免费单页体检
/tools/              工具索引
/check/robots/       六个单点检查
/check/sitemap/
/check/redirect/
/check/hreflang/
/check/schema/
/check/og/
/tools/json-formatter/
/pricing/  /about/  /changelog/  /privacy/  /terms/
```

`/r/`（分享出去的结果快照）**故意不进索引**：页面是 `noindex`，robots.txt 里也 `Disallow: /r/`，sitemap 里没有。理由有两个，一是它靠查询串渲染、同一页面有无数个 URL，二是里面的内容是别人站点的诊断结果，被搜到只会给陌生站点制造噪音。传播链路靠的是人发链接，不是搜索。

noindex 不等于没有社交标签。`/r/` 的 `generateMetadata` 会解开 `?d=`，给出 `acme.com — 42/100 Risky` 这样的标题，并指向 `/r/og/?d=…` 现画的 1200×630 卡片（`app/r/og/route.tsx`）。这张图不读库，输出只由链接决定，所以响应头是 `immutable`；`?d=` 坏了就 302 到 `/og/default.png`。注意 `/r/og` 跑在 nodejs 运行时——解码走 `Blob().stream()`，edge 里没有这个方法，会静默退成默认图。

---

## 二、上线后 48 小时内（必须手动做）

1. **[需你操作] Google Search Console 验证**
   `moosetools.app` 是 `.app`，只走 HTTPS。用**域名属性 + DNS TXT 记录**最稳（文件验证也可以，但要确认 Vercel 没有把 `/.well-known` 转发到前端路由）。

   DNS 方式拿到值之后，在 Vercel 项目里加环境变量 `GOOGLE_SITE_VERIFICATION=<那串值>`，重新部署，标签会自动出现在 `<head>`——代码里已经接好了，不用改文件。

2. **[需你操作] 提交 sitemap**
   GSC → 站点地图 → 输入 `sitemap.xml`。同时提交 `/sitemap.xml`（两者等价）。

3. **[需你操作] Bing Webmaster Tools**
   可以直接从 GSC 导入。导完加环境变量 `BING_SITE_VERIFICATION`，同样会自动输出 `msvalidate.01`。

4. **[需你操作] 手动 Request indexing 七次**
   `/`、`/site-audit/`、六个 `/check/*`。新域名没有外链时，主动提交能省两三周。每天限额 10 条左右，别一次用完。

5. **[需你操作] 自测三处**
   - 把首页链接粘到 Slack / iMessage / LinkedIn，确认卡片有图有标题（这是 `/check/og/` 要解决的事，先自己过一遍）
   - Google Rich Results Test 跑 `/` 和 `/check/og/`，确认 Organization / BreadcrumbList 无错
   - 用我们自己的 `/check/robots/?url=moosetools.app` 和 `/check/sitemap/?url=moosetools.app` 跑一遍，输出应该是 good

---

## 三、第 1–4 周：让七个页面先被收录

技术 SEO 到位之后，收录速度取决于两件事：站内有没有入口、站外有没有人提过。

- **站内**：已完成。页脚六条链接是站内最强信号，每个页面都在指向六个检查页。
- **站外（第一波，一周内做完）**：
  - Show HN 一篇：标题写具体问题，不写产品名。类似 “I built a free robots.txt/hreflang checker because I kept shipping staging rules to production”
  - Reddit：r/webdev、r/SEO、r/freelance。**先回答别人的问题，把工具放进回答里**，不要单开贴推广，会被删
  - Indie Hackers / AlternativeTo / SaaS 目录站各提交一次
  - 每条外链带 `?ref=` 参数，方便后面看哪条真的带来了人

判断标准：第 4 周末，GSC 里应该出现**至少 40 个查询的曝光**。没有的话，问题不在页面，在需求——说明「给客户交付网站的人」这个人群没在搜这些东西。

---

## 四、第 5–12 周：内容节奏

两周一篇，一篇只回答一个查询。不写「2026 年 SEO 趋势」这种谁都能写的。

| # | 目标查询 | 意图 | 落在哪页 | 内链指向 |
| --- | --- | --- | --- | --- |
| 1 | why is my page not indexed | 问题 | `/notes/not-indexed/` | `/check/robots/`、`/check/schema/` |
| 2 | robots.txt disallow all | 问题 | `/notes/disallow-all/` | `/check/robots/` |
| 3 | redirect chain seo | 问题 | `/notes/redirect-chains/` | `/check/redirect/` |
| 4 | hreflang self reference | 问题 | `/notes/hreflang-self-reference/` | `/check/hreflang/` |
| 5 | og image not showing slack | 问题 | `/notes/og-image-missing/` | `/check/og/` |
| 6 | canonical vs hreflang | 概念 | `/notes/canonical-vs-hreflang/` | `/check/hreflang/` |
| 7 | site audit checklist before handover | 商业 | `/notes/handover-checklist/` | `/site-audit/`、`/pricing/` |
| 8 | white label seo report template | 商业 | `/notes/white-label-report/` | `/pricing/` |
| 9 | how often should you audit a website | 商业 | `/notes/how-often/` | `/pricing/` |
| 10 | client site no traffic after launch | 商业·最值钱 | `/notes/no-traffic-after-launch/` | `/site-audit/` |
| 11 | structured data not showing rich results | 问题 | `/notes/rich-results-missing/` | `/check/schema/` |
| 12 | sitemap has 404 urls | 问题 | `/notes/stale-sitemap/` | `/check/sitemap/` |

写作规则（否则这一节没有意义）：

- 一篇 800–1400 词，**开头 60 词内给出结论**，不要铺垫
- 至少一个真实案例，最好带截图或命令行输出
- 每篇给 2–3 条出站链接（Google 文档、web.dev），这是 E-E-A-T 的一部分
- 结尾放一个「自己查一遍」的入口，不要放「联系我们」

第 7、9、10、8 篇是商业意图，先写第 10 篇——所有接了单没流量的自由职业者都在搜这句话。

---

## 五、不要做

- **不要买外链**。新域名 + 买链 = 手动处罚，恢复要半年。
- **不要批量生成落地页**。六个检查页是手写的，能站住；再来六十个「XX checker」的模板页会被判低质。
- **不要每次部署都刷新 `lastmod`**。已经改成写死日期了，改内容时记得去 `app/sitemap.ts` 改一行。
- **不要在 `keywords` 里堆词**。已经从代码里删掉了，Google 2010 年起就不看。
- **不要把 `?url=` 的参数页提交给 GSC**。canonical 已固定指向不带参数的地址，别手动提交参数版。

---

## 六、看什么指标

每周一看，五分钟：

| 指标 | 在哪看 | 健康线（第 8 周） |
| --- | --- | --- |
| 已收录页面数 | GSC → 网页 | ≥ 9 / 15 |
| 曝光次数 | GSC → 效果 | ≥ 1500 / 周 |
| 点击 | GSC → 效果 | ≥ 40 / 周 |
| 出现过的查询数 | GSC → 效果 → 查询 | ≥ 60 |
| 平均排名 | GSC | 有 5 个查询进前 30 |
| `/check/*` → `/pricing/` 点击率 | Vercel Analytics | 未接，见下 |

**还没接分析。** 下一件事应该是在 `/check/*` 结果页底部加一个「把这条检查加进每周报告」的邮箱收集——不是为了拉名单，是为了量出「看完检查的人里有多少想要下一步」。第 8 周判断要不要做付费层的那个数（邮箱 <15 就停），现在还没有地方能数出来。

---

## 七、技术侧自查（每月一次）

已经做成定时任务：`vercel.json` 里的 cron 每月 1 号 03:00 UTC 打 `/api/selfcheck/`，
它自己做三件事——十页样本跑一遍看均分是否跌破 90、扫 sitemap 里每条 URL 看有没有 4xx/5xx、
确认 sitemap 本身读得到。**只在有问题时发信**（`SELFCHECK_TO`），没配 `CRON_SECRET` 时该接口直接 503。

想不等月初就查一次：`npm run selfcheck`（从 `.env` 读 `CRON_SECRET`）。
原来手动的五条里，前三件已自动；剩下两件仍需人看：

4. Lighthouse 移动端跑首页：LCP < 2.0s，CLS < 0.05（现在没有图片、没有字体、单 CSS，应该很轻松）
5. GSC → 网页 → 「已发现但尚未编入索引」是否在涨。涨说明抓取预算被浪费，回头查 sitemap 里有没有死链