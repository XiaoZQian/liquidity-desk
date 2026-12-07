# 流动性信号台 · GitHub Pages 分享版

Desk 3「流动性信号台」的纯静态分享页：无服务器、无构建步骤，浏览器打开即看。
页面只做展示，全部指标数据来自 Desk 3 后端（本机服务）产出的 JSON 文件，
页面本身不做任何指标计算。

## 文件与部署结构

把本目录（pages-dist）的全部内容推到 GitHub 仓库根目录，并把后端数据文件
同步进 `data/` 子目录，最终结构：

```
<仓库根目录>/
  index.html
  style.css
  app.js
  lightweight-charts.standalone.production.js   # TradingView lightweight-charts v5.3.0 官方 standalone 生产包
  data/
    symbols_index.json        # {updated_at, symbols:[{symbol, generated_at, ok}]}
    latest.json               # BTCUSDT 完整快照（symbols/BTCUSDT.json 缺失时的回退）
    symbols/
      BTCUSDT.json  ETHUSDT.json  SOLUSDT.json  BNBUSDT.json
      XRPUSDT.json  DOGEUSDT.json HYPEUSDT.json ZECUSDT.json
```

每个标的 JSON 结构与 Desk 3 的 `data/latest.json` 相同：
`meta / waves / liquidity / hologram / signals / consensus / series`。

## 发布方式（GitHub Pages）

1. 新建仓库（如 `liquidity-desk`），把上述全部文件推到仓库根目录（main 分支）。
2. 仓库 Settings → Pages → Build and deployment 选 “Deploy from a branch”，
   分支 main、目录 /(root)，保存。
3. 发布地址：`https://xiaozqian.github.io/liquidity-desk/`
4. 数据更新：后端每分钟产出新 JSON 后，把 `desk3/data/` 下的
   `symbols_index.json`、`latest.json`、`symbols/` 同步覆盖仓库 `data/` 并推送，
   Pages 自动重新发布；打开的页面每 60 秒自动重新拉取当前标的 JSON，
   朋友无需手动刷新。

## 页面行为

- 顶部 8 个标的按钮切换（BTC/ETH/SOL/BNB/XRP/DOGE/HYPE/ZEC），切换时取
  `data/symbols/<SYM>.json`；BTCUSDT 缺该文件时自动回退 `data/latest.json`。
- 三个模块：Waves 波段带（1h）、流动性池（5m，价格轴只显示现价 ±20% 内的池）、
  Hologram 成交量分布（1d），外加信号日志与三模块共识状态。
- 图表高度：桌面 460px、手机 340px；lightweight-charts 的拖动与缩放
  （滚轮、按住拖动、触摸拖动、双指缩放）在代码中全部显式开启；
  60 秒自动刷新时保留用户当前的缩放/拖动位置，不跳回默认范围。
- 顶部显示数据时间（generated_at 转北京时间）与「数据每分钟更新」字样；
  取数失败时不白屏：已有数据则保留显示并标注「数据更新失败，显示上次成功数据」，
  从未成功则提示 60 秒后自动重试。
- 页面无横向溢出（信号日志表格在面板内横向滚动）。

## 本地自检（2026-12-07）

用现有 `desk3/data/` 真实数据（多标的文件已生成，symbols_index 含 8 个标的）
起临时静态服务器验证通过，截图：

- 桌面（1400px 宽）：`../pages-preview-desktop.png`
- 手机（390px 宽）：`../pages-preview-mobile.png`

验证项：三模块图表与共识、信号日志正常渲染；BTC 经回退路径（latest.json）
加载成功；ETH 等标的经 `data/symbols/<SYM>.json` 路径可达（HTTP 200）；
图表高度与无横向溢出目测通过；缩放/拖动开关在 app.js 的 chartOpts 中显式开启。
