# X 日报生成流程（每天 21:30 前后执行）

> 本文件是自动化流水线的作业手册：负责生成当天日报 → 构建 → 推送到 GitHub Pages。

## 1. 采集（写报告前）

> **策略更新（2026-12-12）**：Following 时间线连续三日渲染异常（2026-12-10 至 12-12），采集策略正式改为
> **「重点账号主页抽查为主、时间线为辅」**——先试 Following 时间线（最多 2 次尝试、共 3 分钟），失败立即转主页抽查，不再反复重试。
> 注意：X 页面可能很慢（推文 30-60 秒后才渲染），导航后耐心等 article 元素或直接重开页面快照。

1. **主页抽查（主路径）**：逐一打开以下账号主页，截取过去 ~24h 推文（观察推文时间戳，超过 24h 的跳过）：
   - 核心：`swyx` / `hwchase17` / `yetone`（工作流指定 trio）
   - 高产补充：`GitHub_Daily`（开源产品）、`OpenRouter`（模型消费数据）、`Pluvio9yte`（中文 AI 创业/商业）、`LawrenceW_Zen`（agent 实操）
   - 可按当日热点替换（如 `TiezhuCrypto` 宏观、`Kimi_Moonshot` 官方动态）
2. 原则上不再依赖时间线；若时间线恰好可用，可作补充采样（目标约 30 条，重点高互动原创）。
3. **过滤广告**：正文含「Ad from」字样的一律剔除；推广口吻的"最近找到一款…地址 xxx?utm_source=x"按软广处理，不收录或明确标注。
4. **去重**：对照 `digests/` 里最近 1-2 期——昨日已收录且无新进展的不重复收录；同一事件的新进展（如白皮书→产品落地）可作连续剧收录并注明。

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
- push 失败：检查 `git remote -v`（push 走 `ssh://git@ssh.github.com:443/fumolan/x-daily.git`，SSH 认证）；若 22 端口被网络代理重置，443 通道通常可用，重试一次；仍失败则把日报留在 digests/ 目录，次日一起推送。
  - 手动 443 推送：`git push origin main（已配 github-jump 跳板；手动兜底：`GIT_SSH_COMMAND="ssh -p 443" git push git@ssh.github.com:fumolan/x-daily.git main`）`
