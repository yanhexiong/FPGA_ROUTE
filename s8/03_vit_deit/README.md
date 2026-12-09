# S8-03 工作区说明

- **所属阶段**：S8（Transformer 与多模态）
- **对应题号**：`S8-03`
- **工作区路径**：`s8/03_vit_deit/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

先核对单个 Transformer Block 的逐节点 golden，再将 DeiT-Tiny / ViT-Tiny 部署到 FZ5D，与 S6 的 CNN 同口径对比效率

## 背景说明

完成从单算子到完整视觉 Transformer 的跨越，并在同一 FZ5D 板上对比 ViT 与 CNN 在延迟、算子占比和能效上的实际表现。

## 实施步骤

1. 锁定 DeiT-Tiny 或 ViT-Tiny 的权重与输入（224×224，197 token，distilled 版注明 198 token），先完成单层 Block 全部节点的逐项 golden 核对。
2. 跑通 Patch Embedding、位置编码、12 层 Block 与分类头在 FZ5D 上的端到端推理，记录精确的 CPU/PL 卸载比例与精度变化。
3. 在相同测试集、batch = 1 与功耗口径下，与 S6 的 CNN 对比延迟和 FPS/W，并拆分线性层与非线性算子的耗时占比。

## 验收标准

DeiT-Tiny / ViT-Tiny 在 FZ5D 板上跑通，给出各算子延迟占比及与 S6 CNN 的同口径对比。

## 参考资料

- [Dosovitskiy et al., ViT, ICLR 2021](https://arxiv.org/abs/2010.11929)：视觉 Transformer 原文（重点看第 3 节）
- [Touvron et al., DeiT, ICML 2021](https://proceedings.mlr.press/v139/touvron21a.html)：轻量视觉 Transformer 与蒸馏 token 结构
