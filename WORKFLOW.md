# X 日报生成流程（每天 21:30 前后执行）

> 本文件是自动化流水线的作业手册：负责生成当天日报 → 构建 → 推送到 GitHub Pages。

## 1. 采集（写报告前）

1. 打开 x.com 的 **Following 时间线**，向下滚动采样过去 ~24h 的推文（重点捕获高互动与原创内容；时间线是虚拟窗口，边滚边记录，目标覆盖 **约 30 条** 原创/转推）。
2. **重点账号主页抽查**（至少 3 个）：swyx / hwchase17 / yetone（可按当日热点替换为 smy / 铁柱AGI / GitHubDaily 等）。
3. **过滤广告**：PPVPN、APTVPN、Apple、Tripo 等推广内容一律剔除。
4. 参考素材：工作区 `x-bookmarks-2026-12-07.md`（书签）与 `x-following-2026-12-07.md`(关注清单)可作为背景；昨日日报（`digests/` 里最近一期）用于**去重**——昨日已收录且仍在热转的内容，标注"昨日已收录"或不再收录。

## 2. 写作（digests/daily-YYYY-MM-DD.md）

文件名：`digests/daily-$(date +%F).md`（当天日期）。固定结构：

```markdown
# X 关注信息源 · 每日总结 YYYY-MM-DD（周X）

> 采集窗口：21:30 前后 24h · Following 时间线滚动采样 + 重点账号主页抽查
> 目标视角：① Agent 生产力方法 ② 技术大佬观点 ③ 有趣产品/新品 ④ 商业信号

---

## ① Agent 生产力方法（今日最值得复用）
1. **条目**（作者，时间）⭐ 可标"今日头条"
   3 空格缩进续行：要点 + 启示/解读
## ② 技术大佬观点
- **作者（时间）**："原文金句"
  一句解读：…
## ③ 产品雷达
- **产品名**：是什么。为什么有趣：…。商业模式：…
## ④ 商业信号 / ⑤ 今日行动建议（可选栏目）
```

写作纪律：观点要**带一句自己的解读**；引用给原推文链接或可查证出处；置信度存疑就写"未经证实"；宁缺毋滥，整篇 4-6KB。

## 3. 构建与发布

```bash
cd /Users/llb/Documents/deepseek-harness/default-workspace/x-daily
node build.mjs
git add -A && git commit -m "daily: $(date +%F)" && git push origin main
```

推送后 GitHub Pages 自动重新部署（约 1 分钟），验证 https://fumolan.github.io/x-daily/ 出现当天卡片即完成。

## 4. 失败兜底

- 采集失败（未登录/网络）：日报照常生成但标注"今日采样不完整"，或跳过当天并在下次补采。
- push 失败：检查 `git remote -v`（应为 `git@github.com:fumolan/x-daily.git`，SSH 认证），重试一次；仍失败则把日报留在 digests/ 目录，次日一起推送。
