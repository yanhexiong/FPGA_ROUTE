# S2-04 AXI4-Stream 帧缓冲与 Simple AXI DMA 回环

## 实验目标

S2-03 打通了 PS（ARM）经 HPM0 读写少量寄存器的**控制面**。在 AI 加速器等高吞吐场景中，特征图、权重与输出张量无法逐字由 CPU 搬运，必须经 **HP（High Performance）口 + AXI DMA** 在 PS DDR4 与 PL 之间以数据流方式批量传输。

本实验围绕 **AXI4-Stream** 流式总线与 **Simple AXI DMA** 打通系统**数据面**，分三个阶段推进：

1. **RTL 实现与仿真**：实现参数化 AXI4-Stream 帧缓冲同步 FIFO（`axis_frame_fifo`），完整支持 `TDATA`、`TKEEP`、`TLAST`、首字直通（FWFT）、双向反压以及任意正整数深度（含 `DEPTH = 1` 与非 2 的幂）；
2. **FZ5D 板级硬件搭建**：在 Vivado 2023.1 中配置 `S_AXI_HP0_FPD`（128 位）、`AXI DMA`（Direct Register / Simple 模式）与 AXI4-Stream 回环通路，验证低 2 GiB 地址窗与时序收敛；
3. **裸机回环验证**：在 Vitis 中补全裸机 C 程序，完成 3 轮 4 KiB DMA 回环测试，掌握“先配接收通道（S2MM）、后配发送通道（MM2S）”的启动顺序以及非一致性端口下的 Cache Flush / Invalidate 维护流程。

## 关键术语说明

| 术语 | 全称 | 含义与本实验作用 |
|---|---|---|
| `AXI4-MM` | AXI4 Memory-Mapped | **内存映射总线**（带物理地址与突发传输）。本实验中 PS `HP0` 口与 `AXI DMA` 之间使用 AXI4-MM 读写 DDR4 |
| `AXI4-Stream` (`AXIS`) | AXI4-Stream | **无地址流式总线**（点对点单向数据流）。本实验中 `AXI DMA` 与 PL 流模块（`axis_frame_fifo`）之间使用 AXI4-Stream |
| `MM2S` | Memory-Mapped to Stream | **内存 → 流（DMA 发送通道）**。DMA 按地址从 DDR4 读出 `tx`，撕掉地址后以 AXI4-Stream 逐拍发给 PL |
| `S2MM` | Stream to Memory-Mapped | **流 → 内存（DMA 接收通道）**。DMA 接收 PL 返回的 AXI4-Stream（至 `TLAST = 1`），按地址写回 DDR4 的 `rx` |
| `FWFT` | First-Word Fall-Through | **首字直通**。FIFO 非空时，队头数据无需额外读请求周期，直接出现在输出端口供下游当拍取走 |
| `Simple / Direct Register` | 直接寄存器模式 | 与链表模式（`SG`, Scatter-Gather）相对：CPU 直接写寄存器下发单笔起始地址与长度即可启动 DMA |
| `DRE` | Data Realignment Engine | AXI DMA 可选的字节重对齐引擎（用于非对齐地址传输）；本实验缓冲区按 4 KiB 对齐，关闭 DRE 即可 |

## 目录文件说明

| 文件 | 说明 | 修改要求 |
|---|---|---|
| `axis_frame_fifo.v` | 参数化 AXI4-Stream 帧缓冲 FIFO 骨架（已给定参数与端口声明） | 实验者补全 |
| `tb_axis.sv` | 自动验收 testbench（覆盖 72 帧、468 拍、54 次部分 `TKEEP`、双向反压与复位清空） | 不得修改 |
| `main.c` | FZ5D 4 KiB Simple AXI DMA 回环裸机 C 骨架（含 `TODO 1`–`TODO 5`） | 第三步补全 |
| `Makefile` | `make` 依次验证 `DEPTH = 1, 7, 8`，`make wave` 打开波形 | 不得修改 |

## AXI4-Stream 协议与数据流

### 1. 与 AXI4-Lite 的区别及接口方向

与面向地址映射的 AXI4-Lite（5 个通道，带地址与响应）不同，**AXI4-Stream 是一种单向、点对点、无地址的流式传输协议**：

- **无地址通道与响应通道**：数据像流水线一样从上游 **Master（发送端，`M_AXIS`）** 连续流向下游 **Slave（接收端，`S_AXIS`）**；
- **一进一出构成流处理模块**：本实验的 `axis_frame_fifo` 位于上下游之间，同时具有一组从端口（接收上游写入）与一组主端口（向下游输出）：

```text
+-----------------+   s_axis_*   +----------------------------+   m_axis_*   +------------------+
| Upstream Master | -----------> | axis_frame_fifo [YOUR RTL] | -----------> | Downstream Slave |
+-----------------+   (Input)    +----------------------------+   (Output)   +------------------+
```

### 2. 核心信号与帧传输流程

AXI4-Stream 的每一次单拍传输称为一拍（**Beat**），若干连续的拍组成一帧/一个数据包（**Frame / Packet**）：

1. **双向握手（`TVALID` / `TREADY`）**
   - `TVALID` 由发送端驱动，表示当前拍的数据与边带信号有效；
   - `TREADY` 由接收端驱动，表示当前拍可以接收数据；
   - 在 `aclk` 上升沿，**当且仅当 `TVALID == 1 && TREADY == 1` 同时成立时，该拍数据完成一次有效传输**（在 FIFO 中对应一次入队 `push` 或出队 `pop`）。

2. **帧边界标记（`TLAST`）**
   - 一帧的前 `N - 1` 拍 `TLAST = 0`，最后一拍拉高 `TLAST = 1`；
   - 支持**单拍帧**（仅 1 拍数据，该拍即 `TLAST = 1`）与**背靠背连续帧**（上一帧 `TLAST = 1` 握手后的紧接着下一拍即可发送新帧的第 0 拍，无需插入空闲周期）；
   - 对 AXI DMA 的接收通道（S2MM）而言，`TLAST = 1` 是结束当前一次 DMA 接收、更新实际接收字节数并置位 `Idle` 状态的关键标志。

3. **字节有效掩码（`TKEEP`）**
   - 小端排列，位宽为 `DATA_BYTES`（每 1 bit 对应 `TDATA` 中的 1 个字节：`TKEEP[i]` 控制 `TDATA[8*i +: 8]`）；
   - `TKEEP[i] == 1` 表示该字节为有效数据字节，`0` 表示填充/无效字节（通常出现在总字节数非总线宽度整数倍的帧末拍）。
   - **示例**：在 32 位总线（`DATA_BYTES = 4`）上传输一帧 **10 字节** 的数据，共需 3 拍：
     - 第 0 拍（字节 0–3）：`TKEEP = 4'b1111`，`TLAST = 0`；
     - 第 1 拍（字节 4–7）：`TKEEP = 4'b1111`，`TLAST = 0`；
     - 第 2 拍（字节 8–9）：`TKEEP = 4'b0011`（仅低 2 字节有效），`TLAST = 1`。
   - **绑定约束**：`TKEEP`、`TLAST` 与 `TDATA` 属于同一拍载荷，在 FIFO 内部必须打包为同一个存储字 `{tlast, tkeep, tdata}` 一同写入、存储与读出，不得错拍。

4. **反压（Backpressure）与输出保持规则**
   - **发送端保持铁律**：一旦发送端拉高 `TVALID = 1`，若接收端尚未就绪（`TREADY == 0`，即处于反压状态），发送端**不得撤回 `TVALID`，也不得修改 `TDATA`、`TKEEP`、`TLAST`**，必须保持完全稳定，直至某一拍上升沿 `TVALID && TREADY` 握手成立后才允许切换至下一拍或拉低 `TVALID`。
   - **防死锁依赖约束**：发送端不得等待 `TREADY == 1` 才拉高 `TVALID`（`TVALID` 不可组合依赖 `TREADY`）。在本 FIFO 中，`m_axis_tvalid` 仅取决于复位与非空状态，`s_axis_tready` 仅取决于复位与非满状态，两侧握手互不形成组合逻辑环路。

### 3. `axis_frame_fifo` 的内部工作机制（FWFT + 任意深度）

本模块采用**首字直通（FWFT, First-Word Fall-Through）**同步环形 FIFO 结构：

- **什么是 FWFT**：只要 FIFO 非空（`used > 0`），`m_axis_tvalid` 即为 `1`，队头数据 `mem[rptr]` 通过组合逻辑直接呈现在 `m_axis_{tlast, tkeep, tdata}` 上。下游拉高 `m_axis_tready` 的当拍上升沿即可取走队头，无需额外的读请求延迟。若下游拉低 `m_axis_tready`，`rptr` 不递增，输出端自然保持原值不变，天然满足 AXI4-Stream 反压保持规则。
- **单拍内读写并发的 4 种情况**：记 `push = s_axis_tvalid && s_axis_tready`，`pop = m_axis_tvalid && m_axis_tready`：

| `push` | `pop` | 存储器与指针动作 | 占用计数 `used` |
|---:|---:|---|---|
| `0` | `0` | 无写入，`wptr`、`rptr` 保持 | 保持不变 |
| `1` | `0` | `mem[wptr] <= {s_axis_tlast, s_axis_tkeep, s_axis_tdata}`；`wptr` 步进 | `used + 1` |
| `0` | `1` | `rptr` 步进（队头已被下游取走） | `used - 1` |
| `1` | `1` | `mem[wptr] <= {...}`；`wptr` 与 `rptr` 均步进（同拍既入又出） | **保持不变** |

> **满状态时的 `s_axis_tready`**：按本实验规格，`s_axis_tready = aresetn && (used < DEPTH)`。当 `used == DEPTH` 时 `s_axis_tready = 0`，即使同拍下游 `pop = 1` 也不允许同拍 `push`——这样可避免在 `m_axis_tready` 到 `s_axis_tready` 之间引入组合逻辑路径，保证良好的时序与模块解耦。

- **支持 `DEPTH = 1` 与非 2 的幂深度（如 `DEPTH = 7`）**：
  - 指针位宽：`localparam PTR_W = (DEPTH > 1) ? $clog2(DEPTH) : 1;`（若直接写 `$clog2(DEPTH)`，当 `DEPTH = 1` 时结果为 `0`，会导致 `[-1:0]` 位宽非法）；
  - 计数位宽：`localparam CNT_W = $clog2(DEPTH + 1);`（`used` 取值范围为 `0 .. DEPTH`，例如 `DEPTH = 1` 需 1 位表示 `0/1`，`DEPTH = 8` 需 4 位表示 `0..8`）；
  - 指针回绕：不得依赖二进制加法自然溢出，须显式回绕：`(ptr == DEPTH - 1) ? {PTR_W{1'b0}} : (ptr + 1'b1)`（当 `DEPTH = 1` 时指针恒为 `0`）。

## 模块硬件规格（`axis_frame_fifo`）

### 1. 参数定义

| 参数 | 默认值 | 说明 |
|---|---:|---|
| `DATA_BYTES` | `4` | 每拍字节数；`TDATA` 位宽为 `8 * DATA_BYTES`，`TKEEP` 位宽为 `DATA_BYTES`；单字存储位宽为 `9 * DATA_BYTES + 1` |
| `DEPTH` | `8` | 缓冲深度（拍数），须支持 `1` 及任意非 2 的幂正整数（`make` 依次测试 `1`、`7`、`8`） |

### 2. 端口说明

> **实现提示**：骨架代码中，5 个输出端口（`s_axis_tready`、`m_axis_tdata`、`m_axis_tkeep`、`m_axis_tlast`、`m_axis_tvalid`）均声明为 **`output wire`**，不能在 `always @(posedge aclk)` 块中直接对其使用 `<=` 赋值；应在时序块中维护内部存储阵列 `mem`、指针 `wptr`/`rptr` 与计数 `used`，再用组合 `assign` 驱动输出端口。

#### 时钟与复位

| 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|
| `aclk` | `input` | 1 | 全局同步时钟，上升沿有效 |
| `aresetn` | `input` | 1 | **低电平有效同步复位**（`0` 复位，`1` 正常工作）。复位期间 `s_axis_tready` 与 `m_axis_tvalid` 必须均为 `0`，并清零 `wptr`、`rptr` 与 `used`（清空所有滞留帧） |

#### 输入流从接口（`S_AXIS`，接收上游写入）

| 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|
| `s_axis_tdata` | `input` | `8 * DATA_BYTES` | 输入数据载荷 |
| `s_axis_tkeep` | `input` | `DATA_BYTES` | 输入字节有效掩码，与 `s_axis_tdata` 同拍有效 |
| `s_axis_tlast` | `input` | 1 | 输入帧结束标志，`1` 表示当前拍为本帧最后一拍 |
| `s_axis_tvalid` | `input` | 1 | 上游有效信号，`1` 表示当前输入拍有效 |
| `s_axis_tready` | `output wire` | 1 | 本模块就绪信号：`aresetn && (used < DEPTH)`；复位中或满时为 `0` |

#### 输出流主接口（`M_AXIS`，向下游发送）

| 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|
| `m_axis_tdata` | `output wire` | `8 * DATA_BYTES` | 队头数据载荷，取自 `mem[rptr]` 对应位段 |
| `m_axis_tkeep` | `output wire` | `DATA_BYTES` | 队头字节有效掩码，取自 `mem[rptr]` 对应位段 |
| `m_axis_tlast` | `output wire` | 1 | 队头帧结束标志，取自 `mem[rptr]` 最高位 |
| `m_axis_tvalid` | `output wire` | 1 | 本模块输出有效信号：`aresetn && (used != 0)`；非空时为 `1`，反压期间保持不变 |
| `m_axis_tready` | `input` | 1 | 下游就绪信号，`1` 时在时钟上升沿取走当前队头 |

## Simple AXI DMA 端到端数据流与板级机制

在 Xilinx AXI DMA 中，两个独立数据通道的缩写按数据流向命名：

- **`MM2S`（Memory-Mapped to Stream，内存 → 流）**：DMA **发送通道**，按物理地址从 DDR4 读取数据，转换为 AXI4-Stream 流送给 PL；
- **`S2MM`（Stream to Memory-Mapped，流 → 内存）**：DMA **接收通道**，接收 PL 送回的 AXI4-Stream 流（直至 `TLAST = 1`），按物理地址写回 DDR4。

在 FZ5D 板级回环中，AXI4-Lite（控制面）、AXI4-MM（内存面）与 AXI4-Stream（流数据面）的完整连接与实现分工如下：

```text
+-----------------------------------+
|  PS: ARM + DDR4       [Hardware]  |  <- 第三步自写软件：main.c
+-----------------------------------+     (配置 DMA、维护 Cache、比对 tx/rx)
        |                   ^
        | HPM0 (AXI4-Lite)  | HP0 (AXI4-MM 128b, 双向)
        | [Control Plane]   | [Memory Plane] 读 tx / 写 rx
        v                   v
+-----------------------------------+
|  AXI DMA (Simple)    [Xilinx IP]  |  <- 第二步在 Vivado 中直接例化配置
+-----------------------------------+
        |                   ^
        | M_AXIS_MM2S       | S_AXIS_S2MM
        | (Mem -> Stream)   | (Stream -> Mem)
        v                   |
+-----------------------------------+
|  axis_frame_fifo     [YOUR RTL]   |  <- 第一步自写硬件：axis_frame_fifo.v
+-----------------------------------+     (s_axis_* 入队 -> m_axis_* 出队)
```

| 图中模块 | 来源 | 本实验分工 |
|---|---|---|
| `PS: ARM + DDR4` | 芯片硬核（Zynq MPSoC IP） | **第三步写软件 `main.c`**：在 ARM 上配置 DMA、维护 Cache 并校验结果 |
| `AXI DMA` / `SmartConnect` | Xilinx 官方现成 IP | **无需手写 RTL**：第二步在 Vivado Block Design 中配置并连线 |
| `axis_frame_fifo` | **实验者自写 RTL** | **第一步写硬件 `axis_frame_fifo.v`** 并仿真验收；第二步上板可直接接入回环（亦可用官方 `AXI4-Stream Data FIFO` IP 做对照验证） |

> **为什么 `AXI DMA` 夹在 PS 和 `axis_frame_fifo` 之间，且三者可以同时工作？**
> - **协议桥接**：PS `HP0` 口只支持带物理地址的 AXI4-MM 内存读写，不支持无地址的 AXI4-Stream；`AXI DMA` 负责在两者间做地址与数据流的转换，使 PL 端的 `axis_frame_fifo`（以及后续的 AI 算子）只需关注逐拍流式处理。
> - **三引擎并行流水**：`AXI DMA` 内部包含相互独立的 `MM2S` 读引擎与 `S2MM` 写引擎。本实验单笔搬运 **4096 字节（64 位流共 512 拍）**，而 FIFO 深度可远小于 512 拍（例如 8 拍）——原因正是传输期间 `MM2S` 读内存发拍、`axis_frame_fifo` 同拍收发缓冲、`S2MM` 收拍写内存**三者在同一时钟下全程并行运转**，而非等前一段全部传完再交给下一段。

### 一次完整的 4 KiB 回环执行时序

1. **准备缓冲区与刷出 Cache（`Xil_DCacheFlushRange`）**：CPU 在内存中填入测试数据 `tx[0..1023]` 并将 `rx` 初始化为 `~tx[i]`。由于 `HP0` 是**非 Cache 一致性端口（Non-Coherent）**，DMA 直接读写 DDR4 而不感知 Cortex-A53 的 L1/L2 Cache，必须先将 `tx`（及 `rx`）的脏缓存行刷回 DDR4。
2. **先启动 S2MM（接收通道）**：CPU 经 AXI4-Lite 向 DMA S2MM 写入目标物理地址 `rx` 与最大接收长度 `4096`。S2MM 立即进入就绪态并拉高 `S_AXIS_S2MM` 的 `TREADY`，等待数据流入。
3. **后启动 MM2S（发送通道）**：CPU 经 AXI4-Lite 向 DMA MM2S 写入源物理地址 `tx` 与发送长度 `4096`。MM2S 经 `HP0` 从 DDR4 突发读取 `tx`，按拍转换为 AXI4-Stream（64 位即 8 字节/拍，共 512 拍）从 `M_AXIS_MM2S` 发出，并在第 512 拍自动拉高 `TLAST = 1`。
4. **流式回环与接收终止**：数据流经 FIFO 进入 `S_AXIS_S2MM`；S2MM 经 `HP0` 将收到的拍写回 DDR4 的 `rx` 区域，捕获到 `TLAST = 1` 后结束本次传输，把实际接收字节数写回 `S2MM_LENGTH` 寄存器，并置位 `Idle` 状态位。
5. **等待完成与失效 Cache（`Xil_DCacheInvalidateRange`）**：CPU 轮询 MM2S 与 S2MM 均进入 `Idle` 且无错误位，校验 `S2MM_LENGTH == 4096`，然后**作废 `rx` 对应的旧 Cache 行**，强制 CPU 从 DDR4 重新读取回环数据并与 `tx` 逐字比对。

### 板级设计 4 个关键约束

1. **为什么必须先启动 S2MM 再启动 MM2S**：若先启动 MM2S 发流而 S2MM 尚未就绪，流经 FIFO 填满后通路会被反压阻塞；若数据量超过 FIFO 容量或存在异常帧边界，链路可能提前卡死。先让 S2MM 处于接收就绪态再触发 MM2S，可确保第一拍即顺畅流通。
2. **4 KiB 对齐与突发边界**：AXI 协议禁止单次突发跨越 4 KiB 地址边界。将 `tx`/`rx` 声明为 `__attribute__((aligned(4096)))` 且单次搬运恰好 `4096` 字节，确保整笔传输完整落在同一 4 KiB 页内。
3. **低 2 GiB 地址窗（`HP0_DDR_LOW`）**：FZ5D 配备 8 GiB PS DDR4，低 2 GiB 位于 `0x0000_0000`–`0x7FFF_FFFF`，其余 6 GiB 位于 32 位以上高地址。本实验 AXI DMA 配置为 32 位寻址，主端口仅映射至 `HP0_DDR_LOW`，因此 `tx` 与 `rx` 的地址必须 `< 0x8000_0000`。
4. **为什么既要 Flush 又要 Invalidate**：发送前不 Flush，`tx` 新数据停留在 Cache 中，DMA 从 DDR4 读到的是旧内存内容；接收后不 Invalidate，CPU 读 `rx` 会直接命中之前初始化 `~tx[i]` 时残留的旧 Cache 行，看不到 DMA 写入 DDR4 的回环结果。

## 实验步骤

建议按“**先纯 Verilog 仿真验证 FIFO，再建 Vivado 硬件工程，最后在 Vitis 上板跑 DMA**”的顺序推进：

| 阶段 | 工具与环境 | 是否需要 Vivado GUI | 说明 |
|---|---|---|---|
| **第一步** | 编辑器 + `make` / `make wave` | **不需要**（无需接板） | 3 组深度全部输出 `PASS` 前不要进入 Vivado |
| **第二步** | Vivado 2023.1 | **可选** | 可用 Tcl 批处理（配合 `../../setup/vivado-env.sh`）或 GUI 搭建 BD |
| **第三步** | Vitis 2023.1 / `xsct` + FZ5D 开发板 | **不需要** | 编写 `main.c`、下载运行并观察串口输出 |

### 第一步：实现 `axis_frame_fifo.v` 并通过仿真

1. 依据上方规格与端口表，补全 `axis_frame_fifo.v`：
   - 打包存储 `{s_axis_tlast, s_axis_tkeep, s_axis_tdata}`，宽度 `9 * DATA_BYTES + 1`；
   - 正确处理 `DEPTH = 1` 与非 2 的幂深度的指针位宽、计数位宽与回绕逻辑；
   - 使用组合 `assign` 驱动 `s_axis_tready` 与 `m_axis_*`，确保复位期间 `s_axis_tready = 0`、`m_axis_tvalid = 0`。
2. 运行 `make`，脚本将依次以 `DEPTH = 1, 7, 8` 编译并运行 `tb_axis.sv`，三组均须无警告编译并输出：
   `PASS AXIS depth=... beats=468 frames=72 partial=54 stalls=... consecutive_frames=...`
3. 若仿真失败或希望加深理解，运行 `make wave` 查看 `DEPTH = 8` 波形，重点检查：
   - `m_axis_tvalid == 1 && m_axis_tready == 0` 反压期间，`m_axis_tdata`、`m_axis_tkeep`、`m_axis_tlast` 是否纹丝不动；
   - 满状态（`used == DEPTH`）时 `s_axis_tready` 是否拉低；
   - 尾部复位测试时，滞留拍在 `aresetn = 0` 后是否被彻底清空。

### 第二步：搭建 FZ5D Simple DMA 回环工程

根据起点模板不同，提供两条路径：

#### 路径 A：基于 `fz5_template`（`fz5_system.bd`）增量改造（推荐）

`fz5_template` 已预先搭建好以下模块与连线，**均无需重建**：
- `ps`（已启用 32 位 `M_AXI_HPM0_FPD`、128 位 `S_AXI_HP0_FPD`、`pl_clk0 = 100 MHz`）与 `reset`（`proc_sys_reset`）；
- `control_interconnect`（已将 `ps/M_AXI_HPM0_FPD` 连至 `dma/S_AXI_LITE`，基地址 `0xA002_0000`；原有的 `gpio`/`bram_ctrl` 保留不影响）；
- `ddr_interconnect`（已将 `dma/M_AXI_MM2S`、`dma/M_AXI_S2MM` 汇入 `ps/S_AXI_HP0_FPD`）；
- `dma`（已设为 Simple 模式、`Enable Scatter Gather Engine` 关闭、MM2S/S2MM 存储器与流位宽均为 64 位、Buffer Length 为 23 位、DRE 关闭）；
- `stream_fifo`（已用官方 `AXI4-Stream Data FIFO` 接通回环）。

基于此模板，只需按以下 4 步微调并替换为自写模块：

1. **调整 `dma` 地址位宽为 32 位并清理 Address Editor 冲突段**
   - **操作**：双击画布中的 `dma`，将 *Address Width* 由模板默认的 `40` 改为 `32`（其余参数保持不变）→ 点 OK；
   - **操作**：切到 **Address Editor**，分别展开 `/dma/Data_MM2S` 与 `/dma/Data_S2MM`：
     - 将标红的 `/ps/SAXIGP2/HP0_DDR_HIGH`（32G 高地址段）右键选择 **Exclude Segment**；
     - 确认两者均已分配 `/ps/SAXIGP2/HP0_DDR_LOW`（Offset `0x0000_0000`，Range `2G`）；
     - 确认 `/ps/Data` 下的 `/dma/S_AXI_LITE/Reg` 仍保留有效地址（默认 `0xA002_0000`）。
   - **原因**：模板原本用 40 位寻址同时映射了低 2 GiB 与高 6 GiB；改为 32 位后 DMA 寻址上限变为 4 GiB，若保留 32G 的 `HP0_DDR_HIGH` 会触发 `[BD 41-1740]` 错误。排除高地址段可在硬件层面保证 DMA 仅访问低 2 GiB，与第三步 `main.c` 校验一致。

2. **将官方 `stream_fifo` 替换为自写的 `axis_frame_fifo.v`**（若仅需先验证 DMA 驱动，可跳过此步直接用模板自带的 `stream_fifo`）
   - **加入源码**：在 Vivado 左侧 Sources 窗口点击 **`+`** → *Add or create design sources* → 选中已通过仿真的 `axis_frame_fifo.v` → Finish；
   - **删除旧 FIFO**：在 `fz5_system.bd` 画布中选中 `stream_fifo` 按 `Delete` 删除（不要删除 `dma` 或 `ddr_interconnect`）；
   - **添加自写模块**：在 BD 画布空白处右键 → **Add Module...** → 选中 `axis_frame_fifo` → OK，生成实例 `axis_frame_fifo_0`；
   - **修改位宽参数**：双击 `axis_frame_fifo_0`，将 `DATA_BYTES` 从默认值 `4` 改为 **`8`**（`DEPTH` 保持 `8` 或 `16` 均可）→ OK。
     - *原因*：`dma` 的流接口位宽为 64 位（8 字节），必须与 `DATA_BYTES = 8` 匹配；因三引擎并行流水，8 拍深度即可承接 4096 字节（512 拍）连续传输。
   - **连接 4 根线**：
     - `dma / M_AXIS_MM2S` ──▶ `axis_frame_fifo_0 / s_axis`（DMA 发流 → FIFO 入队）；
     - `axis_frame_fifo_0 / m_axis` ──▶ `dma / S_AXIS_S2MM`（FIFO 出队 → DMA 收流）；
     - `ps / pl_clk0` ──▶ `axis_frame_fifo_0 / aclk`（100 MHz 同步时钟）；
     - `reset / peripheral_aresetn` ──▶ `axis_frame_fifo_0 / aresetn`（低电平有效同步复位）。

3. **验证 Block Design**
   - 按 **`F6`（Validate Design）**，确认弹出 `Validation successful` 且无红错。

4. **生成比特流并导出 XSA**
   - 点击 Flow Navigator 左侧 **Generate Bitstream**（未改动顶层外部端口，无需重建 HDL Wrapper；弹窗提示重新综合/实现时点 Yes）；
   - 构建完成后在底部 **Design Runs** 确认 `impl_1` 满足 **`WNS ≥ 0` 且 `WHS ≥ 0`**；
   - 菜单栏 **File → Export → Export Hardware...** → 选择 **Fixed** → **勾选 `Include bitstream`** → 导出 `.xsa`。
   - *原因*：`.xsa` 打包了最新的外设地址表、PS DDR4 初始化参数及刚生成的 `.bit`，Vitis 将据此生成 `xparameters.h` 与 `XAxiDma` 驱动配置。

#### 路径 B：从最小 S2-01 模板（无 DMA）从零连线

1. 修改 Zynq UltraScale+ MPSoC 配置：保留 `M_AXI_HPM0_FPD`（32 位），启用 **`S_AXI_HP0_FPD`**（128 位），并将 `pl_clk0` 接入 `maxihpm0_fpd_aclk` 与 `saxihp0_fpd_aclk`。
2. 添加 **AXI DMA** IP（`axi_dma`）：取消勾选 *Enable Scatter Gather Engine*，*Width of Buffer Length Register* ≥ 14，*Address Width* = `32`，启用 MM2S 与 S2MM（Memory Map 与 Stream 宽度均为 `64` 位，取消勾选 DRE）。
3. 将 `M_AXIS_MM2S` 经 `axis_frame_fifo`（`DATA_BYTES = 8`）或官方 `AXI4-Stream Data FIFO`（开启 `TKEEP` 与 `TLAST`）接回 `S_AXIS_S2MM`。
4. 控制面经 SmartConnect 连接 `ps/M_AXI_HPM0_FPD` → `axi_dma/S_AXI_LITE`；内存面经 SmartConnect 将 `axi_dma/M_AXI_MM2S` 与 `M_AXI_S2MM` 汇入 `ps/S_AXI_HP0_FPD`；在 Address Editor 中排除 `HP0_DDR_HIGH`、确认两者均映射至 `HP0_DDR_LOW`（`0x0000_0000`, `2G`）。
5. 按 `F6` 验证通过后生成 Wrapper、比特流（确认 `WNS ≥ 0 && WHS ≥ 0`），导出包含 bitstream 的 XSA。

### 第三步：FZ5D 裸机回环测试

1. 在 Vitis 2023.1 中基于 S2-04 导出的 XSA 创建 Platform 与应用工程，补全 `main.c` 中的 `TODO 1`–`TODO 5` 并替换主源文件：
   - `TODO 1`：初始化 `XAxiDma` 驱动，确认 `!XAxiDma_HasSg(&dma)`，并关闭 MM2S/S2MM 中断（采用轮询模式）；
   - `TODO 2`：校验 `tx` 与 `rx` 地址均按 4096 字节对齐，且末尾地址位于低 2 GiB（`< 0x80000000`）之内；
   - `TODO 3`：调用 `Xil_DCacheFlushRange` 刷新 `tx` 与 `rx` 对应缓存行；
   - `TODO 4`：按**先 `XAXIDMA_DEVICE_TO_DMA`（S2MM）、后 `XAXIDMA_DMA_TO_DEVICE`（MM2S）**顺序调用 `XAxiDma_SimpleTransfer`，调用 `wait_done()` 等待完成，并读取 `S2MM_LENGTH` 校验实际接收字节数等于 `BYTES`；
   - `TODO 5`：调用 `Xil_DCacheInvalidateRange((UINTPTR)rx, BYTES)` 作废旧缓存后，逐字比对 `rx[i] == tx[i]`。
2. 下载比特流与 ELF 到 FZ5D（SW1 全 ON，JTAG 启动模式），确认串口输出：`PASS FZ5D AXI DMA 3 x 4096 bytes`。
3. **对照实验（加深理解）**：
   - 临时注释 `Xil_DCacheInvalidateRange` 或 `Xil_DCacheFlushRange`，观察串口校验失败的现象（例如 `rx[i]` 读回仍是 `~tx[i]`）；
   - 恢复正确代码并重新确认输出 `PASS`。

## 验收标准

- `make` 中 `DEPTH = 1, 7, 8` 三组全部输出 `PASS AXIS ...`，且 `iverilog -Wall` 无警告。
- Simple DMA 回环工程时序满足 `WNS ≥ 0 && WHS ≥ 0`，且 Address Editor 中两个 DMA 主口均映射至 `HP0_DDR_LOW`。
- FZ5D 串口输出 `PASS FZ5D AXI DMA 3 x 4096 bytes`，能清晰解释 AXI4-Stream 握手与反压保持、S2MM 先于 MM2S 启动及 Cache Flush/Invalidate 的原因。

## 常见问题与注意事项

- **在 `always` 块中直接给 `output wire` 赋值**：骨架中 `s_axis_tready` 与 `m_axis_*` 均为 `output wire`，须由组合 `assign` 驱动；内部仅寄存 `mem`、`wptr`、`rptr` 与 `used`。
- **忘记处理 `DEPTH = 1` 或非 2 的幂回绕**：直接写 `[$clog2(DEPTH)-1:0]` 会在 `DEPTH = 1` 时编译失败；直接用 `ptr <= ptr + 1'b1` 依赖溢出回绕会在 `DEPTH = 7` 时读写错位。
- **反压期间输出发生跳变**：若把 `m_axis_*` 错误地用 `s_axis_*` 旁路或在 `m_axis_tready == 0` 时改动 `rptr`，`tb_axis.sv` 会立刻报 `TVALID/TDATA/TKEEP/TLAST changed under downstream backpressure`。
- **修改 DMA 为 32 位寻址后报 `[BD 41-1740]`**：32 位 DMA 最大寻址 4 GiB，无法容纳 32G 的 `HP0_DDR_HIGH` 段；在 Address Editor 中将 `/dma/Data_MM2S` 与 `/dma/Data_S2MM` 下标红的 `HP0_DDR_HIGH` 右键 **Exclude Segment**，仅保留 `HP0_DDR_LOW`（`0x0000_0000`, `2G`）即可。
- **DMA 地址越出低 2 GiB**：若链接脚本将 `.bss`/`.data` 分配至高 6 GiB DDR 区域，32 位 DMA 无法访问会导致地址错误或超时，须确认 `lscript.ld` 将缓冲区放在低 2 GiB。
- **遗漏 Cache 维护**：漏掉 `Xil_DCacheInvalidateRange(rx, BYTES)` 时，CPU 往往读回初始化写入的 `~tx[i]`；漏掉 `Xil_DCacheFlushRange(tx, BYTES)` 时，DMA 搬运的可能是内存中的陈旧随机值。
