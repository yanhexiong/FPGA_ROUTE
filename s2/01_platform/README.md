# S2-01 工作区说明

- **所属阶段**：S2（FPGA 架构、Vivado 流程与 AXI 总线）
- **对应题号**：`S2-01`
- **工作区路径**：`s2/01_platform/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本实验**不提供代码骨架**。请对照 FZ5D 硬件资料与 MYIR 手册独立核对 PS 配置参数，在本目录中自行编写或借助 AI 整理可复用的 Vivado Tcl 构建脚本与导出记录。

## 实验目标

建立可复用的 FZ5D Vivado 2023.1 脚本模板（区分最小控制版与 Linux-ready 外设版），在空目录一键重建并导出含比特流的 XSA

## 背景说明

S1-05 的最小 PS 系统关闭了 HPM 主接口，无法挂接 PL 加速器。本任务将 FZ5D 经实机验证的 PS 配置（8 GiB DDR4、A53 1,200 MHz、UART0 MIO26/27、MIO43 RUN 灯、SD1 等）整理为脚本模板，分为 minimal（最小裸机控制面）和 linux（启用完整外设供 S5 复用）两档，后续实验直接从此起步。

## 实施步骤

1. 对照 FZ5D 原理图与 MYIR 手册第 3 章，核对 PS 侧 8 GiB DDR4（64 位、2400P、row 17 / col 10 / BG 1 / bank 2）、33.333 MHz 输入时钟、UART0（MIO26..27）与 SD1 启动配置。这一步需要人工逐项确认，不直接依赖 AI 生成。
2. 在模板 Block Design 中打开 M_AXI_HPM0_FPD，配置 pl_clk0（如 100 MHz 或 250 MHz）及配套的 Processor System Reset。
3. 使用 write_bd_tcl 与工程重建脚本把模板脚本化，确保在全新空目录中用一条命令即可完成重建、综合实现并导出包含 bitstream 的 XSA。
4. 在空目录中再完整构建一次最小版，比对两次 XSA 内部比特流配置负载的 SHA-256 与 WNS/WHS 是否一致，并记录 minimal 与 linux 两版模板的外设清单差异。

## 验收标准

空目录一条命令能稳定重建 FZ5D 工程并导出含比特流的 XSA；两次最小版构建的比特流配置负载一致、WNS/WHS 为正；笔记中记录清楚两版 PS 配置差异。

## 参考资料

- [AMD UG994：Exporting a Block Design to a Tcl Script](https://docs.amd.com/r/2023.1-English/ug994-vivado-ip-subsystems/Exporting-a-Block-Design-to-a-Tcl-Script-in-the-IDE)：区分脚本化工程模式与非工程模式
- [AMD PG201：Zynq UltraScale+ MPSoC Processing System](https://docs.amd.com/r/en-US/pg201-zynq-ultrascale-plus-processing-system)：PS 时钟、HPM/HP 接口与 DDR 参数说明
- [FZ5D 参考模板（zynqmp-vivado-templates/fz5_template）](https://github.com/yanhexiong/zynqmp-vivado-templates/tree/main/fz5_template)：可对照核对 FZ5D 的 PS 配置、地址段与裸机诊断代码
