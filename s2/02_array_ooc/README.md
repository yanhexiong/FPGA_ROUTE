# S2-02 参数化脉动阵列与非工程 OOC 扫描

## 实验目的

S1-04 实现了固定 4×4 规模的脉动阵列。实际在 EdgeBoard FZ5D（XCZU5EV，片上共 **1,248 个 DSP48E2**）上设计加速器时，需要定量回答两个问题：阵列最大能扩到多少维而不超出 DSP 上限，以及阵列频率随规模增大怎样变化。本实验的目的为：

1. 将 S1-04 的脉动阵列改写为支持参数 `N` 的版本（`systolic_array #(.N(...))`），并用测试覆盖多个规模；
2. 掌握 Vivado **非工程 OOC（Out-of-Context）**综合与布局布线脚本写法，不建图形化工程直接扫描规模与目标频点；
3. 学会读懂利用率与时序报告，区分“由 `WNS` 粗估的频点”与“实际布线后 `WNS ≥ 0` 确认的频点”，理解 OOC 频点为何不能直接等同于整板频率。

## 背景知识

### 为什么要参数化与扫描 DSP 拐点

S1-04 每个处理单元（PE）执行一次 `INT8 × INT8 + INT32` 乘加，综合后会占用 1 个 DSP48E2（可在寄存器定义上加 `(* use_dsp = "yes" *)` 明确提示工具）。对于 `N × N` 阵列：

- `N = 32` 时共 `1,024` 个 PE，占 FZ5D 总量 `1,248` 个 DSP 的 `82.1%`，还能为其余控制逻辑留出余量；
- `N = 36` 时共 `1,296` 个 PE，超出 `1,248` 上限，综合工具用满 1,248 个 DSP 后会把多出的 48 个乘加拆成查找表（LUT）逻辑，面积与路径延迟都会明显上升。

因此本实验把 `N = 36` 作为容量拐点观察，重点对 `N = 4, 8, 12, 16, 24, 32` 执行完整布局布线。

### 非工程模式与 Out-of-Context（OOC）

日常在 IDE 里建 `.xpr` 工程属于**工程模式**；批量扫描参数时，更常用 Tcl 脚本驱动**非工程模式**（直接 `read_verilog` → `read_xdc` → `synth_design` → `opt_design` → `place_design` → `phys_opt_design` → `route_design`），不生成冗余目录结构。

`synth_design -mode out_of_context` 的含义是“脱离顶层引脚上下文单独综合模块”：

- 模块顶层端口不绑定真实芯片封装引脚，也不插入 I/O Buffer（`IOBUF`）；
- 时钟端口 `clk` 由测试约束 `create_clock -name core -period <T>` 单独驱动，因此实现时使用 `place_design -no_bufg_opt`；
- **重要限制**：OOC 只衡量模块内部寄存器到寄存器路径的时序，没有计入 PS AXI 互连、跨 SLR/跨区域长线或片外内存访问带来的扇出与拥塞。因此后续接入 S2-01 的 FZ5D 完整系统后，整板可达频率仍须以整板布线后的报告为准。

### 估算频率与实际确认频率

若目标周期为 `T`（ns），布局布线后最差负裕量为 `WNS`（ns），最差保持裕量为 `WHS`（ns）：

- 时序收敛的基本条件是 **`WNS ≥ 0` 且 `WHS ≥ 0`**，且 `route_status.rpt` 中布线错误数为 `0`；
- 报告里常见的估算频率 `1000 / (T - WNS)` 只是用一次布线结果推算的上限近似值；在换用更短时钟周期重新布线时，工具的布局策略、物理优化与线网拥塞都会改变，因此**真正能确认达到的频率，必须在对应目标周期下实跑布线并验证 `WNS ≥ 0 && WHS ≥ 0`**。

## 已提供的文件

| 文件 | 作用 | 谁来修改 |
|---|---|---|
| `systolic_array.v` | `systolic_pe` 与参数化 `systolic_array` 骨架 | 实验者 |
| `tb_array.sv` | 参数化验收 testbench（支持覆盖 `tb.N`） | 不得修改 |
| `ooc.tcl` | Vivado 非工程 OOC 综合、布线与报告导出脚本 | 可按需调整 |
| `../../setup/vivado-env.sh` | 通用 Linux 工具包装脚本（自动预加载系统 `libc.so.6` 与 UTF-8 locale，规避 `realloc()` 崩溃） | 不得修改 |
| `summarize.py` | 解析报告并生成 `results.csv`、`results.json` | 可按需调整 |
| `Makefile` | `make`（多组 `N` 仿真）、`make wave`、`make ooc`（仅跑 OOC 扫描）、`make summary` | 不得修改 |

## 题目与规格

在 `systolic_array.v` 中实现以下两个模块（模块名与端口须与 `tb_array.sv` 和 `ooc.tcl` 完全一致）：

### 1. `systolic_pe`

| 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|
| `clk` | 输入 | 1 | 时钟，上升沿有效 |
| `rst` | 输入 | 1 | 同步复位，高电平有效：清零 `a_out`、`b_out` 与内部累加器 |
| `clear` | 输入 | 1 | 同步清零，高电平有效：仅清零内部累加器，`a_out`、`b_out` 照常传递 |
| `a_in`, `b_in` | 输入 | 8（`signed`） | 左/上相邻单元送来的有符号 INT8 操作数 |
| `a_out`, `b_out` | 输出 | 8（`signed`, `reg`） | 寄存一拍后向右/下传递 |
| `acc` | 输出 | 32（`signed`） | 当前累加结果 |

### 2. `systolic_array #(parameter integer N = 4)`

| 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|
| `clk`, `rst`, `clear` | 输入 | 1 | 广播到所有 `N × N` 个 PE |
| `a_west` | 输入 | `8*N` | 第 `row` 行左侧输入位于 `a_west[8*row +: 8]` |
| `b_north` | 输入 | `8*N` | 第 `col` 列上方输入位于 `b_north[8*col +: 8]` |
| `c_out` | 输出 | `32*N*N` | `C[row][col]` 位于 `c_out[32*(row*N+col) +: 32]` |

## 实验步骤

1. 补全 `systolic_array.v` 中的 `systolic_pe` 与 `systolic_array`。注意 `rst` 与 `clear` 优先级：`rst` 清零全部寄存器；`clear` 有效的上升沿仅清零累加器，不执行本拍乘加。
2. 运行 `make`，对 `N = 4, 8, 12, 16, 24, 32, 36` 依次做功能仿真，确认全部输出 `PASS N=...`。若某一组失败，运行 `make wave` 查看 `N = 4` 的波形并从第一处错误时刻排查。
3. 在终端加载 Vivado 2023.1 环境（`source <Vivado>/settings64.sh`，例如本机为 `source ~/Xilinx/Vivado/2023.1/settings64.sh`）后运行：
   ```bash
   make ooc
   ```
   `make ooc` 不再重复跑仿真（请先确认第 2 步 `make` 已通过）；它会自动经由 [`setup/vivado-env.sh`](../../setup/vivado-env.sh) 为 Vivado 子进程补齐原生 `libc.so.6` 预加载与 UTF-8 locale，依次在 250 MHz（周期 4 ns）扫描 `N = 4, 8, 12, 16, 24, 32` 与仅综合的 `N = 36`，再对 `N = 32` 尝试 400 MHz（2.5 ns）和 500 MHz（2.0 ns）约束，最后自动调用 `summarize.py` 输出汇总表与 `build/results.csv`。
   > 若希望先只跑单组快速验证流程，可传参数，例如：`make ooc OOC_CASES="4:4 32:4"`。
   >
   > **关于 `setup/vivado-env.sh` 的手动用法（通用 Linux 包装脚本）：** 跑 `make ooc` 时无需手动调用；如果你在 Linux 上直接运行 `vivado`、`vitis`、`vitis_hls` 或 `xsct`（例如构建 S2-01 模板或后续实验脚本）也遇到 `realloc(): invalid pointer` 崩溃，只需在加载 `settings64.sh` 后把它包在工具命令前面即可，例如：
   > ```bash
   > ../../setup/vivado-env.sh vivado -mode batch -source your_script.tcl
   > ```
   > 如需手动指定或关闭 `libc.so.6` 预载、或指定 UTF-8 locale 目录，可设置环境变量 `VIVADO_LIBC=/path/to/libc.so.6`（置空则关闭）与 `VIVADO_LOCPATH=/path/to/locale`。
4. 对照 `build/results.csv` 与各目录的 `timing.rpt`，整理出一份 `N–资源–时序` 汇总表与趋势图，记录：
   - `N = 32` 与 `N = 36` 在 DSP 使用数和 LUT 使用数上的拐点变化；
   - `N = 32` 在 250 MHz 时的 `WNS` 估算频率，与 400/500 MHz 实跑布线结果的差异；
   - 关键路径起点与终点（`setup_start` → `setup_end`）在电路中对应哪一段逻辑。

## 完成标准

- `make` 中 7 组 `N` 的仿真全部输出 `PASS`。
- `make ooc` 完成全部扫描用例，`build/results.csv` 中 `N ≤ 32` 用例布线错误数为 0。
- 笔记中给出 `N–资源–时序` 汇总表，能解释为何后续主力阵列选取 `32×32` 以内规模，以及为何 OOC 频点不能直接当作整板工作频率。

## 常见错误

- `generate` 块内部 `begin` 缺少标签，或 `b_north` 下标接成 `row` 与 `col` 颠倒（务必确认是 `b[0][col] = b_north[8*col +: 8]`）。
- `N = 36` 时强行继续布线或忘记 `1,248` DSP 上限，导致综合溢出到 LUT 的现象未被单独标注。
- 仅在 250 MHz 下算一次 `1000 / (4.0 - WNS)`，未在更高频目标周期下重新布线确认。
