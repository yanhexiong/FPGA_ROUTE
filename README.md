# FPGA 部署 AI 学习路线：配套实验

本仓库是学习路线 <https://fpga.yahenix.top> 的配套代码。路线页面中每个任务均附有“怎么做”说明；需要编写代码的任务，在本仓库中有对应的实验目录，其中的规格说明、接口定义与验收测试均已给出，实验者只需实现电路本身。

```bash
git clone https://github.com/yanhexiong/FPGA_ROUTE.git
cd FPGA_ROUTE/s1/01_first_tb && make
```

路线页面的源码位于 `frontend` 分支，完成实验无需使用该分支。

## 分工

依照路线中“与 AI 助手协同”的约定，各部分的分工如下：

| 已经给出，或可交由 AI 完成 | 须由实验者独立完成 |
|---|---|
| testbench 与验收测试、Python 参考模型、Makefile、环境配置脚本 | 各实验的电路（RTL）；确定应当检查的内容；根据波形定位错误 |

验收测试的作用与 HDLBits 的判题程序相同：完成电路后运行 `make`，输出 PASS 即为通过。未通过时，应从第一条 FAIL 所示的时刻开始分析波形。

## 开发板

本仓库面向实验室统一配备的 **EdgeBoard FZ5D（XCZU5EV，8 GB DDR4）**：所有主线上板实验均在 FZ5D 上完成，不依赖任何额外开发板。作者个人的 ALINX 开发板（AXU4EVB-E / AXU4EV-F）相关记录与对照实验已单独归档至路线网页末尾的「作者个人板卡专栏」。

## 环境配置（Ubuntu）

```bash
sudo apt install iverilog gtkwave build-essential   # 仿真器、波形查看器、make
```

自 S1-04 起使用 Python 编写测试，须另行安装 Python 3 以及 cocotb 与 NumPy 两个包（`pip install cocotb numpy`），Python 环境的组织方式不限。

安装完成后，运行 `iverilog -V` 与 `cocotb-config --version`，能够显示版本号即为安装成功。Verilator 仿真速度更快，但语法检查更为严格，建议在完成 S1 之后再安装。

自 S1-05 起需要 Vivado，安装方法见 [`setup/vivado.md`](setup/vivado.md)，其中分别给出了 Windows 与 Ubuntu（实体机或 KVM 虚拟机）两类环境的安装步骤。

## 目录

| 目录 | 对应题号 | 是否上板 | 内容 | 状态 |
|---|---|---|---|---|
| `setup/` | 环境配置 | — | Vivado 2023.1 安装指南、安装检查脚本与 Linux 工具环境包装脚本 `vivado-env.sh` | 已发布 |
| `s1/01_first_tb/` | `S1-01` | 仅电脑 | 计数器及其 testbench 示例，自行增加检查并以 `make check` 检验 | 已含骨架与测试 |
| `s1/02_fifo/` | `S1-02` | 仅电脑 | 带 valid/ready 握手的同步 FIFO 规格、接口与验收测试 | 已含骨架与测试 |
| `s1/03_mac/` | `S1-03` | 仅电脑 | INT8 乘加单元规格、Python 参考模型与验收测试 | 已含骨架与测试 |
| `s1/04_systolic_cocotb/` | `S1-04` | 仅电脑 | 4×4 脉动阵列规格、接口与 cocotb 测试 | 已含骨架与测试 |
| `s1/05_led_board/` | `S1-05` | **需上板** | FZ5D 第一个上板实验：流水灯仿真、PS 配置、裸机 RUN 灯与 VIO 观察 | 已含骨架与测试 |
| `s2/01_platform/` | `S2-01` | 仅电脑 | FZ5D Vivado 2023.1 可复用脚本模板（minimal / linux 两版） | 仅工作区说明（不提供骨架） |
| `s2/02_array_ooc/` | `S2-02` | 仅电脑 | 参数化脉动阵列（`parameter N`）多规模仿真与 Vivado OOC 扫描 | 已含骨架与测试 |
| `s2/03_axil_regs/` | `S2-03a` / `S2-03b` / `S2-03c` | `03a` 仅电脑；`03b`/`03c` **需上板** | 自定义 AXI4-Lite 加法器寄存器外设、仿真验证、FZ5D 裸机 MMIO 与 System ILA 抓波 | 已含骨架与测试 |
| `s2/04_axis_dma/` | `S2-04` | **需上板** | AXI4-Stream 帧缓冲（`TKEEP`/`TLAST`）多深度仿真与 FZ5D 4 KiB Simple DMA 回环 | 已含骨架与测试 |
| `s3/` ~ `s9/`、`cu/` | `S3-01` ~ `S9-07`、`CU-03` ~ `CU-06` | 见下表与各目录 README | 各阶段实操题对应的规范工作区目录（均已放置题目 `README.md`，骨架与自动测试随进度陆续补充） | 工作区已就绪 |

### 需要 FZ5D 上板的题目速查（共 27 题：21 题必做 + 6 题选做）

- **S1（1 题）**：`S1-05`
- **S2（3 题）**：`S2-03b`、`S2-03c`、`S2-04`
- **S3（1 题）**：`S3-04b`
- **S5（7 题）**：`S5-01a`、`S5-02a`、`S5-02b`、`S5-03a`、`S5-03b`、`S5-04`（选做）、`S5-05`（选做）
- **S6（3 题）**：`S6-05a`、`S6-05b`、`S6-06`（选做）
- **S7（5 题）**：`S7-04`、`S7-05`、`S7-06`、`S7-07`（选做）、`S7-08`（选做）
- **S8（2 题）**：`S8-03`、`S8-04`
- **S9（5 题）**：`S9-02`、`S9-05a`、`S9-05b`、`S9-06`、`S9-07`（选做）

> 其余题目仅需电脑仿真/分析或阅读（`CU-03`~`CU-06` 需要 NVIDIA GPU，不需 FPGA 开发板）。路线页面的每道实操题旁均已标注统一题号、上板高亮标签及对应工作区目录链接。

## 通用实验流程

1. 阅读实验 README 中的「实验目的」与「规格」。
2. 画出电路结构图：明确有哪些寄存器，以及每个时钟周期如何更新。
3. 编写 RTL，运行 `make`。
4. 未通过时运行 `make wave` 查看波形，从第一条错误开始分析。
5. 通过后回答 README「完成标准」中的问题，并将答案记入路线页面相应阶段的笔记。

## 参考资料

本仓库仅包含代码，教材与论文不随仓库分发，请从下列出处获取。

### S0 全景认知与路线选型

| 资料 | 出处 | 说明 |
|---|---|---|
| V. Sze, Y.-H. Chen, T.-J. Yang, J. Emer, *Efficient Processing of Deep Neural Networks*, Synthesis Lectures on Computer Architecture, 2020 | [doi:10.1007/978-3-031-01766-7](https://doi.org/10.1007/978-3-031-01766-7) | S0 阶段阅读第 1–2 章。该书为正式出版物，可通过学校图书馆的 SpringerLink 获取 |
| 同一作者的教程页面：书的节选与分章幻灯片 | [eyeriss.mit.edu/tutorial.html](http://eyeriss.mit.edu/tutorial.html) | 由作者公开发布；其中 Overview 与 Popular DNNs 两份幻灯片涵盖第 1–2 章的内容 |
| V. Sze 等, “Efficient Processing of Deep Neural Networks: A Tutorial and Survey,” *Proceedings of the IEEE*, 2017 | [arXiv:1703.09039](https://arxiv.org/abs/1703.09039) | 上述专著的前身，可免费获取，可替代该书的前几章 |
| MIT 6.5930 Hardware Architecture for Deep Learning | [课程主页](https://csg.csail.mit.edu/6.5930/) | 本学期讲义发布于 MIT Canvas，须使用 MIT 账号访问 |
| Vitis AI 文档 | [xilinx.github.io/Vitis-AI](https://xilinx.github.io/Vitis-AI/) | 查阅支持的板卡、模型与 DPU 配置 |
| FINN 文档 | [xilinx.github.io/finn](https://xilinx.github.io/finn/) | 数据流式部署框架，配合 Brevitas 量化工具使用 |
| hls4ml 文档 | [fastmachinelearning.org/hls4ml](https://fastmachinelearning.org/hls4ml/) | 将小型模型直接转换为 HLS 代码 |

### S1 数字电路与 Verilog

| 资料 | 出处 | 用途 |
|---|---|---|
| HDLBits | [hdlbits.01xz.net](https://hdlbits.01xz.net/) | S1 第一个任务 |
| Icarus Verilog | [steveicarus.github.io/iverilog](https://steveicarus.github.io/iverilog/) | 实验 `01`–`03` 使用的仿真器 |
| GTKWave | [gtkwave.sourceforge.net](https://gtkwave.sourceforge.net/) | 波形查看 |
| cocotb | [docs.cocotb.org](https://docs.cocotb.org/) | 实验 `04` 中以 Python 编写 testbench |
| H. T. Kung, “Why Systolic Architectures?”, *IEEE Computer*, 1982 | [doi:10.1109/MC.1982.1653825](https://doi.org/10.1109/MC.1982.1653825) | 实验 `04` 所实现的脉动阵列的原始文献 |
| Vitis HLS 入门示例 | [Xilinx/Vitis-HLS-Introductory-Examples](https://github.com/Xilinx/Vitis-HLS-Introductory-Examples) | S3 第一个任务 |
