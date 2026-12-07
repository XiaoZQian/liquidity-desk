发布时把 Desk 3 后端产出的数据文件同步到这个目录（与 desk3/data/ 同步同名文件）：

  data/symbols_index.json
  data/latest.json
  data/symbols/<SYM>.json   （BTCUSDT、ETHUSDT、SOLUSDT、BNBUSDT、XRPUSDT、DOGEUSDT、HYPEUSDT、ZECUSDT）

页面运行时按相对路径取数：data/symbols/<SYM>.json；BTCUSDT 若该文件缺失，
自动回退到 data/latest.json。本目录的这个说明文件发布时可保留，不影响页面。
