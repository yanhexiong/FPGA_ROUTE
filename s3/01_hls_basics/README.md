# S3-01 HLS 基础对照实验（Loop Pipeline、Dataflow 与 Array Partition）

## 实验目标

本实验是 S3（Vitis HLS 高层次综合）的起步热身。从 S1/S2 的手写 Verilog 转向 C++ HLS 时，核心思维变化在于：**同样的 C++ 代码不改算法，仅通过不同的优化指令（pragma / Tcl directive），就能综合出吞吐率相差数倍的完全不同的硬件电路**。

本目录已自包含全部三组对照实验，统一在 **FZ5D 器件（`xczu5ev-sfvc784-1-i`）、目标时钟 `4 ns`（250 MHz）** 下运行。三组实验分别聚焦 HLS 中最核心的三类硬件瓶颈：

1. **`01_pipelined_loop`（循环流水 `PIPELINE`）**：解决**单个循环内各次迭代串行排队**的问题，把相邻迭代重叠执行；
2. **`02_simple_fifos`（任务级流水 `DATAFLOW`）**：解决**多个函数模块依次等待、前一个全算完后一个才开工**的问题，通过浅 FIFO 让上下游同时运转；
3. **`03_array_partition`（数组切分 `ARRAY_PARTITION`）**：解决**计算单元已并行展开，但片上 BRAM 读口不够、每拍喂不饱数据**的存储带宽瓶颈。

## 关键术语说明

| 术语 | 全称 / 含义 | 本实验中的作用 |
|---|---|---|
| `csim` | C Simulation（C 仿真） | 用标准 C++ 编译器运行算法与 testbench，快速验证功能正确性，不生成硬件 |
| `csynth` | C Synthesis（C 综合） | 将 C++ 综合为 Verilog/VHDL RTL，生成 `*_csynth.rpt`（估算延迟、II、估计时钟周期与资源） |
| `cosim` | C/RTL Cosimulation（联合仿真） | 复用 C++ testbench 激励驱动 `xsim` 仿真生成的 RTL，校验等价性并测出真实周期数（`*_cosim.rpt`） |
| `Latency` | 端到端延迟 | 从 `ap_start` 拉高到 `ap_done` 拉高经历的时钟周期数 |
| `II` | Initiation Interval（启动间隔） | 相邻两次循环迭代（或相邻两次函数调用）之间相隔的周期数；`II = 1` 表示满速每拍启动一次 |
| `PIPELINE` | 循环流水线 | 使相邻循环迭代在时间上重叠执行，是提升单循环吞吐的首要手段 |
| `UNROLL` | 循环展开 | 复制多份硬件在同一拍内并行计算多次迭代；展开后会成倍增加对同一数组的并发访存需求 |
| `ARRAY_PARTITION` | 数组切分 | 将单块 BRAM 拆分为多个独立存储体（`cyclic` 交错、`block` 分块或 `complete` 寄存器化），倍增可用读写端口 |
| `DATAFLOW` | 函数级任务流水 | 在多个子函数间插入 FIFO 或 Ping-Pong 通道，使上游生产第 `k` 批数据时，下游同步消费第 `k - 1` 批数据 |

## 目录文件说明

> 前两组源码提取自 AMD/Xilinx `Vitis-HLS-Introductory-Examples`（`2023.1` tag，保留原 Apache-2.0 许可头），已适配为 FZ5D 器件与 `sol_base` / `sol_opt` 双方案对照；第 3 组为本仓自建的 `ARRAY_PARTITION` 对照骨架（因官方 `2023.1` tag 不含独立 `Array/` 目录）。

| 文件 / 目录 | 说明 | 修改要求 |
|---|---|---|
| `01_pipelined_loop/` | `PIPELINE` 对照实验（`loop_pipeline.{h,cpp}`、`loop_pipeline_test.cpp`、`result.golden.dat`、`run_hls.tcl`） | 补全 `run_hls.tcl` 中 `sol_opt` 的 `TODO` 指令，不得修改 testbench |
| `02_simple_fifos/` | `DATAFLOW` 对照实验（`diamond.{h,cpp}`、`diamond_test.cpp`、`result.golden.dat`、`run_hls.tcl`） | 补全 `run_hls.tcl` 中 `sol_opt` 的 `TODO` 指令，不得修改 testbench |
| `03_array_partition/` | `ARRAY_PARTITION` 对照实验（`array_partition.{h,cpp}`、`tb_array_partition.cpp`、`run_hls.tcl`） | 补全 `run_hls.tcl` 中 `sol_opt` 的 `TODO` 指令，不得修改 testbench |

## 三组实验分别在做什么（算法与硬件原理）

### 1. `01_pipelined_loop`：循环流水线（`PIPELINE`）

- **代码在算什么**：顶层函数 `loop_pipeline(din_t A[20])` 对输入数组 `A[0..19]` 做两层 `20 × 20` 嵌套循环，共执行 **400 次乘加** `acc += A[j] * i`（`acc` 为静态累加器），返回累加结果；测试程序会连续调用 `20` 次并与标准输出 `result.golden.dat` 比对。
- **基线（`sol_base`）为什么慢**：单次内环迭代需要经过“读 `A[j]` → 乘法 → 累加到 `acc`”共约 **5 拍**。关闭流水后，硬件必须等第 `0` 次迭代完整走完 5 拍，才开始第 `1` 次迭代（`400 × 5 ≈ 2041` 拍）。
- **加上 `PIPELINE` 后硬件怎么变**：把这 5 拍拆成 5 级流水线——第 `0` 次进入第 2 级时，第 `1` 次立刻进入第 1 级，每 1 拍都能启动新一次迭代（`II = 1`），400 次总耗时从 **~2041 拍** 骤降至 **~405 拍**（几乎不增加 DSP）：

```text
sol_base (No Pipeline, ~2041 cycles):
  iter 0: [Read][Mul][Add][...][...]
  iter 1:                          [Read][Mul][Add][...][...]   (等上一轮全结束)

sol_opt  (PIPELINE II=1, ~405 cycles):
  iter 0: [Read][Mul][Add][...][...]
  iter 1:       [Read][Mul][Add][...][...]                      (每 1 拍启动一轮)
  iter 2:             [Read][Mul][Add][...][...]
```

> **为何基线脚本加了 `config_compile -pipeline_loops 0`**：Vitis HLS 2023.1 默认会自动流水化小循环；关闭该默认项后，`sol_base` 才能真实呈现串行执行的 2041 拍基线。

### 2. `02_simple_fifos`：任务级数据流（`DATAFLOW`）

- **代码在算什么**：顶层函数 `diamond(vecIn[100], vecOut[100])` 由 4 个子函数构成一个**菱形处理流水线**（每个子函数内部循环均已流水 `II = 1`，处理 100 个字节）：
  - `funcA`：读取 `vecIn[i]`，计算 `t = vecIn[i] * 3`，同时写入中间数组 `c1[i]` 和 `c2[i]`；
  - `funcB`：读取 `c1[i]`，计算 `c3[i] = c1[i] + 25`；
  - `funcC`：读取 `c2[i]`，计算 `c4[i] = c2[i] * 2`；
  - `funcD`：汇合 `c3[i]` 与 `c4[i]`，计算 `vecOut[i] = c3[i] + c4[i] * 2`。
  - 测试程序 `diamond_test.cpp` 连续调用 `diamond` **3 次**，用于观察连续多帧的吞吐差异。
- **基线（`sol_base`）为什么慢**：未开 `DATAFLOW` 时，`c1`–`c4` 只是普通片上数组。必须等 `funcA` 全部算完 100 个元素，`funcB`/`funcC` 才能开始；等它们全算完 100 个元素，`funcD` 才能开始（串行三段 ≈ `311` 拍，3 帧总计 ≈ `917` 拍）。
- **加上 `DATAFLOW` + 浅 FIFO 后硬件怎么变**：`c1`–`c4` 从“存满 100 个的整块数组”变成 **4 条深度仅 2 的硬件 FIFO 传送带**。`funcA` 刚吐出第 0 个元素，`funcB` 和 `funcC` 立刻接住计算，算完立刻喂给 `funcD`，4 个子函数**同时并发执行**，且第 2 帧无需等第 1 帧全结束即可衔接启动（3 帧总耗时从 **~917 拍** 降至 **~405 拍**）：

```text
                         +--> [funcB: +25] --+
  vecIn --> [funcA: *3] -+                   +--> [funcD: c3 + c4*2] --> vecOut
                         +--> [funcC: *2 ] --+

sol_base (Serial, ~311 cycles/frame):
  [=== funcA (100) ===][=== funcB // funcC (100) ===][=== funcD (100) ===]

sol_opt  (DATAFLOW + FIFO depth=2, ~107 cycles/frame):
  [=== funcA (100) ===]
    [=== funcB // funcC (100) ===]
      [=== funcD (100) ===]
```

### 3. `03_array_partition`：数组切分与存储端口冲突（`ARRAY_PARTITION`）

- **代码在算什么**：顶层函数 `array_partition(in[64], out[64])` 模拟 AI 加速器常见的“先搬片上、再并行计算”两阶段模式：
  1. `LOAD` 循环（64 拍，`II = 1`）：把 64 个输入顺序载入片上缓冲数组 `buf[64]`；
  2. `COMPUTE` 循环（64 次迭代，设目标 `II = 1`）：内部 `TAP` 循环（`K = 8`）已加 `#pragma HLS UNROLL` **完全展开**，要求**同一拍内同时从 `buf` 读取 8 个连续元素** `buf[base + 0 .. base + 7]` 做加权累加并写入 `out[i]`。
- **基线（`sol_base`）为什么卡在 `II = 4`**：UltraScale+ 的 1 块双口 BRAM（`ram_2p`）每拍最多只能提供 **2 个读端口**。虽然算术电路已展开成 8 路并行，但存储器 1 拍只能喂出 2 个数，8 次读取被迫拆成 **4 拍分批完成（`8 ÷ 2 = 4`）**，导致 `COMPUTE` 实际 **`II = 4`**，总延迟约 **332 拍**（cosim 约 **328 拍**）。
- **加上 `ARRAY_PARTITION` 后硬件怎么变**：用 `cyclic factor = 4` 把 `buf[64]` 按 `index % 4` 交错拆成 **4 块独立双口 BRAM（共 `4 × 2 = 8` 个读端口）**。连续 8 个元素恰好每块落 2 个，**1 拍全部读齐**，`COMPUTE` 循环恢复 **`II = 1`**，总延迟降至 **~140 拍**（cosim 约 **136 拍**），代价是 `BRAM_18K` 从 `2` 增至 `8`。

```text
每次迭代需同拍读取连续 8 个元素: buf[0], buf[1], buf[2], buf[3], buf[4], buf[5], buf[6], buf[7]

1) 未分区 (1 块双口 BRAM, 2 读口):
   Bank 0 存 [0..63]  --> 8 次读全挤在 1 块 BRAM --> 8 / 2 = 4 拍 (II = 4)

2) cyclic factor=4 (4 块双口 BRAM, 共 8 读口):
   Bank 0: 0, 4,  8, ...  (本拍读 0, 4 -> 2 次 <= 2 读口)
   Bank 1: 1, 5,  9, ...  (本拍读 1, 5 -> 2 次 <= 2 读口)  --> 1 拍读齐 (II = 1)
   Bank 2: 2, 6, 10, ...  (本拍读 2, 6 -> 2 次 <= 2 读口)
   Bank 3: 3, 7, 11, ...  (本拍读 3, 7 -> 2 次 <= 2 读口)

3) block factor=4 (错误切分对照):
   Bank 0: 0..15          (本拍读 0..7 全挤在 Bank 0 -> 8 次读!) --> 仍为 II = 4
   Bank 1: 16..31         (本拍空闲)
```

> **为何基线脚本加了 `config_array_partition -throughput_driven off`**：Vitis HLS 2023.1 默认会自动尝试拆分瓶颈数组；关闭该项并绑定 `ram_2p` BRAM 后，`sol_base` 才会真实暴露 `II = 4` 的端口冲突。

## HLS 验证流程与报告阅读位置

每组目录的 `run_hls.tcl` 都会自动创建两个方案：`sol_base`（基线）与 `sol_opt`（优化版），依次运行 `csim_design → csynth_design → cosim_design`：

1. **顶层综合报告**：`proj_*/<sol>/syn/report/<top>_csynth.rpt`
   - *Timing*：核对 `Estimated` 时钟周期是否 `< 4.00 ns`；
   - *Latency*：查看整体 `Latency (cycles)` 与 `Interval (cycles)`；
   - *Utilization Estimates*：记录 `BRAM_18K`、`DSP`、`FF`、`LUT`。
2. **流水子循环报告**：`proj_*/<sol>/syn/report/*_Pipeline_*_csynth.rpt`（或汇总报告 `syn/report/csynth.rpt`）
   - Vitis HLS 2023.1 会把流水循环外提为独立子模块（例如 `array_partition_Pipeline_COMPUTE`），须在这里核对循环的 **`II achieved` 与 `II target`**。
3. **联合仿真报告**：`proj_*/<sol>/sim/report/<top>_cosim.rpt`
   - 确认 `Status` 为 **`Pass`**，记录 `Verilog` 行的实测 `Latency`、`Interval` 与 `Total Execution Time`。

## 实验步骤

本实验**不需要连接开发板**，建议在命令行直接执行各子目录的 `run_hls.tcl` 完成对照（环境配置参见 `../../setup/vivado.md`；Linux 宿主通过 `../../../setup/vivado-env.sh vitis_hls -f run_hls.tcl` 启动，Windows 可直接执行 `vitis_hls -f run_hls.tcl`）：

| 阶段 | 工作目录 | 是否需要 GUI | 说明 |
|---|---|---|---|
| **第一步** | `01_pipelined_loop/` | **不需要**（可选用 GUI 看 Schedule Viewer） | 对比无流水基线与 `PIPELINE` |
| **第二步** | `02_simple_fifos/` | **不需要**（可选） | 对比串行执行与 `DATAFLOW` + 浅 FIFO |
| **第三步** | `03_array_partition/` | **不需要**（可选） | 对比双口 BRAM 冲突与 `ARRAY_PARTITION` |

### 第一步：完成 `01_pipelined_loop/`（Loop Pipeline 对照）

1. 进入 `01_pipelined_loop/`，先按默认脚本运行一次 `run_hls.tcl`，查看 `sol_base` 报告确认无流水基线延迟约 **2041 拍**。
2. 编辑 `01_pipelined_loop/run_hls.tcl` 中 `sol_opt` 的 `TODO`，填入内环流水指令并重新运行：
   ```tcl
   set_directive_pipeline -II 1 loop_pipeline/LOOP_J
   ```
   核对报告：循环自动展平为 `LOOP_I_LOOP_J`（400 次迭代），`II = 1`，综合延迟与 cosim 延迟均降至约 **405 拍**（提速约 5×）。
3. （可选进阶）将 `sol_opt` 依次改为外环流水（`set_directive_pipeline -II 1 loop_pipeline/LOOP_I`）或顶层流水 + 全分区（同时对 `A` 做 `complete` 分区），观察吞吐与 `DSP`/`LUT` 资源的权衡。

### 第二步：完成 `02_simple_fifos/`（Dataflow 对照）

1. 进入 `02_simple_fifos/` 运行 `run_hls.tcl`，查看 `sol_base` 报告确认串行单次延迟约 **311 拍**、3 帧 cosim 总耗时约 **917 拍**。
2. 编辑 `02_simple_fifos/run_hls.tcl` 中 `sol_opt` 的 `TODO`，开启 `DATAFLOW` 并指定深度为 2 的浅 FIFO 通道：
   ```tcl
   set_directive_dataflow diamond
   config_dataflow -default_channel fifo -fifo_depth 2
   ```
3. 重新运行并对比报告：单次综合延迟降至约 **107 拍**（`Interval` 约 `104`），3 帧连续 cosim 总耗时降至约 **405 拍**（提速约 2.3×），同时记录浅 FIFO 与数据流控制带来的 `FF`/`LUT` 变化。

### 第三步：完成 `03_array_partition/`（Array Partition 对照）

1. 进入 `03_array_partition/` 运行 `run_hls.tcl`，查看 `sol_base` 报告：
   - 打开 `proj_array_partition/sol_base/syn/report/array_partition_Pipeline_COMPUTE_csynth.rpt`，确认 `COMPUTE` 循环 **`II achieved = 4`**；
   - 顶层综合延迟约 **332 拍**（cosim 约 **328 拍**），`BRAM_18K = 2`。
2. 编辑 `03_array_partition/run_hls.tcl` 中 `sol_opt` 的 `TODO`，对 `buf` 添加 4 路交错切分指令：
   ```tcl
   set_directive_array_partition -type cyclic -factor 4 -dim 1 array_partition buf
   ```
3. 重新运行并对比报告：`COMPUTE` 循环 **`II` 降至 `1`**，顶层综合延迟降至约 **140 拍**（cosim 约 **136 拍**，提速约 2.4×），`BRAM_18K` 由 `2` 增至 `8`。
4. **对照验证（建议完成）**：将 `-type cyclic` 临时改为 **`-type block`** 重跑一遍，核实 `COMPUTE` 的 `II` 依然停留在 `4`，再恢复为 `cyclic`。

### 第四步：整理三组对照记录

将实测数据填入下表完成复盘：

| 实验 | 方案 | 顶层 csynth Latency | 关键循环 II | cosim Latency / Total | Estimated Clk (ns) | BRAM_18K | DSP | FF | LUT |
|---|---|---:|---:|---|---:|---:|---:|---:|---:|
| `01_pipelined_loop` | `sol_base` | | | | | | | | |
| `01_pipelined_loop` | `sol_opt` | | | | | | | | |
| `02_simple_fifos` | `sol_base` | | | | | | | | |
| `02_simple_fifos` | `sol_opt` | | | | | | | | |
| `03_array_partition` | `sol_base` | | | | | | | | |
| `03_array_partition` | `sol_opt` | | | | | | | | |

## 验收标准

- 三组实验的 `sol_base` 与 `sol_opt` 均在 `xczu5ev-sfvc784-1-i`、`4 ns` 条件下通过 `csim`、`csynth` 与 `cosim`（`cosim` 状态为 `Pass`，估计时钟 `< 4 ns`）。
- 完成三组对照数据记录，能清晰说明 `PIPELINE`、`DATAFLOW` 与 `ARRAY_PARTITION` 各自解除的硬件瓶颈及资源代价（特别是 `cyclic` 与 `block` 分区的差异）。

## 常见问题与注意事项

- **顶层报告里找不到循环 II**：Vitis HLS 2023.1 会把流水化循环外提为 `*_Pipeline_<LOOP>` 子模块，需查看 `syn/report/*_Pipeline_*_csynth.rpt` 或汇总报告 `syn/report/csynth.rpt` 中的 `II achieved` 列。
- **`02_simple_fifos` 的 `cosim` 延迟（~137 拍）略高于 `csynth` 估算（~107 拍）**：`csynth` 按无阻塞理想模型静态估算；深度为 2 的浅 FIFO 在真实 RTL 仿真中存在分支启动与汇合反压对齐，真实周期数应以 `cosim` 报告为准。
- **Linux 下运行 `vitis_hls` 报库或区域设置异常**：先确保已按 `../../setup/vivado.md` 加载工具环境，并通过 `../../../setup/vivado-env.sh vitis_hls -f run_hls.tcl` 调用。
