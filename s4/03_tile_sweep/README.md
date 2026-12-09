# S4-03 工作区说明

- **所属阶段**：S4（AI 加速器体系结构（可与 S3 并行））
- **对应题号**：`S4-03`
- **工作区路径**：`s4/03_tile_sweep/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

精读 Zhang FPGA'15 与 Eyeriss，手算并脚本扫描 ResNet-18 代表层在 FZ5D 片上存储约束下的 WS/OS/RS 分块方案

## 背景说明

单纯读论文容易停留在概念层面。把真实卷积层代入 FZ5D 的 144 RAMB36 + 64 URAM288 中扫一遍参数，才能真正理解分块与存储层次的约束关系。

## 实施步骤

1. 精读 Zhang et al. FPGA'15（循环分块、计算与带宽匹配）与 Chen et al. Eyeriss ISCA'16（Row Stationary 数据流），整理一页核心公式笔记。
2. 选取 ResNet-18 两个典型层（如特征图较大的 layer2.0.conv1 与通道较深的 layer4.0.conv1），手工代入一组 (Tm, Tn, Tr, Tc) 计算输入/权重/部分和缓冲大小及 DDR 总流量。
3. 编写 Python 扫描脚本，在 FZ5D 144 RAMB36 + 64 URAM288（含双缓冲）约束下对比 WS、OS、RS 三种数据流的合法候选与最低 DDR 流量方案，导出最优 tile 表。

## 验收标准

有一页论文笔记、一份手算核对记录与一份最优 tile 扫描表，能解释浅层与深层为何适合不同的分块比例。

## 参考资料

- [Zhang et al., Optimizing FPGA-based Accelerator Design for Deep CNNs, FPGA 2015](https://doi.org/10.1145/2684746.2689060)：Roofline 与循环分块设计空间探索经典论文
- [Chen et al., Eyeriss, ISCA 2016](https://eems.mit.edu/wp-content/uploads/2016/04/eyeriss_isca_2016.pdf)：数据复用与行固定数据流
