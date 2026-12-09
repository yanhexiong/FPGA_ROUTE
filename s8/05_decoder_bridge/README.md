# S8-05 工作区说明

- **所属阶段**：S8（Transformer 与多模态）
- **对应题号**：`S8-05`
- **工作区路径**：`s8/05_decoder_bridge/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

S9 预备练习：用纯 NumPy 实现并单元测试 RMSNorm、RoPE、SwiGLU 与带因果 Mask 的 GQA

## 背景说明

提前把现代 LLM 的四个核心新算子用简洁 NumPy 写清楚并验证通过，进入 S9 时即可直接关注带宽与系统设计。

## 实施步骤

1. 分别用 NumPy 实现 RMSNorm、RoPE（半维旋转与复数形式对照）、SwiGLU 与带因果 mask 的 GQA（如 14 个 Q 头共享 2 个 KV 头，对应 Qwen2.5-0.5B 配置）。
2. 与 PyTorch 或 Hugging Face 参考实现逐项比对，确认误差在浮点容差（1e-5）以内，记录各算子形状与 KV 维度变化。

## 验收标准

四个 Decoder 算子全部通过单元测试，熟悉 Qwen2.5-0.5B 的真实层维度与 GQA 配比。

## 参考资料

- [Qwen2.5 技术报告与 0.5B config.json](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/blob/main/config.json)：核对真实层数、隐藏维、Q/KV 头数与词表大小
- [Ainslie et al., GQA, EMNLP 2023](https://arxiv.org/abs/2305.13245)：分组查询注意力降低 KV 带宽的原理
