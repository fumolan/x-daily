# x-daily · X 日报 GitHub Pages

每天基于 X (Twitter) Following 时间线滚动采样生成的中文日报，构建为静态页面发布在：

**https://fumolan.github.io/x-daily/**

## 结构

```
digests/daily-YYYY-MM-DD.md   # 日报源文件（唯一需要每天新增的东西）
build.mjs                     # 无依赖站点构建器（Node ≥ 18）
index.html / YYYY-MM-DD.html  # 构建产物（勿手改）
rss.xml                       # 构建产物
```

## 每天更新一次只需要三步

```bash
# 1. 写好当天的日报
$EDITOR digests/daily-$(date +%F).md

# 2. 构建站点
node build.mjs

# 3. 发布
git add -A && git commit -m "daily: $(date +%F)" && git push
```

GitHub Pages 从 `main` 分支根目录直接托管（已加 `.nojekyll`，纯静态、无构建流水线依赖）。

## 日报格式约定

- `# ` 一级标题：当天标题（含日期与星期）
- `>` 引用块：采集窗口 / 采样说明
- `## ` 二级标题：栏目（自动生成页内导航 chips 与归档卡片标签）
- `1. ` / `- ` 列表 + **3 空格缩进续行**：条目与补充说明
- `**加粗**`、[链接](https://…)、行内 `代码`

`WORKFLOW.md` 记录了日报的采集与写作流程（供每天自动执行的 agent 使用）。

## 订阅

RSS：https://fumolan.github.io/x-daily/rss.xml
