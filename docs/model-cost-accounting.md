# 模型成本记账与 2026-12-02 核查

成本表统一存储 USD；人民币只在显示时按 `COST_CENTER_USD_TO_CNY` 折算（默认 7.2，属于估算汇率）。

| 通道 | 接收到的费用单位 | 入账规则 |
| --- | --- | --- |
| BFL FLUX VTO | credits | 原始积分 × 0.01 USD |
| BFL outpainting | credits | 沿用本部署原有的积分 × 0.01 × 0.8 调整；不扩散至 VTO 或其他供应商 |
| APIMart / Ext / 2.6 Ext | USD | 上游任务返回值直接入账；不再施加公开报价里的会员折扣 |
| KIE | creditsConsumed | 只有明确设置 `KIE_CREDIT_TO_USD` 时才折算；否则使用参考估价，不标成上游实报 |
| Sub2API / Tuzi / Adobe2API 等同步通道 | 通常没有回报费用 | 使用登记的 USD 参考单价；订阅调用不混入上游实报费用视图 |
| 本地处理 | 无 API 费用 | 记录 0、来源 free |
| 新供应商 / 未知单位 | 未确认 | 使用参考估价，不直接把数字当美元 |

`ai_image_jobs.cost_unit='USD'` 表示已经归一化。统计时不得再次除以 100、再次兑换积分或再打折。
未来调用将原始数字、原始单位、供应商和归一化结果写入 `request_meta_json.billing`；操作日志仍保留原始费用。
历史修正从原始操作日志或 billing 元数据重算，不对已经保存的美元数值盲目折算，因此可重复执行。
布尔值、负数、NaN、Infinity 和未知单位不能成为上游实报费用；价格登记和汇率也检查有限性。

## 核查结果

在生产数据库的在线备份副本上检查了 11,009 条生图任务（包含失败任务）、4,606 条 LLM/VLM 调用，以及全部已登记价格。

- FLUX VTO 共三次，上游原始返回均为 4.75 credits。两笔历史记录已为 $0.0475；2026-12-02 一笔误为 $4.75，应恢复 $0.0475（7.2 汇率下 ¥0.342）。
- APIMart 各通道所有能匹配到原始费用的成功记录，与存储的美元金额一致，未发现重复兑换或再次打折。
- BFL 扩图保留已有换算规则；一笔缺少原始费用的记录保持估算来源。
- KIE 本部署未设置账户积分兑换率，现有记录保留参考估算来源，不能称为真实扣费。
- Gemini `gemini-3-flash-preview-nothinking` 缺少准确的模型登记，20 笔调用使用了通用估价。改为 APIMart Gold 公开参考价：输入 $0.4 / 输出 $2.4，每百万 tokens，并重算这 20 笔估算。
- 登记表中部分零价格的原备注明确写着“按要求记 0；不代表免费”，本次保留这些设置；参考估算不进入上游实报费用视图。
- 未取回供应商账户逐笔结算账单。公开单价、跨通道参考价格及系统折算汇率均不等同于结算账单。无原始费用的记录不伪造实报金额。

## 定价依据

- BFL credit：<https://help.bfl.ai/articles/8031234243-what-are-credits>（1 credit = $0.01）。
- KIE `creditsConsumed`：<https://docs.kie.ai/market/common/get-task-detail>。
- Gemini Flash：<https://apimart.ai/model/llm/gemini-3-flash-preview>。
- GPT-6 Luna：<https://apimart.ai/model/llm/gpt-6-luna>（原登记的 $0.08 / $0.4 每百万 tokens 与公开 Gold 参考价一致）。
- GPT-6.1 Sol 参考价：<https://apimart.ai/model/llm/gpt-6-luna> 的模型对照表（输入 $1.6 / 输出 $8 每百万 tokens）。

## 回归验证

覆盖积分与美元、BFL/KIE 不同兑换率、未知供应商、无效数值、本地免费、历史误标 USD、已经修正的历史记录、无原始证据时不盲目修改，以及实报费用与估价分离。
发布前还应在在线备份副本上演练修正，重复执行确认金额稳定，保留生产代码、资产和数据库回滚快照。
